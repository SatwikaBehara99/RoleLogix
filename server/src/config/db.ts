import mongoose from 'mongoose';
import { getEnv } from './env.js';

export async function connectDatabase(): Promise<void> {
  const { mongoUri } = getEnv();
  if (!mongoUri) {
    throw new Error(
      'MONGODB_URI is not configured. Copy server/.env.example to server/.env and set your MongoDB Atlas connection string.'
    );
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(mongoUri);
}
