import { Router } from 'express';
import { HealthController } from '../controllers/health.controller';
import { HealthRepository } from '../repositories/health.repository';
import { HealthService } from '../services/health.service';

export const createHealthRouter = (): Router => {
  const router = Router();
  const healthRepository = new HealthRepository();
  const healthService = new HealthService(healthRepository);
  const healthController = new HealthController(healthService);

  router.get('/', healthController.getHealth);

  return router;
};
