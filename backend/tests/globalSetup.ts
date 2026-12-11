import { execSync } from 'child_process';
import dotenv from 'dotenv';
import path from 'path';

export default async function globalSetup(): Promise<void> {
  const backendRoot = path.resolve(__dirname, '..');
  dotenv.config({
    path: path.resolve(backendRoot, '.env.test'),
    override: true,
  });

  execSync('npx prisma migrate deploy', {
    cwd: backendRoot,
    env: { ...process.env },
    stdio: 'pipe',
  });
}
