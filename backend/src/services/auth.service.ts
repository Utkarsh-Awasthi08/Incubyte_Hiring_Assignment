import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { IUserRepository, UserRecord, UserRole } from '../repositories/user.repository';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_SALT_ROUNDS = 10;

export class AuthServiceError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = 'AuthServiceError';
  }
}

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
      throw new AuthServiceError(409, 'Email is already registered');
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    const user = await this.userRepository.create({
      name,
      email,
      passwordHash,
      role,
    });

    return {
      token: this.generateToken(user),
      user: this.toPublicUser(user),
    };
  }

  async login(input: LoginInput): Promise<AuthResponse> {
    const email = this.validateEmail(input.email);
    const password = this.validateLoginPassword(input.password);

    const user = await this.userRepository.findByEmail(email);
    if (!user) {
      throw new AuthServiceError(401, 'Invalid email or password');
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      throw new AuthServiceError(401, 'Invalid email or password');
    }

    return {
      token: this.generateToken(user),
      user: this.toPublicUser(user),
    };
  }

  private validateName(name: unknown): string {
    if (typeof name !== 'string' || name.trim().length === 0) {
      throw new AuthServiceError(400, 'Name is required');
    }
    return name.trim();
  }

  private validateEmail(email: unknown): string {
    if (typeof email !== 'string') {
      throw new AuthServiceError(400, 'Valid email is required');
    }
    const normalized = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalized)) {
      throw new AuthServiceError(400, 'Valid email is required');
    }
    return normalized;
  }

  private validateNewPassword(password: unknown): string {
    if (typeof password !== 'string' || password.length < 6) {
      throw new AuthServiceError(400, 'Password must be at least 6 characters long');
    }
    return password;
  }

  private validateLoginPassword(password: unknown): string {
    if (typeof password !== 'string' || password.length === 0) {
      throw new AuthServiceError(400, 'Password is required');
    }
    return password;
  }

  private validateRole(role: unknown): UserRole {
    if (role === undefined) {
      return 'USER';
    }
    if (role !== 'USER' && role !== 'ADMIN') {
      throw new AuthServiceError(400, 'Role must be either USER or ADMIN');
    }
    return role;
  }

  private generateToken(user: UserRecord): string {
    return jwt.sign({ userId: user.id, role: user.role }, env.jwtSecret, {
      expiresIn: '24h',
    });
  }

  private toPublicUser(user: UserRecord): PublicUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    };
  }
}
