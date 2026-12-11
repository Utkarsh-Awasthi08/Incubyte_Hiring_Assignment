import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../config/prisma';

export interface IHealthRepository {
  pingDatabase(): Promise<boolean>;
}

/** Repository responsible for checking database connectivity. */
export class HealthRepository implements IHealthRepository {
  constructor(private readonly db: PrismaClient = defaultPrisma) {}

  async pingDatabase(): Promise<boolean> {
    await this.db.$queryRaw`SELECT 1`;
    return true;
  }
}
