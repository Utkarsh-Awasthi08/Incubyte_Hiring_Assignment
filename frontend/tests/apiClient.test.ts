import { AxiosError, AxiosHeaders, InternalAxiosRequestConfig } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  apiClient,
  getStoredToken,
  setStoredAuth,
  setUnauthorizedHandler,
} from '../src/api/client';
import { User } from '../src/types';

const sampleUser: User = {
  id: 'u1',
  name: 'Alice',
  email: 'alice@example.com',
  role: 'USER',
  createdAt: new Date().toISOString(),
};

describe('Axios apiClient interceptors', () => {
  beforeEach(() => {
    localStorage.clear();
    setUnauthorizedHandler(null);
  });

  it('attaches JWT token from localStorage to request Authorization header', () => {
    setStoredAuth('jwt-token-123', sampleUser);

    const handlers = (
      apiClient.interceptors.request as unknown as {
        handlers: Array<{ fulfilled: (config: InternalAxiosRequestConfig) => InternalAxiosRequestConfig }>;
      }
    ).handlers;

    const config = {
      headers: new AxiosHeaders(),
    } as InternalAxiosRequestConfig;

    const result = handlers[0].fulfilled(config);
    expect(result.headers.Authorization).toBe('Bearer jwt-token-123');
  });

  it('clears storage and invokes unauthorizedHandler on 401 for protected routes', async () => {
    setStoredAuth('expired-token', sampleUser);
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    const handlers = (
      apiClient.interceptors.response as unknown as {
        handlers: Array<{ rejected: (error: AxiosError) => Promise<never> }>;
      }
    ).handlers;

    const axiosError = new AxiosError(
      'Unauthorized',
      '401',
      { url: '/events', headers: new AxiosHeaders() } as InternalAxiosRequestConfig,
      undefined,
      {
        status: 401,
        statusText: 'Unauthorized',
        headers: {},
        config: { headers: new AxiosHeaders() } as InternalAxiosRequestConfig,
        data: { error: 'Token expired' },
      }
    );

    await expect(handlers[0].rejected(axiosError)).rejects.toThrow();
    expect(getStoredToken()).toBeNull();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('does not trigger unauthorized redirect on 401 from /auth/login', async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    const handlers = (
      apiClient.interceptors.response as unknown as {
        handlers: Array<{ rejected: (error: AxiosError) => Promise<never> }>;
      }
    ).handlers;

    const axiosError = new AxiosError(
      'Unauthorized',
      '401',
      { url: '/auth/login', headers: new AxiosHeaders() } as InternalAxiosRequestConfig,
      undefined,
      {
        status: 401,
        statusText: 'Unauthorized',
        headers: {},
        config: { headers: new AxiosHeaders() } as InternalAxiosRequestConfig,
        data: { error: 'Invalid email or password' },
      }
    );

    await expect(handlers[0].rejected(axiosError)).rejects.toThrow();
    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});
