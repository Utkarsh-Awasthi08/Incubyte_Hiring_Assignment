import app from './app';
import { env } from './config/env';

const server = app.listen(env.port, () => {
  console.log(`Server running on http://localhost:${env.port} (${env.nodeEnv})`);
});

server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${env.port} is already in use. Update PORT in .env and try again.`);
    process.exit(1);
  }
  throw err;
});
