import { EventRecord, IEventRepository } from '../src/repositories/event.repository';
import { EventService } from '../src/services/event.service';

describe('EventService (Unit Tests)', () => {
  let mockEventRepo: jest.Mocked<IEventRepository>;
  let eventService: EventService;

  const sampleRecord = (overrides: Partial<EventRecord> = {}): EventRecord => ({
    id: 'event-1',
    eventCode: 'EVT-001',
    name: 'Tech Expo',
    venue: 'Convention Hall',
    category: 'conference',
    dateTime: new Date('2027-06-01T10:00:00.000Z'),
    ticketPrice: 75,
    seatsAvailable: 100,
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
    ...overrides,
  });

  beforeEach(() => {
    mockEventRepo = {
      findById: jest.fn(),
      findByEventCode: jest.fn(),
      findUpcoming: jest.fn(),
      search: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      incrementSeats: jest.fn(),
      delete: jest.fn(),
    };
    eventService = new EventService(mockEventRepo);
  });

  it('creates an event when eventCode is unique and fields are valid', async () => {
    mockEventRepo.findByEventCode.mockResolvedValue(null);
    mockEventRepo.create.mockImplementation(async (data) =>
      sampleRecord({
        ...data,
      })
    );

    const created = await eventService.createEvent({
      eventCode: '  EVT-001 ',
      name: '  Tech Expo ',
      venue: ' Convention Hall ',
      category: ' conference ',
      dateTime: '2027-06-01T10:00:00.000Z',
      ticketPrice: 75,
      seatsAvailable: 100,
    });

    expect(mockEventRepo.findByEventCode).toHaveBeenCalledWith('EVT-001');
    expect(mockEventRepo.create).toHaveBeenCalledWith({
      eventCode: 'EVT-001',
      name: 'Tech Expo',
      venue: 'Convention Hall',
      category: 'conference',
      dateTime: new Date('2027-06-01T10:00:00.000Z'),
      ticketPrice: 75,
      seatsAvailable: 100,
    });
    expect(created.eventCode).toBe('EVT-001');
  });

  it('throws 409 ConflictError when creating an event with an existing eventCode', async () => {
    mockEventRepo.findByEventCode.mockResolvedValue(sampleRecord());

    await expect(
      eventService.createEvent({
        eventCode: 'EVT-001',
        name: 'Duplicate',
        venue: 'Hall',
        category: 'concert',
        dateTime: '2027-06-01T10:00:00.000Z',
        ticketPrice: 50,
        seatsAvailable: 20,
      })
    ).rejects.toMatchObject({ statusCode: 409 });

    expect(mockEventRepo.create).not.toHaveBeenCalled();
  });

  it('throws 404 NotFoundError when updating a missing event', async () => {
    mockEventRepo.findById.mockResolvedValue(null);

    await expect(
      eventService.updateEvent('missing-id', { name: 'New Name' })
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it('throws 400 BadRequestError when updating with an empty payload', async () => {
    mockEventRepo.findById.mockResolvedValue(sampleRecord());

    await expect(eventService.updateEvent('event-1', {})).rejects.toMatchObject({
      statusCode: 400,
    });
  });

  it('throws 404 NotFoundError when deleting a missing event', async () => {
    mockEventRepo.findById.mockResolvedValue(null);

    await expect(eventService.deleteEvent('missing-id')).rejects.toMatchObject({
      statusCode: 404,
    });
    expect(mockEventRepo.delete).not.toHaveBeenCalled();
  });
});
