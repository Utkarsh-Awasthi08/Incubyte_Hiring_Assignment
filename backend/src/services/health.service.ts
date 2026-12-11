import { IHealthRepository } from '../repositories/health.repository';

export interface HealthStatus {
  status: 'ok' | 'error';
  database: 'connected' | 'disconnected';
  timestamp: string;
}

/** Service encapsulating health-check evaluation logic. */
export class HealthService {
  constructor(private readonly healthRepository: IHealthRepository) {}

  async checkHealth(): Promise<HealthStatus> {
    try {
      const isConnected = await this.healthRepository.pingDatabase();
      return {
        status: isConnected ? 'ok' : 'error',
        database: isConnected ? 'connected' : 'disconnected',
        timestamp: new Date().toISOString(),
      };
    } catch {
      return {
        status: 'error',
        database: 'disconnected',
        timestamp: new Date().toISOString(),
      };
    }
  }
}
