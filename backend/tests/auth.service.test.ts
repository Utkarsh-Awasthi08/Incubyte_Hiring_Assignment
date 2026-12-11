import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../src/config/env';
import { IUserRepository, UserRecord } from '../src/repositories/user.repository';
import { AuthService } from '../src/services/auth.service';

describe('AuthService (Unit Tests)', () => {
  let mockUserRepo: jest.Mocked<IUserRepository>;
  let authService: AuthService;

  beforeEach(() => {
    mockUserRepo = {
      findByEmail: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
    };
    authService = new AuthService(mockUserRepo);
  });

  describe('register', () => {
    it('hashes password, saves user via repository, and returns sanitized user + JWT', async () => {
      mockUserRepo.findByEmail.mockResolvedValue(null);
      mockUserRepo.create.mockImplementation(async (data) => ({
        id: 'user-uuid-1',
        name: data.name,
        email: data.email,
        passwordHash: data.passwordHash,
        role: data.role,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      }));

      const result = await authService.register({
        name: '  Jane Doe  ',
        email: 'JANE@Example.com',
        password: 'StrongPassword1!',
      });

      expect(mockUserRepo.findByEmail).toHaveBeenCalledWith('jane@example.com');
      expect(mockUserRepo.create).toHaveBeenCalledWith({
        name: 'Jane Doe',
        email: 'jane@example.com',
        passwordHash: expect.any(String),
        role: 'USER',
      });

      const savedHash = mockUserRepo.create.mock.calls[0][0].passwordHash;
      expect(savedHash).not.toBe('StrongPassword1!');
      expect(await bcrypt.compare('StrongPassword1!', savedHash)).toBe(true);

      expect(result.user).toEqual({
        id: 'user-uuid-1',
        name: 'Jane Doe',
        email: 'jane@example.com',
        role: 'USER',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      });

      const decoded = jwt.verify(result.token, env.jwtSecret) as { userId: string; role: string };
      expect(decoded.userId).toBe('user-uuid-1');
      expect(decoded.role).toBe('USER');
    });

    it('throws conflict error when email already exists', async () => {
      const existing: UserRecord = {
        id: 'existing-id',
        name: 'Existing User',
        email: 'jane@example.com',
        passwordHash: 'hashed',
        role: 'USER',
        createdAt: new Date(),
      };
      mockUserRepo.findByEmail.mockResolvedValue(existing);

      await expect(
        authService.register({
          name: 'Jane Doe',
          email: 'jane@example.com',
          password: 'StrongPassword1!',
        })
      ).rejects.toMatchObject({
        statusCode: 409,
      });
      expect(mockUserRepo.create).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    it('verifies password and returns sanitized user + JWT', async () => {
      const passwordHash = await bcrypt.hash('StrongPassword1!', 10);
      mockUserRepo.findByEmail.mockResolvedValue({
        id: 'user-uuid-2',
        name: 'Admin Jane',
        email: 'admin@example.com',
        passwordHash,
        role: 'ADMIN',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      });

      const result = await authService.login({
        email: 'ADMIN@example.com',
        password: 'StrongPassword1!',
      });

      expect(mockUserRepo.findByEmail).toHaveBeenCalledWith('admin@example.com');
      expect(result.user).not.toHaveProperty('passwordHash');
      expect(result.user.role).toBe('ADMIN');

      const decoded = jwt.verify(result.token, env.jwtSecret) as { userId: string; role: string };
      expect(decoded.userId).toBe('user-uuid-2');
      expect(decoded.role).toBe('ADMIN');
    });

    it('throws 401 error when user does not exist', async () => {
      mockUserRepo.findByEmail.mockResolvedValue(null);

      await expect(
        authService.login({
          email: 'missing@example.com',
          password: 'StrongPassword1!',
        })
      ).rejects.toMatchObject({
        statusCode: 401,
      });
    });

    it('throws 401 error when password does not match', async () => {
      const passwordHash = await bcrypt.hash('CorrectPassword1!', 10);
      mockUserRepo.findByEmail.mockResolvedValue({
        id: 'user-uuid-2',
        name: 'Jane',
        email: 'jane@example.com',
        passwordHash,
        role: 'USER',
        createdAt: new Date(),
      });

      await expect(
        authService.login({
          email: 'jane@example.com',
          password: 'WrongPassword1!',
        })
      ).rejects.toMatchObject({
        statusCode: 401,
      });
    });
  });
});
