import { BadRequestError, ConflictError, NotFoundError } from '../errors/app-error';
import {
  EventRecord,
  IEventRepository,
} from '../repositories/event.repository';
import {
  CreateEventInput,
  parseCreateEventInput,
  parseEventSearchQuery,
  parseUpdateEventInput,
  SearchEventQuery,
  UpdateEventInput,
} from '../validators/event.validator';

export type { CreateEventInput, SearchEventQuery, UpdateEventInput };

/** Service handling Event business rules, uniqueness, and search coordination. */
export class EventService {
  constructor(private readonly eventRepository: IEventRepository) {}

  async createEvent(input: CreateEventInput): Promise<EventRecord> {
    const data = parseCreateEventInput(input);
    await this.ensureUniqueEventCode(data.eventCode);
    return this.eventRepository.create(data);
  }

  async getUpcomingEvents(): Promise<EventRecord[]> {
    return this.eventRepository.findUpcoming(new Date());
  }

  async searchEvents(query: SearchEventQuery): Promise<EventRecord[]> {
    const filters = parseEventSearchQuery(query);
    return this.eventRepository.search(filters);
  }

  async updateEvent(id: string, input: UpdateEventInput): Promise<EventRecord> {
    const existing = await this.requireEventExists(id);
    const updateData = parseUpdateEventInput(input);

    if (updateData.eventCode && updateData.eventCode !== existing.eventCode) {
      await this.ensureUniqueEventCode(updateData.eventCode, id);
    }

    return this.eventRepository.update(id, updateData);
  }

  async deleteEvent(id: string): Promise<void> {
    await this.requireEventExists(id);
    await this.eventRepository.delete(id);
  }

  async addSeats(id: string, rawSeats: unknown): Promise<EventRecord> {
    if (typeof rawSeats !== 'number' || !Number.isInteger(rawSeats) || rawSeats < 1) {
      throw new BadRequestError('seats must be a whole number of at least 1');
    }

    await this.requireEventExists(id);
    return this.eventRepository.incrementSeats(id, rawSeats);
  }

  private async requireEventExists(id: string): Promise<EventRecord> {
    const existing = await this.eventRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }
    return existing;
  }

  private async ensureUniqueEventCode(eventCode: string, ignoreId?: string): Promise<void> {
    const owner = await this.eventRepository.findByEventCode(eventCode);
    if (owner && owner.id !== ignoreId) {
      throw new ConflictError(`Event code '${eventCode}' already exists`);
    }
  }
}
