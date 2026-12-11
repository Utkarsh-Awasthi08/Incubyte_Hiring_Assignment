import express from 'express';
import request from 'supertest';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from '../src/errors/app-error';
import { errorHandler } from '../src/middleware/error.middleware';

describe('Centralized Error Middleware', () => {
  const createErrorTestApp = () => {
    const testApp = express();
    testApp.use(express.json());

    testApp.post('/echo', (req, res) => {
      res.status(200).json(req.body);
    });
    testApp.get('/bad-request', () => {
      throw new BadRequestError('Bad input');
    });
    testApp.get('/unauthorized', () => {
      throw new UnauthorizedError('Unauthorized access');
    });
    testApp.get('/forbidden', () => {
      throw new ForbiddenError('Forbidden resource');
    });
    testApp.get('/not-found', () => {
      throw new NotFoundError('Resource not found');
    });
    testApp.get('/conflict', () => {
      throw new ConflictError('Duplicate entry');
    });
    testApp.get('/unexpected', () => {
      throw new Error('Unexpected database crash');
    });

    testApp.use(errorHandler);
    return testApp;
  };

  it.each([
    { path: '/bad-request', status: 400, message: 'Bad input' },
    { path: '/unauthorized', status: 401, message: 'Unauthorized access' },
    { path: '/forbidden', status: 403, message: 'Forbidden resource' },
    { path: '/not-found', status: 404, message: 'Resource not found' },
    { path: '/conflict', status: 409, message: 'Duplicate entry' },
  ])('maps AppError ($status) cleanly to JSON error response', async ({ path, status, message }) => {
    const testApp = createErrorTestApp();
    const response = await request(testApp).get(path);

    expect(response.status).toBe(status);
    expect(response.body).toEqual({ error: message });
  });

  it('returns 400 for malformed JSON request payloads', async () => {
    const testApp = createErrorTestApp();
    const response = await request(testApp)
      .post('/echo')
      .set('Content-Type', 'application/json')
      .send('{"invalidJson": ');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: 'Invalid JSON request body' });
  });

  it('returns 500 without leaking internals for unexpected errors', async () => {
    const testApp = createErrorTestApp();
    const response = await request(testApp).get('/unexpected');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: 'Internal server error' });
  });
});
