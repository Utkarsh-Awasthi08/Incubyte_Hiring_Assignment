import request from 'supertest';
import app from '../src/app';
import { prisma } from '../src/config/prisma';

describe('Bookings & Seat Management API', () => {
  let adminToken: string;
  let userToken: string;
  let otherUserToken: string;
  let userId: string;

  const futureDate = (daysAhead: number): Date =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);

  const pastDate = (daysAgo: number): Date =>
    new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);

  const createTestEvent = async (overrides: Record<string, unknown> = {}) => {
    return prisma.event.create({
      data: {
        eventCode: `EVT-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        name: 'Jazz Night Live',
        venue: 'Symphony Hall',
        category: 'concert',
        dateTime: futureDate(7),
        ticketPrice: 49.99,
        seatsAvailable: 10,
        ...overrides,
      },
    });
  };

  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();

    const adminRes = await request(app).post('/api/auth/register').send({
      name: 'Admin User',
      email: 'admin@booking.test',
      password: 'Password123!',
      role: 'ADMIN',
    });
    adminToken = adminRes.body.token;

    const userRes = await request(app).post('/api/auth/register').send({
      name: 'Alice Booker',
      email: 'alice@booking.test',
      password: 'Password123!',
      role: 'USER',
    });
    userToken = userRes.body.token;
    userId = userRes.body.user.id;

    const otherRes = await request(app).post('/api/auth/register').send({
      name: 'Bob Booker',
      email: 'bob@booking.test',
      password: 'Password123!',
      role: 'USER',
    });
    otherUserToken = otherRes.body.token;
  });

  afterAll(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  describe('Authentication guards', () => {
    it('rejects unauthenticated requests to all booking and seat endpoints with 401', async () => {
      const [bookRes, addSeatsRes, myBookingsRes, cancelRes] = await Promise.all([
        request(app).post('/api/events/some-id/book').send({ tickets: 1 }),
        request(app).post('/api/events/some-id/add-seats').send({ seats: 10 }),
        request(app).get('/api/bookings/me'),
        request(app).post('/api/bookings/some-id/cancel'),
      ]);

      expect(bookRes.status).toBe(401);
      expect(addSeatsRes.status).toBe(401);
      expect(myBookingsRes.status).toBe(401);
      expect(cancelRes.status).toBe(401);
    });
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets, stores totalPrice at booking time, and decrements seatsAvailable atomically', async () => {
      const event = await createTestEvent({ ticketPrice: 49.99, seatsAvailable: 10 });

      const response = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      expect(response.status).toBe(201);
      expect(response.body.booking).toMatchObject({
        id: expect.any(String),
        userId,
        eventId: event.id,
        tickets: 2,
        totalPrice: 99.98,
        status: 'CONFIRMED',
        bookedAt: expect.any(String),
      });

      const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(updatedEvent?.seatsAvailable).toBe(8);
    });

    it('preserves historical booking totalPrice even if event ticketPrice changes later', async () => {
      const event = await createTestEvent({ ticketPrice: 50, seatsAvailable: 10 });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });

      expect(bookRes.status).toBe(201);
      expect(bookRes.body.booking.totalPrice).toBe(150);

      await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 90 });

      const stored = await prisma.booking.findUnique({
        where: { id: bookRes.body.booking.id },
      });
      expect(stored?.totalPrice).toBe(150);
    });

    it('allows booking all remaining seats leaving seatsAvailable at 0', async () => {
      const event = await createTestEvent({ seatsAvailable: 4 });

      const response = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 4 });

      expect(response.status).toBe(201);
      const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(updatedEvent?.seatsAvailable).toBe(0);
    });

    it.each([
      { label: 'zero tickets', body: { tickets: 0 } },
      { label: 'negative tickets', body: { tickets: -3 } },
      { label: 'decimal tickets', body: { tickets: 1.5 } },
      { label: 'string tickets', body: { tickets: '2' } },
      { label: 'missing tickets field', body: {} },
      { label: 'tickets exceeding available seats', body: { tickets: 11 } },
    ])(
      'rejects $label with 400 and leaves seatsAvailable unchanged',
      async ({ body }) => {
        const event = await createTestEvent({ seatsAvailable: 10 });

        const response = await request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send(body);

        expect(response.status).toBe(400);
        expect(response.body).toEqual({ error: expect.any(String) });

        const unchangedEvent = await prisma.event.findUnique({ where: { id: event.id } });
        expect(unchangedEvent?.seatsAvailable).toBe(10);
      }
    );

    it('rejects booking a past event and leaves seatsAvailable unchanged', async () => {
      const pastEvent = await createTestEvent({
        dateTime: pastDate(1),
        seatsAvailable: 20,
      });

      const response = await request(app)
        .post(`/api/events/${pastEvent.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error: expect.any(String) });

      const unchanged = await prisma.event.findUnique({ where: { id: pastEvent.id } });
      expect(unchanged?.seatsAvailable).toBe(20);
    });

    it('returns 404 when booking a non-existent event', async () => {
      const response = await request(app)
        .post('/api/events/non-existent-id/book')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });

      expect(response.status).toBe(404);
      expect(response.body).toEqual({ error: expect.any(String) });
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('allows ADMIN to add seats to an event', async () => {
      const event = await createTestEvent({ seatsAvailable: 25 });

      const response = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });

      expect(response.status).toBe(200);
      expect(response.body.event.seatsAvailable).toBe(75);

      const updated = await prisma.event.findUnique({ where: { id: event.id } });
      expect(updated?.seatsAvailable).toBe(75);
    });

    it('rejects non-admin USER with 403 Forbidden and leaves seats unchanged', async () => {
      const event = await createTestEvent({ seatsAvailable: 25 });

      const response = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 50 });

      expect(response.status).toBe(403);
      const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchanged?.seatsAvailable).toBe(25);
    });

    it.each([
      { label: 'zero seats', body: { seats: 0 } },
      { label: 'negative seats', body: { seats: -5 } },
      { label: 'decimal seats', body: { seats: 10.5 } },
      { label: 'missing seats', body: {} },
    ])('rejects $label with 400 Bad Request', async ({ body }) => {
      const event = await createTestEvent({ seatsAvailable: 25 });

      const response = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(body);

      expect(response.status).toBe(400);
      const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchanged?.seatsAvailable).toBe(25);
    });

    it('returns 404 when adding seats to a non-existent event', async () => {
      const response = await request(app)
        .post('/api/events/non-existent-id/add-seats')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 20 });

      expect(response.status).toBe(404);
      expect(response.body).toEqual({ error: expect.any(String) });
    });
  });

  describe('GET /api/bookings/me', () => {
    it('returns only the logged-in user bookings with event details', async () => {
      const event1 = await createTestEvent({ name: 'Concert One', seatsAvailable: 20 });
      const event2 = await createTestEvent({ name: 'Concert Two', seatsAvailable: 20 });

      await request(app)
        .post(`/api/events/${event1.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      await request(app)
        .post(`/api/events/${event2.id}/book`)
        .set('Authorization', `Bearer ${otherUserToken}`)
        .send({ tickets: 3 });

      const response = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.bookings).toHaveLength(1);
      expect(response.body.bookings[0]).toMatchObject({
        userId,
        eventId: event1.id,
        tickets: 2,
        status: 'CONFIRMED',
        event: expect.objectContaining({
          id: event1.id,
          name: 'Concert One',
          venue: event1.venue,
        }),
      });
    });

    it('returns an empty list when user has no bookings', async () => {
      const response = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.bookings).toEqual([]);
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('allows the booking owner to cancel before event starts and returns seats', async () => {
      const event = await createTestEvent({ seatsAvailable: 10 });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });

      const bookingId = bookRes.body.booking.id;

      const afterBook = await prisma.event.findUnique({ where: { id: event.id } });
      expect(afterBook?.seatsAvailable).toBe(7);

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.booking).toMatchObject({
        id: bookingId,
        status: 'CANCELLED',
        tickets: 3,
      });

      const afterCancel = await prisma.event.findUnique({ where: { id: event.id } });
      expect(afterCancel?.seatsAvailable).toBe(10);
    });

    it('prevents cancelling the same booking twice and does not double-refund seats', async () => {
      const event = await createTestEvent({ seatsAvailable: 10 });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 4 });

      const bookingId = bookRes.body.booking.id;

      const firstCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(firstCancel.status).toBe(200);

      const secondCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(secondCancel.status).toBe(400);
      expect(secondCancel.body).toEqual({ error: expect.any(String) });

      const eventAfter = await prisma.event.findUnique({ where: { id: event.id } });
      expect(eventAfter?.seatsAvailable).toBe(10);
    });

    it('rejects cancellation by a different user (including admin) with 403 Forbidden', async () => {
      const event = await createTestEvent({ seatsAvailable: 10 });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      const bookingId = bookRes.body.booking.id;

      const otherCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${otherUserToken}`);
      expect(otherCancel.status).toBe(403);

      const adminCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminCancel.status).toBe(403);

      const stored = await prisma.booking.findUnique({ where: { id: bookingId } });
      expect(stored?.status).toBe('CONFIRMED');
      const eventAfter = await prisma.event.findUnique({ where: { id: event.id } });
      expect(eventAfter?.seatsAvailable).toBe(8);
    });

    it('rejects cancellation once the event dateTime has already passed', async () => {
      const event = await createTestEvent({
        dateTime: futureDate(2),
        seatsAvailable: 10,
      });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      const bookingId = bookRes.body.booking.id;

      await prisma.event.update({
        where: { id: event.id },
        data: { dateTime: pastDate(1) },
      });

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(cancelRes.status).toBe(400);
      expect(cancelRes.body).toEqual({ error: expect.any(String) });

      const stored = await prisma.booking.findUnique({ where: { id: bookingId } });
      expect(stored?.status).toBe('CONFIRMED');
      const eventAfter = await prisma.event.findUnique({ where: { id: event.id } });
      expect(eventAfter?.seatsAvailable).toBe(8);
    });

    it('returns 404 when cancelling a non-existent booking', async () => {
      const response = await request(app)
        .post('/api/bookings/non-existent-id/cancel')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(404);
      expect(response.body).toEqual({ error: expect.any(String) });
    });
  });
});
