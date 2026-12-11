import { PrismaClient, Role } from '@prisma/client';
import { prisma as defaultPrisma } from '../config/prisma';

export type UserRole = Role;

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: Date;
}

export interface CreateUserInput {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
}

export interface IUserRepository {
  findByEmail(email: string): Promise<UserRecord | null>;
  findById(id: string): Promise<UserRecord | null>;
  create(data: CreateUserInput): Promise<UserRecord>;
}

/** Repository responsible for user persistence via Prisma. */
export class UserRepository implements IUserRepository {
  constructor(private readonly db: PrismaClient = defaultPrisma) {}

  async findByEmail(email: string): Promise<UserRecord | null> {
    return this.db.user.findUnique({ where: { email } });
  }

  async findById(id: string): Promise<UserRecord | null> {
    return this.db.user.findUnique({ where: { id } });
  }

  async create(data: CreateUserInput): Promise<UserRecord> {
    return this.db.user.create({ data });
  }
}
