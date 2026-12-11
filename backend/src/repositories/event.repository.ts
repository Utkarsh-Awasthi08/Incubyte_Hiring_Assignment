import { Prisma, PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../config/prisma';

export interface EventRecord {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
  createdAt: Date;
}

export interface CreateEventData {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
}

export type UpdateEventData = Partial<CreateEventData>;

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: Date;
  endDate?: Date;
  minPrice?: number;
  maxPrice?: number;
}

export interface IEventRepository {
  findById(id: string): Promise<EventRecord | null>;
  findByEventCode(eventCode: string): Promise<EventRecord | null>;
  findUpcoming(now: Date): Promise<EventRecord[]>;
  search(filters: EventSearchFilters): Promise<EventRecord[]>;
  create(data: CreateEventData): Promise<EventRecord>;
  update(id: string, data: UpdateEventData): Promise<EventRecord>;
  incrementSeats(id: string, seats: number): Promise<EventRecord>;
  delete(id: string): Promise<void>;
}

const buildEventWhereClause = (filters: EventSearchFilters): Prisma.EventWhereInput => {
  const where: Prisma.EventWhereInput = {};

  if (filters.startDate || filters.endDate) {
    where.dateTime = {
      ...(filters.startDate ? { gte: filters.startDate } : {}),
      ...(filters.endDate ? { lte: filters.endDate } : {}),
    };
  }

  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    where.ticketPrice = {
      ...(filters.minPrice !== undefined ? { gte: filters.minPrice } : {}),
      ...(filters.maxPrice !== undefined ? { lte: filters.maxPrice } : {}),
    };
  }

  return where;
};

const matchesTextFilters = (event: EventRecord, filters: EventSearchFilters): boolean => {
  if (filters.name && !event.name.toLowerCase().includes(filters.name.toLowerCase())) {
    return false;
  }
  if (filters.venue && !event.venue.toLowerCase().includes(filters.venue.toLowerCase())) {
    return false;
  }
  if (filters.category && event.category.toLowerCase() !== filters.category.toLowerCase()) {
    return false;
  }
  return true;
};

/** Repository responsible for Event persistence and querying via Prisma. */
export class EventRepository implements IEventRepository {
  constructor(private readonly db: PrismaClient = defaultPrisma) {}

  async findById(id: string): Promise<EventRecord | null> {
    return this.db.event.findUnique({ where: { id } });
  }

  async findByEventCode(eventCode: string): Promise<EventRecord | null> {
    return this.db.event.findUnique({ where: { eventCode } });
  }

  async findUpcoming(now: Date): Promise<EventRecord[]> {
    return this.db.event.findMany({
      where: { dateTime: { gt: now } },
      orderBy: { dateTime: 'asc' },
    });
  }

  async search(filters: EventSearchFilters): Promise<EventRecord[]> {
    const candidates = await this.db.event.findMany({
      where: buildEventWhereClause(filters),
      orderBy: { dateTime: 'asc' },
    });

    return candidates.filter((event) => matchesTextFilters(event, filters));
  }

  async create(data: CreateEventData): Promise<EventRecord> {
    return this.db.event.create({ data });
  }

  async update(id: string, data: UpdateEventData): Promise<EventRecord> {
    return this.db.event.update({
      where: { id },
      data,
    });
  }

  async incrementSeats(id: string, seats: number): Promise<EventRecord> {
    return this.db.event.update({
      where: { id },
      data: {
        seatsAvailable: { increment: seats },
      },
    });
  }

  async delete(id: string): Promise<void> {
    await this.db.event.delete({ where: { id } });
  }
}
