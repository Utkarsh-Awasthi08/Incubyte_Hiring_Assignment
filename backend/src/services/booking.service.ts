import { BadRequestError, ForbiddenError, NotFoundError } from '../errors/app-error';
import { BookingWithEvent, IBookingRepository } from '../repositories/booking.repository';

export interface BookTicketsInput {
  tickets?: unknown;
}

/** Service encapsulating ticket booking and cancellation business rules. */
export class BookingService {
  constructor(private readonly bookingRepository: IBookingRepository) {}

  async bookTickets(
    userId: string,
    eventId: string,
    input: BookTicketsInput
  ): Promise<BookingWithEvent> {
    const tickets = this.validateTicketCount(input.tickets);

    return this.bookingRepository.runInTransaction(async (tx) => {
      const event = await tx.findEventById(eventId);
      if (!event) {
        throw new NotFoundError('Event not found');
      }

      if (event.dateTime <= new Date()) {
        throw new BadRequestError('Cannot book tickets for an event that has already started');
      }

      if (tickets > event.seatsAvailable) {
        throw new BadRequestError('Not enough seats available');
      }

      const decremented = await tx.decrementEventSeatsIfAvailable(eventId, tickets);
      if (!decremented) {
        throw new BadRequestError('Not enough seats available');
      }

      const totalPrice = Math.round(event.ticketPrice * tickets * 100) / 100;

      return tx.createBooking({
        userId,
        eventId,
        tickets,
        totalPrice,
      });
    });
  }

  async getMyBookings(userId: string): Promise<BookingWithEvent[]> {
    return this.bookingRepository.findByUserId(userId);
  }

  async cancelBooking(userId: string, bookingId: string): Promise<BookingWithEvent> {
    return this.bookingRepository.runInTransaction(async (tx) => {
      const booking = await tx.findBookingByIdWithEvent(bookingId);
      if (!booking) {
        throw new NotFoundError('Booking not found');
      }

      if (booking.userId !== userId) {
        throw new ForbiddenError('You can only cancel your own bookings');
      }

      if (booking.status === 'CANCELLED') {
        throw new BadRequestError('Booking is already cancelled');
      }

      if (booking.event.dateTime <= new Date()) {
        throw new BadRequestError('Cannot cancel a booking after the event has started');
      }

      const cancelled = await tx.markBookingCancelledIfConfirmed(bookingId);
      if (!cancelled) {
        throw new BadRequestError('Booking is already cancelled');
      }

      await tx.incrementEventSeats(booking.eventId, booking.tickets);

      const updatedBooking = await tx.findBookingByIdWithEvent(bookingId);
      if (!updatedBooking) {
        throw new NotFoundError('Booking not found');
      }

      return updatedBooking;
    });
  }

  private validateTicketCount(tickets: unknown): number {
    if (typeof tickets !== 'number' || !Number.isInteger(tickets) || tickets < 1) {
      throw new BadRequestError('tickets must be a whole number of at least 1');
    }
    return tickets;
  }
}
