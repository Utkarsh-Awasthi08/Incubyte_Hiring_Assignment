import { BookingStatus, PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../config/prisma';
import { EventRecord } from './event.repository';

export interface BookingRecord {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  bookedAt: Date;
  status: BookingStatus;
}

export interface BookingWithEvent extends BookingRecord {
  event: EventRecord;
}

export interface CreateBookingData {
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
}

export interface BookingTransactionContext {
  findEventById(eventId: string): Promise<EventRecord | null>;
  decrementEventSeatsIfAvailable(eventId: string, tickets: number): Promise<boolean>;
  createBooking(data: CreateBookingData): Promise<BookingWithEvent>;
  findBookingByIdWithEvent(bookingId: string): Promise<BookingWithEvent | null>;
  markBookingCancelledIfConfirmed(bookingId: string): Promise<boolean>;
  incrementEventSeats(eventId: string, seats: number): Promise<EventRecord>;
}

export interface IBookingRepository {
  findByUserId(userId: string): Promise<BookingWithEvent[]>;
  runInTransaction<T>(fn: (tx: BookingTransactionContext) => Promise<T>): Promise<T>;
}

/** Repository responsible for Booking persistence and atomic Prisma transactions. */
export class BookingRepository implements IBookingRepository {
  constructor(private readonly db: PrismaClient = defaultPrisma) {}

  async findByUserId(userId: string): Promise<BookingWithEvent[]> {
    return this.db.booking.findMany({
      where: { userId },
      include: { event: true },
      orderBy: { bookedAt: 'desc' },
    });
  }

  async runInTransaction<T>(fn: (tx: BookingTransactionContext) => Promise<T>): Promise<T> {
    return this.db.$transaction(async (prismaTx) => {
      const context: BookingTransactionContext = {
        findEventById: (eventId) =>
          prismaTx.event.findUnique({ where: { id: eventId } }),

        decrementEventSeatsIfAvailable: async (eventId, tickets) => {
          const result = await prismaTx.event.updateMany({
            where: {
              id: eventId,
              seatsAvailable: { gte: tickets },
            },
            data: {
              seatsAvailable: { decrement: tickets },
            },
          });
          return result.count > 0;
        },

        createBooking: (data) =>
          prismaTx.booking.create({
            data: {
              ...data,
              status: 'CONFIRMED',
            },
            include: { event: true },
          }),

        findBookingByIdWithEvent: (bookingId) =>
          prismaTx.booking.findUnique({
            where: { id: bookingId },
            include: { event: true },
          }),

        markBookingCancelledIfConfirmed: async (bookingId) => {
          const result = await prismaTx.booking.updateMany({
            where: {
              id: bookingId,
              status: 'CONFIRMED',
            },
            data: {
              status: 'CANCELLED',
            },
          });
          return result.count > 0;
        },

        incrementEventSeats: (eventId, seats) =>
          prismaTx.event.update({
            where: { id: eventId },
            data: {
              seatsAvailable: { increment: seats },
            },
          }),
      };

      return fn(context);
    });
  }
}
