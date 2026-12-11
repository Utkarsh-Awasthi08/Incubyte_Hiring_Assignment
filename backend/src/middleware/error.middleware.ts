import { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/app-error';

const isJsonSyntaxError = (err: unknown): err is SyntaxError =>
  err instanceof SyntaxError && 'body' in err;

/** Centralized Express error-handling middleware. */
export const errorHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }

  if (isJsonSyntaxError(err)) {
    res.status(400).json({ error: 'Invalid JSON request body' });
    return;
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error(err);
  }

  res.status(500).json({ error: 'Internal server error' });
};
