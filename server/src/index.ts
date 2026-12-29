import { connectDatabase, disconnectDatabase } from './config/db.js';
import { getEnv } from './config/env.js';
import { createApp } from './app.js';

async function bootstrap() {
  const env = getEnv();

  if (!env.jwtSecret || env.jwtSecret.length < 16) {
    throw new Error(
      'JWT_SECRET is missing or too short. Copy server/.env.example to server/.env and set a strong JWT_SECRET (at least 32 characters).'
    );
  }

  await connectDatabase();
  const app = createApp();

  const server = app.listen(env.port, () => {
    console.log(`RoleLogix API server listening on http://localhost:${env.port}`);
  });

  const shutdown = async (signal: string) => {
    console.log(`Received ${signal}. Shutting down RoleLogix server gracefully...`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error(
    'Failed to start RoleLogix API server:',
    err instanceof Error ? err.message : err
  );
  process.exit(1);
});
