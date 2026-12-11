import { Router } from 'express';
import { createAuthRouter } from './auth.routes';
import { createEventRouter } from './event.routes';
import { createHealthRouter } from './health.routes';

export const createApiRouter = (): Router => {
  const router = Router();

  router.use('/health', createHealthRouter());
  router.use('/auth', createAuthRouter());
  router.use('/events', createEventRouter());

  return router;
};
