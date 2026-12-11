import { Request, Response } from 'express';
import request from 'supertest';
import app from '../src/app';
import { prisma } from '../src/config/prisma';
import { HealthController } from '../src/controllers/health.controller';
import { IHealthRepository } from '../src/repositories/health.repository';
import { HealthService } from '../src/services/health.service';

describe('GET /api/health', () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('should use the test database configuration during test runs', () => {
    expect(process.env.NODE_ENV).toBe('test');
    expect(process.env.DATABASE_URL).toBe('file:./test.db');
  });

  it('should return 200 OK with service and database health status', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      status: 'ok',
      database: 'connected',
      timestamp: expect.any(String),
    });
    expect(Number.isNaN(Date.parse(response.body.timestamp))).toBe(false);
  });

  it('should return 503 when the database check fails', async () => {
    const failingRepo: IHealthRepository = {
      pingDatabase: jest.fn().mockRejectedValue(new Error('DB unreachable')),
    };
    const service = new HealthService(failingRepo);
    const controller = new HealthController(service);

    const statusMock = jest.fn().mockReturnThis();
    const jsonMock = jest.fn();
    const res = { status: statusMock, json: jsonMock } as unknown as Response;

    await controller.getHealth({} as Request, res);

    expect(statusMock).toHaveBeenCalledWith(503);
    expect(jsonMock).toHaveBeenCalledWith({
      status: 'error',
      database: 'disconnected',
      timestamp: expect.any(String),
    });
  });
});
