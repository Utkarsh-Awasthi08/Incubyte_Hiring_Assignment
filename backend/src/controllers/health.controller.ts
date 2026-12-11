import { Request, Response } from 'express';
import { HealthService } from '../services/health.service';

/** HTTP controller handling health-check requests. */
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  getHealth = async (_req: Request, res: Response): Promise<void> => {
    const health = await this.healthService.checkHealth();
    const statusCode = health.status === 'ok' ? 200 : 503;
    res.status(statusCode).json(health);
  };
}
