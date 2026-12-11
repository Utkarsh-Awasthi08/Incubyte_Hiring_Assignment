import request from 'supertest';
import app from '../src/app';
import { prisma } from '../src/config/prisma';

describe('Events API (/api/events)', () => {
  let adminToken: string;
  let userToken: string;

  const futureDate = (daysAhead: number): string => {
    const date = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
    return date.toISOString();
  };

  const pastDate = (daysAgo: number): string => {
    const date = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
    return date.toISOString();
  };

  const sampleEvent = (overrides: Record<string, unknown> = {}) => ({
    eventCode: 'EVT-100',
    name: 'Summer Rock Concert',
    venue: 'Madison Square Garden',
    category: 'concert',
    dateTime: futureDate(10),
    ticketPrice: 99.5,
    seatsAvailable: 250,
    ...overrides,
  });

  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();

    const adminRes = await request(app).post('/api/auth/register').send({
      name: 'Admin Tester',
      email: 'admin@events.test',
      password: 'Password123!',
      role: 'ADMIN',
    });
    adminToken = adminRes.body.token;

    const userRes = await request(app).post('/api/auth/register').send({
      name: 'Regular User',
      email: 'user@events.test',
      password: 'Password123!',
      role: 'USER',
    });
    userToken = userRes.body.token;
  });

  afterAll(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  describe('Authentication checks across all event endpoints', () => {
    it('rejects unauthenticated requests to all event endpoints with 401', async () => {
      const [getRes, searchRes, postRes, putRes, delRes] = await Promise.all([
        request(app).get('/api/events'),
        request(app).get('/api/events/search?name=rock'),
        request(app).post('/api/events').send(sampleEvent()),
        request(app).put('/api/events/some-id').send({ name: 'Updated' }),
        request(app).delete('/api/events/some-id'),
      ]);

      expect(getRes.status).toBe(401);
      expect(searchRes.status).toBe(401);
      expect(postRes.status).toBe(401);
      expect(putRes.status).toBe(401);
      expect(delRes.status).toBe(401);
    });
  });

  describe('POST /api/events', () => {
    it('allows an ADMIN to create a new event and persists all required fields', async () => {
      const payload = sampleEvent();
      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);

      expect(response.status).toBe(201);
      expect(response.body.event).toEqual({
        id: expect.any(String),
        eventCode: 'EVT-100',
        name: 'Summer Rock Concert',
        venue: 'Madison Square Garden',
        category: 'concert',
        dateTime: payload.dateTime,
        ticketPrice: 99.5,
        seatsAvailable: 250,
        createdAt: expect.any(String),
      });
    });

    it('rejects non-admin USER with 403 Forbidden', async () => {
      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send(sampleEvent());

      expect(response.status).toBe(403);
      expect(response.body).toEqual({ error: expect.any(String) });
    });

    it('rejects duplicate eventCode with 409 Conflict', async () => {
      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent({ eventCode: 'DUP-001' }));

      const duplicateRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent({ eventCode: 'DUP-001', name: 'Different Event' }));

      expect(duplicateRes.status).toBe(409);
      expect(duplicateRes.body).toEqual({ error: expect.any(String) });
    });

    it.each([
      { label: 'missing eventCode', overrides: { eventCode: '' } },
      { label: 'missing name', overrides: { name: '  ' } },
      { label: 'missing venue', overrides: { venue: '' } },
      { label: 'missing category', overrides: { category: '' } },
      { label: 'invalid dateTime', overrides: { dateTime: 'not-a-date' } },
      { label: 'negative ticketPrice', overrides: { ticketPrice: -10 } },
      { label: 'negative seatsAvailable', overrides: { seatsAvailable: -1 } },
      { label: 'non-integer seatsAvailable', overrides: { seatsAvailable: 12.5 } },
    ])('returns 400 validation error for $label', async ({ overrides }) => {
      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent(overrides));

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error: expect.any(String) });
    });
  });

  describe('GET /api/events', () => {
    it('returns only upcoming events (dateTime > now) sorted chronologically', async () => {
      await prisma.event.createMany({
        data: [
          {
            eventCode: 'PAST-1',
            name: 'Past Concert',
            venue: 'Old Hall',
            category: 'concert',
            dateTime: new Date(pastDate(2)),
            ticketPrice: 40,
            seatsAvailable: 100,
          },
          {
            eventCode: 'FUT-2',
            name: 'Later Conference',
            venue: 'Tech Hub',
            category: 'conference',
            dateTime: new Date(futureDate(20)),
            ticketPrice: 150,
            seatsAvailable: 300,
          },
          {
            eventCode: 'FUT-1',
            name: 'Sooner Theatre',
            venue: 'Grand Stage',
            category: 'theatre',
            dateTime: new Date(futureDate(5)),
            ticketPrice: 60,
            seatsAvailable: 80,
          },
        ],
      });

      const response = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.events).toHaveLength(2);
      expect(response.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'FUT-1',
        'FUT-2',
      ]);
    });
  });

  describe('GET /api/events/search', () => {
    beforeEach(async () => {
      await prisma.event.createMany({
        data: [
          {
            eventCode: 'SRCH-1',
            name: 'Indie Rock Night',
            venue: 'Blue Note Arena',
            category: 'concert',
            dateTime: new Date('2027-03-10T19:00:00.000Z'),
            ticketPrice: 50,
            seatsAvailable: 120,
          },
          {
            eventCode: 'SRCH-2',
            name: 'AI Summit 2027',
            venue: 'Moscone Center',
            category: 'conference',
            dateTime: new Date('2027-04-15T09:00:00.000Z'),
            ticketPrice: 200,
            seatsAvailable: 500,
          },
          {
            eventCode: 'SRCH-3',
            name: 'City Derby Match',
            venue: 'National Stadium',
            category: 'sports',
            dateTime: new Date('2027-05-20T16:00:00.000Z'),
            ticketPrice: 120,
            seatsAvailable: 1000,
          },
        ],
      });
    });

    it('filters by name (case-insensitive substring)', async () => {
      const response = await request(app)
        .get('/api/events/search?name=rock')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.events).toHaveLength(1);
      expect(response.body.events[0].eventCode).toBe('SRCH-1');
    });

    it('filters by venue (case-insensitive substring)', async () => {
      const response = await request(app)
        .get('/api/events/search?venue=moscone')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.events).toHaveLength(1);
      expect(response.body.events[0].eventCode).toBe('SRCH-2');
    });

    it('filters by category (case-insensitive)', async () => {
      const response = await request(app)
        .get('/api/events/search?category=SPORTS')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.events).toHaveLength(1);
      expect(response.body.events[0].eventCode).toBe('SRCH-3');
    });

    it('filters by startDate and endDate range', async () => {
      const response = await request(app)
        .get('/api/events/search?startDate=2027-04-01&endDate=2027-04-30')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.events).toHaveLength(1);
      expect(response.body.events[0].eventCode).toBe('SRCH-2');
    });

    it('filters by minPrice and maxPrice range', async () => {
      const response = await request(app)
        .get('/api/events/search?minPrice=100&maxPrice=200')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'SRCH-2',
        'SRCH-3',
      ]);
    });

    it('combines multiple filters together', async () => {
      const response = await request(app)
        .get('/api/events/search?category=conference&minPrice=150&venue=Center')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.events).toHaveLength(1);
      expect(response.body.events[0].eventCode).toBe('SRCH-2');
    });

    it('returns 400 when search price or date ranges are invalid', async () => {
      const badPrice = await request(app)
        .get('/api/events/search?minPrice=300&maxPrice=100')
        .set('Authorization', `Bearer ${userToken}`);
      expect(badPrice.status).toBe(400);

      const badDate = await request(app)
        .get('/api/events/search?startDate=not-a-date')
        .set('Authorization', `Bearer ${userToken}`);
      expect(badDate.status).toBe(400);
    });
  });

  describe('PUT /api/events/:id', () => {
    it('allows ADMIN to update event details and keep its own eventCode', async () => {
      const created = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent({ eventCode: 'UPD-001' }));

      const eventId = created.body.event.id;
      const updateRes = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'UPD-001',
          name: 'Updated Rock Concert',
          ticketPrice: 125,
        });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.event.name).toBe('Updated Rock Concert');
      expect(updateRes.body.event.ticketPrice).toBe(125);
      expect(updateRes.body.event.eventCode).toBe('UPD-001');
    });

    it('rejects updating eventCode to another existing eventCode with 409', async () => {
      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent({ eventCode: 'CODE-A' }));

      const second = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent({ eventCode: 'CODE-B' }));

      const conflictRes = await request(app)
        .put(`/api/events/${second.body.event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'CODE-A' });

      expect(conflictRes.status).toBe(409);
      expect(conflictRes.body).toEqual({ error: expect.any(String) });
    });

    it('rejects non-admin USER with 403 Forbidden', async () => {
      const created = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent());

      const response = await request(app)
        .put(`/api/events/${created.body.event.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Hack' });

      expect(response.status).toBe(403);
    });

    it('returns 404 when updating a non-existent event', async () => {
      const response = await request(app)
        .put('/api/events/non-existent-id')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Ghost Event' });

      expect(response.status).toBe(404);
      expect(response.body).toEqual({ error: expect.any(String) });
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('allows ADMIN to delete an existing event', async () => {
      const created = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent());

      const eventId = created.body.event.id;
      const deleteRes = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(deleteRes.status).toBe(200);
      const found = await prisma.event.findUnique({ where: { id: eventId } });
      expect(found).toBeNull();
    });

    it('rejects non-admin USER with 403 Forbidden', async () => {
      const created = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent());

      const response = await request(app)
        .delete(`/api/events/${created.body.event.id}`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(403);
    });

    it('returns 404 when deleting a non-existent event', async () => {
      const response = await request(app)
        .delete('/api/events/non-existent-id')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(404);
      expect(response.body).toEqual({ error: expect.any(String) });
    });
  });
});
