import request from 'supertest';
import app from '../src/app';
import { prisma } from '../src/config/prisma';

describe('Full-Stack API End-to-End Flow', () => {
  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  it('executes complete admin & user lifecycle across auth, events, search, booking, add-seats, and cancellation', async () => {
    // 1. Health check
    const healthRes = await request(app).get('/api/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.status).toBe('ok');

    // 2. Register & login Admin
    await request(app).post('/api/auth/register').send({
      name: 'E2E Admin',
      email: 'e2e-admin@stagepass.com',
      password: 'Password123!',
      role: 'ADMIN',
    });
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'e2e-admin@stagepass.com',
      password: 'Password123!',
    });
    expect(adminLogin.status).toBe(200);
    const adminToken = adminLogin.body.token;

    // 3. Register User
    const userReg = await request(app).post('/api/auth/register').send({
      name: 'E2E User',
      email: 'e2e-user@stagepass.com',
      password: 'Password123!',
    });
    expect(userReg.status).toBe(201);
    const userToken = userReg.body.token;

    // 4. Admin creates event
    const eventDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'E2E-101',
        name: 'Symphony Under Stars',
        venue: 'Grand Pavilion',
        category: 'concert',
        dateTime: eventDate,
        ticketPrice: 75,
        seatsAvailable: 20,
      });
    expect(createRes.status).toBe(201);
    const eventId = createRes.body.event.id;

    // 5. User lists & searches upcoming events
    const listRes = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.events).toHaveLength(1);

    const searchRes = await request(app)
      .get('/api/events/search?name=symphony&category=concert&minPrice=50&maxPrice=100')
      .set('Authorization', `Bearer ${userToken}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.events).toHaveLength(1);

    // 6. User books 4 tickets
    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 4 });
    expect(bookRes.status).toBe(201);
    expect(bookRes.body.booking.totalPrice).toBe(300);
    const bookingId = bookRes.body.booking.id;

    // Verify seats dropped from 20 to 16
    const afterBookList = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);
    expect(afterBookList.body.events[0].seatsAvailable).toBe(16);

    // 7. User views /api/bookings/me
    const myBookingsRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`);
    expect(myBookingsRes.status).toBe(200);
    expect(myBookingsRes.body.bookings).toHaveLength(1);
    expect(myBookingsRes.body.bookings[0].status).toBe('CONFIRMED');

    // 8. User cancels booking -> seats return to 20
    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.booking.status).toBe('CANCELLED');

    const afterCancelList = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);
    expect(afterCancelList.body.events[0].seatsAvailable).toBe(20);

    // 9. Admin adds 30 seats -> 50, updates name, then deletes event
    const addSeatsRes = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 30 });
    expect(addSeatsRes.status).toBe(200);
    expect(addSeatsRes.body.event.seatsAvailable).toBe(50);

    const updateRes = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Symphony Under Stars (Encore)' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.event.name).toBe('Symphony Under Stars (Encore)');

    const deleteRes = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteRes.status).toBe(200);

    const finalEventsRes = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);
    expect(finalEventsRes.body.events).toEqual([]);
  });
});
