import { connectDatabase } from './config/db.js';
import { getEnv } from './config/env.js';
import { createApp } from './app.js';

async function bootstrap() {
  const env = getEnv();

  if (!env.jwtSecret) {
    throw new Error(
      'JWT_SECRET is not configured. Copy server/.env.example to server/.env and set a strong JWT_SECRET.'
    );
  }

  await connectDatabase();
  const app = createApp();

  app.listen(env.port, () => {
    console.log(`RoleLogix API server listening on http://localhost:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start RoleLogix API server:', err);
  process.exit(1);
});
