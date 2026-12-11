import { BadRequestError, ForbiddenError, NotFoundError } from '../errors/app-error';
import {
  BookingTransactionContext,
  BookingWithEvent,
  IBookingRepository,
} from '../repositories/booking.repository';
import { EventRecord } from '../repositories/event.repository';
import { parsePositiveInteger } from '../validators/common.validator';

export interface BookTicketsInput {
  tickets?: unknown;
}

const calculateTotalPrice = (ticketPrice: number, tickets: number): number =>
  Math.round(ticketPrice * tickets * 100) / 100;

/** Service encapsulating ticket booking and cancellation business rules. */
export class BookingService {
  constructor(private readonly bookingRepository: IBookingRepository) {}

  async bookTickets(
    userId: string,
    eventId: string,
    input: BookTicketsInput
  ): Promise<BookingWithEvent> {
    const tickets = parsePositiveInteger(input.tickets, 'tickets');

    return this.bookingRepository.runInTransaction(async (tx) => {
      const event = await this.requireBookableEvent(tx, eventId, tickets);

      const decremented = await tx.decrementEventSeatsIfAvailable(eventId, tickets);
      if (!decremented) {
        throw new BadRequestError('Requested tickets exceed available seats');
      }

      return tx.createBooking({
        userId,
        eventId,
        tickets,
        totalPrice: calculateTotalPrice(event.ticketPrice, tickets),
      });
    });
  }

  async getMyBookings(userId: string): Promise<BookingWithEvent[]> {
    return this.bookingRepository.findByUserId(userId);
  }

  async cancelBooking(userId: string, bookingId: string): Promise<BookingWithEvent> {
    return this.bookingRepository.runInTransaction(async (tx) => {
      const booking = await this.requireCancellableBooking(tx, userId, bookingId);

      const cancelled = await tx.markBookingCancelledIfConfirmed(bookingId);
      if (!cancelled) {
        throw new BadRequestError('Booking has already been cancelled');
      }

      const updatedEvent = await tx.incrementEventSeats(booking.eventId, booking.tickets);

      return {
        ...booking,
        status: 'CANCELLED',
        event: updatedEvent,
      };
    });
  }

  private async requireBookableEvent(
    tx: BookingTransactionContext,
    eventId: string,
    tickets: number
  ): Promise<EventRecord> {
    const event = await tx.findEventById(eventId);
    if (!event) {
      throw new NotFoundError('Event not found');
    }

    if (event.dateTime <= new Date()) {
      throw new BadRequestError('Cannot book tickets for an event that has already started');
    }

    if (tickets > event.seatsAvailable) {
      throw new BadRequestError(
        `Only ${event.seatsAvailable} seat(s) available for this event`
      );
    }

    return event;
  }

  private async requireCancellableBooking(
    tx: BookingTransactionContext,
    userId: string,
    bookingId: string
  ): Promise<BookingWithEvent> {
    const booking = await tx.findBookingByIdWithEvent(bookingId);
    if (!booking) {
      throw new NotFoundError('Booking not found');
    }

    if (booking.userId !== userId) {
      throw new ForbiddenError('You can only cancel your own bookings');
    }

    if (booking.status === 'CANCELLED') {
      throw new BadRequestError('Booking has already been cancelled');
    }

    if (booking.event.dateTime <= new Date()) {
      throw new BadRequestError('Cannot cancel a booking after the event has started');
    }

    return booking;
  }
}
