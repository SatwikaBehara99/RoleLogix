import { connectDatabase, disconnectDatabase } from './config/db.js';
import { getEnv } from './config/env.js';
import { createApp } from './app.js';

async function bootstrap() {
  const env = getEnv();

  if (!env.jwtSecret || env.jwtSecret.length < 32) {
    throw new Error(
      'JWT_SECRET is missing or shorter than 32 characters. Copy server/.env.example to server/.env and set a strong random JWT_SECRET.'
    );
  }

  if (env.nodeEnv === 'production' && !process.env.CLIENT_URL) {
    throw new Error(
      'CLIENT_URL must be explicitly set in production to restrict CORS to your deployed frontend origin(s).'
    );
  }

  await connectDatabase();
  const app = createApp();

  const server = app.listen(env.port, () => {
    console.log(
      `RoleLogix API server listening on port ${env.port} (${env.nodeEnv})`
    );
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
