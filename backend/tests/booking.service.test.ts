import {
  BookingTransactionContext,
  BookingWithEvent,
  IBookingRepository,
} from '../src/repositories/booking.repository';
import { EventRecord } from '../src/repositories/event.repository';
import { BookingService } from '../src/services/booking.service';

describe('BookingService (Unit Tests)', () => {
  let mockTx: jest.Mocked<BookingTransactionContext>;
  let mockBookingRepo: jest.Mocked<IBookingRepository>;
  let bookingService: BookingService;

  const sampleEvent = (overrides: Partial<EventRecord> = {}): EventRecord => ({
    id: 'event-1',
    eventCode: 'EVT-100',
    name: 'Tech Conference',
    venue: 'Main Hall',
    category: 'conference',
    dateTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    ticketPrice: 19.99,
    seatsAvailable: 10,
    createdAt: new Date(),
    ...overrides,
  });

  const sampleBooking = (overrides: Partial<BookingWithEvent> = {}): BookingWithEvent => ({
    id: 'booking-1',
    userId: 'user-1',
    eventId: 'event-1',
    tickets: 3,
    totalPrice: 59.97,
    bookedAt: new Date(),
    status: 'CONFIRMED',
    event: sampleEvent(),
    ...overrides,
  });

  beforeEach(() => {
    mockTx = {
      findEventById: jest.fn(),
      decrementEventSeatsIfAvailable: jest.fn(),
      createBooking: jest.fn(),
      findBookingByIdWithEvent: jest.fn(),
      markBookingCancelledIfConfirmed: jest.fn(),
      incrementEventSeats: jest.fn(),
    };

    mockBookingRepo = {
      findByUserId: jest.fn(),
      runInTransaction: jest.fn(
        async <T>(fn: (tx: BookingTransactionContext) => Promise<T>): Promise<T> => fn(mockTx)
      ) as unknown as jest.Mocked<IBookingRepository>['runInTransaction'],
    };

    bookingService = new BookingService(mockBookingRepo);
  });

  describe('bookTickets', () => {
    it('computes rounded totalPrice, atomically decrements seats, and creates CONFIRMED booking', async () => {
      const event = sampleEvent({ ticketPrice: 19.99, seatsAvailable: 10 });
      mockTx.findEventById.mockResolvedValue(event);
      mockTx.decrementEventSeatsIfAvailable.mockResolvedValue(true);
      mockTx.createBooking.mockResolvedValue(sampleBooking());

      const result = await bookingService.bookTickets('user-1', 'event-1', { tickets: 3 });

      expect(mockTx.decrementEventSeatsIfAvailable).toHaveBeenCalledWith('event-1', 3);
      expect(mockTx.createBooking).toHaveBeenCalledWith({
        userId: 'user-1',
        eventId: 'event-1',
        tickets: 3,
        totalPrice: 59.97,
      });
      expect(result.status).toBe('CONFIRMED');
    });

    it('rejects concurrent race condition when atomic seat decrement returns false', async () => {
      mockTx.findEventById.mockResolvedValue(sampleEvent({ seatsAvailable: 3 }));
      mockTx.decrementEventSeatsIfAvailable.mockResolvedValue(false);

      await expect(
        bookingService.bookTickets('user-1', 'event-1', { tickets: 3 })
      ).rejects.toMatchObject({ statusCode: 400 });

      expect(mockTx.createBooking).not.toHaveBeenCalled();
    });
  });

  describe('cancelBooking', () => {
    it('cancels CONFIRMED booking atomically and restores seats', async () => {
      const confirmed = sampleBooking({ status: 'CONFIRMED', tickets: 3 });
      const updatedEvent = sampleEvent({ seatsAvailable: 13 });

      mockTx.findBookingByIdWithEvent.mockResolvedValueOnce(confirmed);
      mockTx.markBookingCancelledIfConfirmed.mockResolvedValue(true);
      mockTx.incrementEventSeats.mockResolvedValue(updatedEvent);

      const result = await bookingService.cancelBooking('user-1', 'booking-1');

      expect(mockTx.markBookingCancelledIfConfirmed).toHaveBeenCalledWith('booking-1');
      expect(mockTx.incrementEventSeats).toHaveBeenCalledWith('event-1', 3);
      expect(mockTx.findBookingByIdWithEvent).toHaveBeenCalledTimes(1);
      expect(result.status).toBe('CANCELLED');
      expect(result.event.seatsAvailable).toBe(13);
    });

    it('prevents double-refund if atomic status flip returns false under concurrency', async () => {
      mockTx.findBookingByIdWithEvent.mockResolvedValue(sampleBooking({ status: 'CONFIRMED' }));
      mockTx.markBookingCancelledIfConfirmed.mockResolvedValue(false);

      await expect(
        bookingService.cancelBooking('user-1', 'booking-1')
      ).rejects.toMatchObject({ statusCode: 400 });

      expect(mockTx.incrementEventSeats).not.toHaveBeenCalled();
    });
  });
});
