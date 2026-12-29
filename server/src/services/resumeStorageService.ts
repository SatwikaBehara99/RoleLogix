import crypto from 'node:crypto';
import { getConfiguredCloudinary } from '../config/cloudinary.js';
import { getEnv } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';

export interface StoredPdfResult {
  publicId: string;
  resourceType: string;
  fileUrl: string;
  checksumSha256: string;
}

export interface ResumeStorageAdapter {
  uploadPdf(params: {
    buffer: Buffer;
    userId: string;
    safeBaseName: string;
    versionNumber: number;
  }): Promise<StoredPdfResult>;
  deletePdf(publicId: string, resourceType: string): Promise<void>;
  fetchPdfStream(fileUrl: string, publicId: string): Promise<{
    buffer: Buffer;
    contentType: string;
  }>;
}

class CloudinaryResumeStorage implements ResumeStorageAdapter {
  async uploadPdf({
    buffer,
    userId,
    safeBaseName,
    versionNumber,
  }: {
    buffer: Buffer;
    userId: string;
    safeBaseName: string;
    versionNumber: number;
  }): Promise<StoredPdfResult> {
    const client = getConfiguredCloudinary();
    if (!client) {
      throw new AppError(
        503,
        'CLOUDINARY_NOT_CONFIGURED',
        'Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in server/.env to enable PDF resume uploads.',
        {
          requiredEnvVars: [
            'CLOUDINARY_CLOUD_NAME',
            'CLOUDINARY_API_KEY',
            'CLOUDINARY_API_SECRET',
          ],
        }
      );
    }

    const { cloudinaryFolder } = getEnv();
    const checksumSha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    const uniqueSuffix = crypto.randomBytes(4).toString('hex');
    const publicId = `${cloudinaryFolder}/${userId}/${safeBaseName}_v${versionNumber}_${uniqueSuffix}.pdf`;

    const result = await new Promise<{
      public_id: string;
      resource_type: string;
      secure_url: string;
    }>((resolve, reject) => {
      const uploadStream = client.uploader.upload_stream(
        {
          resource_type: 'raw',
          public_id: publicId,
          overwrite: false,
          use_filename: false,
          unique_filename: false,
        },
        (error, uploadResult) => {
          if (error || !uploadResult) {
            reject(
              new AppError(
                502,
                'CLOUDINARY_UPLOAD_FAILED',
                error?.message || 'Failed to upload PDF resume to Cloudinary.'
              )
            );
            return;
          }
          resolve({
            public_id: uploadResult.public_id,
            resource_type: uploadResult.resource_type,
            secure_url: uploadResult.secure_url,
          });
        }
      );
      uploadStream.end(buffer);
    });

    return {
      publicId: result.public_id,
      resourceType: result.resource_type || 'raw',
      fileUrl: result.secure_url,
      checksumSha256,
    };
  }

  async deletePdf(publicId: string, resourceType: string): Promise<void> {
    const client = getConfiguredCloudinary();
    if (!client) {
      throw new AppError(
        503,
        'CLOUDINARY_NOT_CONFIGURED',
        'Cloudinary is not configured. Cannot remove stored PDF from Cloudinary.'
      );
    }

    await client.uploader.destroy(publicId, {
      resource_type: resourceType || 'raw',
      invalidate: true,
    });
  }

  async fetchPdfStream(
    fileUrl: string,
    publicId: string
  ): Promise<{
    buffer: Buffer;
    contentType: string;
  }> {
    let response = await fetch(fileUrl);

    if (!response.ok && (response.status === 401 || response.status === 403)) {
      const client = getConfiguredCloudinary();
      if (client && publicId) {
        const signedUrl = client.utils.private_download_url(publicId, '', {
          resource_type: 'raw',
          type: 'upload',
          expires_at: Math.floor(Date.now() / 1000) + 300,
        });
        response = await fetch(signedUrl);
      }
    }

    if (!response.ok) {
      throw new AppError(
        502,
        'RESUME_FETCH_FAILED',
        `Unable to retrieve PDF file from storage (status ${response.status}).`
      );
    }
    const arrayBuffer = await response.arrayBuffer();
    return {
      buffer: Buffer.from(arrayBuffer),
      contentType: 'application/pdf',
    };
  }
}

let activeStorageAdapter: ResumeStorageAdapter = new CloudinaryResumeStorage();

export function getResumeStorage(): ResumeStorageAdapter {
  return activeStorageAdapter;
}

export function setResumeStorageAdapter(adapter: ResumeStorageAdapter): void {
  activeStorageAdapter = adapter;
}

export function resetResumeStorageAdapter(): void {
  activeStorageAdapter = new CloudinaryResumeStorage();
}
