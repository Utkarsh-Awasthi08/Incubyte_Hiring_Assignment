import cors from 'cors';
import express, { Application } from 'express';
import { createApiRouter } from './routes';

export const createApp = (): Application => {
  const app = express();

  app.use(cors());
  app.use(express.json());
  app.use('/api', createApiRouter());

  return app;
};

export const app = createApp();
export default app;
