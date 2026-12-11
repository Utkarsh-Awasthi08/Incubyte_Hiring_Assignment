import { BadRequestError, ConflictError, NotFoundError } from '../errors/app-error';
import {
  CreateEventData,
  EventRecord,
  EventSearchFilters,
  IEventRepository,
  UpdateEventData,
} from '../repositories/event.repository';

export interface CreateEventInput {
  eventCode?: unknown;
  name?: unknown;
  venue?: unknown;
  category?: unknown;
  dateTime?: unknown;
  ticketPrice?: unknown;
  seatsAvailable?: unknown;
}

export type UpdateEventInput = Partial<CreateEventInput>;

export interface SearchEventQuery {
  name?: unknown;
  venue?: unknown;
  category?: unknown;
  startDate?: unknown;
  endDate?: unknown;
  minPrice?: unknown;
  maxPrice?: unknown;
}

/** Service handling Event business rules, validation, and search filtering. */
export class EventService {
  constructor(private readonly eventRepository: IEventRepository) {}

  async createEvent(input: CreateEventInput): Promise<EventRecord> {
    const data: CreateEventData = {
      eventCode: this.validateRequiredString(input.eventCode, 'eventCode'),
      name: this.validateRequiredString(input.name, 'name'),
      venue: this.validateRequiredString(input.venue, 'venue'),
      category: this.validateRequiredString(input.category, 'category'),
      dateTime: this.validateDateTime(input.dateTime, 'dateTime'),
      ticketPrice: this.validatePrice(input.ticketPrice, 'ticketPrice'),
      seatsAvailable: this.validateSeats(input.seatsAvailable, 'seatsAvailable'),
    };

    const existing = await this.eventRepository.findByEventCode(data.eventCode);
    if (existing) {
      throw new ConflictError(`Event code '${data.eventCode}' already exists`);
    }

    return this.eventRepository.create(data);
  }

  async getUpcomingEvents(): Promise<EventRecord[]> {
    return this.eventRepository.findUpcoming(new Date());
  }

  async searchEvents(query: SearchEventQuery): Promise<EventRecord[]> {
    const filters: EventSearchFilters = {};

    const name = this.parseOptionalString(query.name);
    if (name) filters.name = name;

    const venue = this.parseOptionalString(query.venue);
    if (venue) filters.venue = venue;

    const category = this.parseOptionalString(query.category);
    if (category) filters.category = category;

    if (query.startDate !== undefined && query.startDate !== '') {
      filters.startDate = this.validateDateTime(query.startDate, 'startDate');
    }

    if (query.endDate !== undefined && query.endDate !== '') {
      filters.endDate = this.parseEndDate(query.endDate);
    }

    if (filters.startDate && filters.endDate && filters.startDate > filters.endDate) {
      throw new BadRequestError('startDate cannot be after endDate');
    }

    if (query.minPrice !== undefined && query.minPrice !== '') {
      filters.minPrice = this.parseQueryNumber(query.minPrice, 'minPrice');
    }

    if (query.maxPrice !== undefined && query.maxPrice !== '') {
      filters.maxPrice = this.parseQueryNumber(query.maxPrice, 'maxPrice');
    }

    if (
      filters.minPrice !== undefined &&
      filters.maxPrice !== undefined &&
      filters.minPrice > filters.maxPrice
    ) {
      throw new BadRequestError('minPrice cannot exceed maxPrice');
    }

    return this.eventRepository.search(filters);
  }

  async updateEvent(id: string, input: UpdateEventInput): Promise<EventRecord> {
    const existing = await this.eventRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    const updateData: UpdateEventData = {};

    if (input.eventCode !== undefined) {
      updateData.eventCode = this.validateRequiredString(input.eventCode, 'eventCode');
    }
    if (input.name !== undefined) {
      updateData.name = this.validateRequiredString(input.name, 'name');
    }
    if (input.venue !== undefined) {
      updateData.venue = this.validateRequiredString(input.venue, 'venue');
    }
    if (input.category !== undefined) {
      updateData.category = this.validateRequiredString(input.category, 'category');
    }
    if (input.dateTime !== undefined) {
      updateData.dateTime = this.validateDateTime(input.dateTime, 'dateTime');
    }
    if (input.ticketPrice !== undefined) {
      updateData.ticketPrice = this.validatePrice(input.ticketPrice, 'ticketPrice');
    }
    if (input.seatsAvailable !== undefined) {
      updateData.seatsAvailable = this.validateSeats(input.seatsAvailable, 'seatsAvailable');
    }

    if (Object.keys(updateData).length === 0) {
      throw new BadRequestError('At least one updatable field must be provided');
    }

    if (updateData.eventCode && updateData.eventCode !== existing.eventCode) {
      const codeOwner = await this.eventRepository.findByEventCode(updateData.eventCode);
      if (codeOwner && codeOwner.id !== id) {
        throw new ConflictError(`Event code '${updateData.eventCode}' already exists`);
      }
    }

    return this.eventRepository.update(id, updateData);
  }

  async deleteEvent(id: string): Promise<void> {
    const existing = await this.eventRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }
    await this.eventRepository.delete(id);
  }

  private validateRequiredString(value: unknown, field: string): string {
    if (typeof value !== 'string' || value.trim().length === 0) {
      throw new BadRequestError(`${field} is required`);
    }
    return value.trim();
  }

  private parseOptionalString(value: unknown): string | undefined {
    if (typeof value !== 'string') {
      return undefined;
    }
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }

  private validateDateTime(value: unknown, field: string): Date {
    if (typeof value !== 'string' && !(value instanceof Date)) {
      throw new BadRequestError(`${field} must be a valid date`);
    }
    const parsed = value instanceof Date ? new Date(value.getTime()) : new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      throw new BadRequestError(`${field} must be a valid date`);
    }
    return parsed;
  }

  private parseEndDate(value: unknown): Date {
    const parsed = this.validateDateTime(value, 'endDate');
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
      parsed.setUTCHours(23, 59, 59, 999);
    }
    return parsed;
  }

  private validatePrice(value: unknown, field: string): number {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      throw new BadRequestError(`${field} must be a non-negative number`);
    }
    return value;
  }

  private parseQueryNumber(value: unknown, field: string): number {
    const num = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(num) || num < 0) {
      throw new BadRequestError(`${field} must be a non-negative number`);
    }
    return num;
  }

  private validateSeats(value: unknown, field: string): number {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
      throw new BadRequestError(`${field} must be a non-negative integer`);
    }
    return value;
  }
}
