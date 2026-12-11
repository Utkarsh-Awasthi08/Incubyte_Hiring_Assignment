import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AuthUserPayload } from '../types/express';

const BEARER_PREFIX = 'Bearer ';

const extractBearerToken = (authHeader?: string): string | null => {
  if (!authHeader || !authHeader.startsWith(BEARER_PREFIX)) {
    return null;
  }
  const token = authHeader.slice(BEARER_PREFIX.length).trim();
  return token.length > 0 ? token : null;
};

const isValidPayload = (payload: unknown): payload is AuthUserPayload => {
  if (typeof payload !== 'object' || payload === null) {
    return false;
  }
  const record = payload as Record<string, unknown>;
  return (
    typeof record.userId === 'string' &&
    record.userId.length > 0 &&
    (record.role === 'USER' || record.role === 'ADMIN')
  );
};

/** Verifies the Bearer JWT and attaches user identity to req.user. */
export const authenticate = (req: Request, res: Response, next: NextFunction): void => {
  const token = extractBearerToken(req.headers.authorization);
  if (!token) {
    res.status(401).json({ error: 'Authentication token is required' });
    return;
  }

  try {
    const decoded = jwt.verify(token, env.jwtSecret);
    if (!isValidPayload(decoded)) {
      res.status(401).json({ error: 'Invalid token payload' });
      return;
    }
    req.user = {
      userId: decoded.userId,
      role: decoded.role,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token' });
  }
};

/** Restricts access to users with the ADMIN role. */
export const requireAdmin = (req: Request, res: Response, next: NextFunction): void => {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  if (req.user.role !== 'ADMIN') {
    res.status(403).json({ error: 'Admin privileges required' });
    return;
  }

  next();
};
