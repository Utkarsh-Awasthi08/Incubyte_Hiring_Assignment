import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../src/app';
import { env } from '../src/config/env';
import { prisma } from '../src/config/prisma';

interface JwtPayload {
  userId: string;
  role: 'USER' | 'ADMIN';
}

describe('Auth API (/api/auth)', () => {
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

  describe('POST /api/auth/register', () => {
    it('registers a new USER by default, hashes password, and returns JWT without passwordHash', async () => {
      const response = await request(app).post('/api/auth/register').send({
        name: 'Alice Johnson',
        email: 'Alice@Example.com',
        password: 'Password123!',
      });

      expect(response.status).toBe(201);
      expect(response.body.token).toEqual(expect.any(String));
      expect(response.body.user).toEqual({
        id: expect.any(String),
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'USER',
        createdAt: expect.any(String),
      });
      expect(response.body.user).not.toHaveProperty('passwordHash');
      expect(response.body.user).not.toHaveProperty('password');

      const decoded = jwt.verify(response.body.token, env.jwtSecret) as JwtPayload;
      expect(decoded.userId).toBe(response.body.user.id);
      expect(decoded.role).toBe('USER');

      const storedUser = await prisma.user.findUnique({
        where: { email: 'alice@example.com' },
      });
      expect(storedUser).not.toBeNull();
      expect(storedUser!.passwordHash).not.toBe('Password123!');
      const passwordMatches = await bcrypt.compare('Password123!', storedUser!.passwordHash);
      expect(passwordMatches).toBe(true);
    });

    it('supports registering an ADMIN user when role is explicitly provided', async () => {
      const response = await request(app).post('/api/auth/register').send({
        name: 'Admin User',
        email: 'admin@example.com',
        password: 'AdminPass123!',
        role: 'ADMIN',
      });

      expect(response.status).toBe(201);
      expect(response.body.user.role).toBe('ADMIN');

      const decoded = jwt.verify(response.body.token, env.jwtSecret) as JwtPayload;
      expect(decoded.userId).toBe(response.body.user.id);
      expect(decoded.role).toBe('ADMIN');
    });

    it('rejects duplicate email registration (case-insensitive)', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Bob Smith',
        email: 'bob@example.com',
        password: 'Password123!',
      });

      const duplicateResponse = await request(app).post('/api/auth/register').send({
        name: 'Bob Clone',
        email: 'BOB@example.com',
        password: 'AnotherPassword123!',
      });

      expect(duplicateResponse.status).toBe(409);
      expect(duplicateResponse.body).toEqual({
        error: expect.any(String),
      });
    });

    it.each([
      {
        label: 'missing name',
        payload: { email: 'user@example.com', password: 'Password123!' },
      },
      {
        label: 'blank name',
        payload: { name: '   ', email: 'user@example.com', password: 'Password123!' },
      },
      {
        label: 'missing email',
        payload: { name: 'Test User', password: 'Password123!' },
      },
      {
        label: 'invalid email format',
        payload: { name: 'Test User', email: 'not-an-email', password: 'Password123!' },
      },
      {
        label: 'missing password',
        payload: { name: 'Test User', email: 'user@example.com' },
      },
      {
        label: 'short password under 6 characters',
        payload: { name: 'Test User', email: 'user@example.com', password: '12345' },
      },
      {
        label: 'invalid role value',
        payload: {
          name: 'Test User',
          email: 'user@example.com',
          password: 'Password123!',
          role: 'SUPERADMIN',
        },
      },
    ])('returns 400 validation error for $label', async ({ payload }) => {
      const response = await request(app).post('/api/auth/register').send(payload);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: expect.any(String),
      });
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      const passwordHash = await bcrypt.hash('SecretPass123!', 10);
      await prisma.user.create({
        data: {
          name: 'Charlie Brown',
          email: 'charlie@example.com',
          passwordHash,
          role: 'USER',
        },
      });
    });

    it('logs in with valid credentials and returns JWT with userId and role', async () => {
      const response = await request(app).post('/api/auth/login').send({
        email: '  CHARLIE@example.com ',
        password: 'SecretPass123!',
      });

      expect(response.status).toBe(200);
      expect(response.body.token).toEqual(expect.any(String));
      expect(response.body.user).toEqual({
        id: expect.any(String),
        name: 'Charlie Brown',
        email: 'charlie@example.com',
        role: 'USER',
        createdAt: expect.any(String),
      });
      expect(response.body.user).not.toHaveProperty('passwordHash');

      const decoded = jwt.verify(response.body.token, env.jwtSecret) as JwtPayload;
      expect(decoded.userId).toBe(response.body.user.id);
      expect(decoded.role).toBe('USER');
    });

    it('returns 401 when password is incorrect', async () => {
      const response = await request(app).post('/api/auth/login').send({
        email: 'charlie@example.com',
        password: 'WrongPassword!',
      });

      expect(response.status).toBe(401);
      expect(response.body).toEqual({
        error: expect.any(String),
      });
    });

    it('returns 401 when user does not exist', async () => {
      const response = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'SecretPass123!',
      });

      expect(response.status).toBe(401);
      expect(response.body).toEqual({
        error: expect.any(String),
      });
    });

    it.each([
      {
        label: 'missing email',
        payload: { password: 'SecretPass123!' },
      },
      {
        label: 'invalid email format',
        payload: { email: 'invalid-email', password: 'SecretPass123!' },
      },
      {
        label: 'missing password',
        payload: { email: 'charlie@example.com' },
      },
    ])('returns 400 validation error for $label', async ({ payload }) => {
      const response = await request(app).post('/api/auth/login').send(payload);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: expect.any(String),
      });
    });
  });
});
