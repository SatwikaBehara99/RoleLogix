import type { Request } from 'express';
import multer from 'multer';
import { getEnv } from '../config/env.js';
import { AppError } from './errorHandler.js';

const MAX_BYTES = Math.max(1, getEnv().maxResumeSizeMb) * 1024 * 1024;

export const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_BYTES,
    files: 1,
  },
  fileFilter: (_req: Request, file, cb) => {
    const isPdfMime = file.mimetype === 'application/pdf';
    const hasPdfExtension = file.originalname.toLowerCase().endsWith('.pdf');

    if (!isPdfMime || !hasPdfExtension) {
      cb(
        new AppError(
          400,
          'INVALID_FILE_TYPE',
          'Only valid PDF files (.pdf with application/pdf MIME type) are allowed.'
        )
      );
      return;
    }

    cb(null, true);
  },
});

export function assertValidPdfBuffer(buffer: Buffer): void {
  if (!buffer || buffer.length < 5) {
    throw new AppError(400, 'EMPTY_FILE', 'Uploaded PDF file is empty or corrupted.');
  }

  // Verify the PDF magic header (%PDF-)
  const header = buffer.subarray(0, 5).toString('ascii');
  if (header !== '%PDF-') {
    throw new AppError(
      400,
      'INVALID_PDF_SIGNATURE',
      'Uploaded file does not have a valid PDF signature (%PDF-).'
    );
  }
}
