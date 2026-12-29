import { v2 as cloudinary } from 'cloudinary';
import { getEnv, isCloudinaryConfigured } from './env.js';

export function getConfiguredCloudinary() {
  if (!isCloudinaryConfigured()) {
    return null;
  }

  const env = getEnv();
  cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
    secure: true,
  });

  return cloudinary;
}
