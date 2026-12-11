import { Router } from 'express';
import { createAuthRouter } from './auth.routes';
import { createHealthRouter } from './health.routes';

export const createApiRouter = (): Router => {
  const router = Router();

  router.use('/health', createHealthRouter());
  router.use('/auth', createAuthRouter());

  return router;
};
