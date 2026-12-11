import express, { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { env } from '../src/config/env';
import { authenticate, requireAdmin } from '../src/middleware/auth.middleware';

describe('Auth Middleware (authenticate & requireAdmin)', () => {
  const createProtectedTestApp = () => {
    const testApp = express();
    testApp.get('/protected', authenticate, (req: Request, res: Response) => {
      res.status(200).json({ user: req.user });
    });
    testApp.get('/admin-only', authenticate, requireAdmin, (req: Request, res: Response) => {
      res.status(200).json({ user: req.user });
    });
    return testApp;
  };

  describe('authenticate', () => {
    it('allows requests with a valid Bearer JWT and sets req.user', async () => {
      const testApp = createProtectedTestApp();
      const token = jwt.sign({ userId: 'user-123', role: 'USER' }, env.jwtSecret, {
        expiresIn: '1h',
      });

      const response = await request(testApp)
        .get('/protected')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.user).toEqual({
        userId: 'user-123',
        role: 'USER',
      });
    });

    it('returns 401 when Authorization header is missing', async () => {
      const testApp = createProtectedTestApp();
      const response = await request(testApp).get('/protected');

      expect(response.status).toBe(401);
      expect(response.body).toEqual({
        error: expect.any(String),
      });
    });

    it('returns 401 when Authorization header is not Bearer format', async () => {
      const testApp = createProtectedTestApp();
      const token = jwt.sign({ userId: 'user-123', role: 'USER' }, env.jwtSecret);

      const response = await request(testApp)
        .get('/protected')
        .set('Authorization', `Basic ${token}`);

      expect(response.status).toBe(401);
      expect(response.body).toEqual({
        error: expect.any(String),
      });
    });

    it('returns 401 when JWT token is invalid or signed with wrong secret', async () => {
      const testApp = createProtectedTestApp();
      const badToken = jwt.sign({ userId: 'user-123', role: 'USER' }, 'wrong-secret');

      const response = await request(testApp)
        .get('/protected')
        .set('Authorization', `Bearer ${badToken}`);

      expect(response.status).toBe(401);
      expect(response.body).toEqual({
        error: expect.any(String),
      });
    });

    it('returns 401 when JWT token is expired', async () => {
      const testApp = createProtectedTestApp();
      const expiredToken = jwt.sign({ userId: 'user-123', role: 'USER' }, env.jwtSecret, {
        expiresIn: '-10s',
      });

      const response = await request(testApp)
        .get('/protected')
        .set('Authorization', `Bearer ${expiredToken}`);

      expect(response.status).toBe(401);
      expect(response.body).toEqual({
        error: expect.any(String),
      });
    });
  });

  describe('requireAdmin', () => {
    it('allows ADMIN users through to the route handler', async () => {
      const testApp = createProtectedTestApp();
      const adminToken = jwt.sign({ userId: 'admin-1', role: 'ADMIN' }, env.jwtSecret, {
        expiresIn: '1h',
      });

      const response = await request(testApp)
        .get('/admin-only')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.user).toEqual({
        userId: 'admin-1',
        role: 'ADMIN',
      });
    });

    it('returns 403 Forbidden when authenticated user is not ADMIN', async () => {
      const testApp = createProtectedTestApp();
      const userToken = jwt.sign({ userId: 'user-1', role: 'USER' }, env.jwtSecret, {
        expiresIn: '1h',
      });

      const response = await request(testApp)
        .get('/admin-only')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(403);
      expect(response.body).toEqual({
        error: expect.any(String),
      });
    });

    it('returns 401 if requireAdmin is called without req.user populated', () => {
      const req = {} as Request;
      const statusMock = jest.fn().mockReturnThis();
      const jsonMock = jest.fn();
      const res = { status: statusMock, json: jsonMock } as unknown as Response;
      const next = jest.fn();

      requireAdmin(req, res, next);

      expect(next).not.toHaveBeenCalled();
      expect(statusMock).toHaveBeenCalledWith(401);
      expect(jsonMock).toHaveBeenCalledWith({
        error: expect.any(String),
      });
    });
  });
});
