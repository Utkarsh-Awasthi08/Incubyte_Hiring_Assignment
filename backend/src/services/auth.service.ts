import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { BadRequestError, ConflictError, UnauthorizedError } from '../errors/app-error';
import { IUserRepository, UserRecord, UserRole } from '../repositories/user.repository';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_SALT_ROUNDS = 10;

export interface RegisterInput {
  name?: unknown;
  email?: unknown;
  password?: unknown;
  role?: unknown;
}

export interface LoginInput {
  email?: unknown;
  password?: unknown;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: Date;
}

export interface AuthResponse {
  token: string;
  user: PublicUser;
}

/** Service handling user registration, authentication, and JWT generation. */
export class AuthService {
  constructor(private readonly userRepository: IUserRepository) {}

  async register(input: RegisterInput): Promise<AuthResponse> {
    const name = this.validateName(input.name);
    const email = this.validateEmail(input.email);
    const password = this.validateNewPassword(input.password);
    const role = this.validateRole(input.role);

    const existingUser = await this.userRepository.findByEmail(email);
    if (existingUser) {
      throw new ConflictError('Email is already registered');
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    const user = await this.userRepository.create({
      name,
      email,
      passwordHash,
      role,
    });

    return this.buildAuthResponse(user);
  }

  async login(input: LoginInput): Promise<AuthResponse> {
    const email = this.validateEmail(input.email);
    const password = this.validateLoginPassword(input.password);

    const user = await this.userRepository.findByEmail(email);
    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    return this.buildAuthResponse(user);
  }

  private validateName(name: unknown): string {
    if (typeof name !== 'string' || name.trim().length === 0) {
      throw new BadRequestError('Name is required');
    }
    return name.trim();
  }

  private validateEmail(email: unknown): string {
    if (typeof email !== 'string') {
      throw new BadRequestError('Valid email is required');
    }
    const normalized = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalized)) {
      throw new BadRequestError('Valid email is required');
    }
    return normalized;
  }

  private validateNewPassword(password: unknown): string {
    if (typeof password !== 'string' || password.length < 6) {
      throw new BadRequestError('Password must be at least 6 characters long');
    }
    return password;
  }

  private validateLoginPassword(password: unknown): string {
    if (typeof password !== 'string' || password.length === 0) {
      throw new BadRequestError('Password is required');
    }
    return password;
  }

  private validateRole(role: unknown): UserRole {
    if (role === undefined) {
      return 'USER';
    }
    if (role !== 'USER' && role !== 'ADMIN') {
      throw new BadRequestError('Role must be either USER or ADMIN');
    }
    return role;
  }

  private buildAuthResponse(user: UserRecord): AuthResponse {
    const token = jwt.sign({ userId: user.id, role: user.role }, env.jwtSecret, {
      expiresIn: '24h',
    });

    return {
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
      },
    };
  }
}
