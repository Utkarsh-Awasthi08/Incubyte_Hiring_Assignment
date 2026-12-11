import cors from 'cors';
import express, { Application } from 'express';

export const createApp = (): Application => {
  const app = express();

  app.use(cors());
  app.use(express.json());

  return app;
};

export const app = createApp();
export default app;
