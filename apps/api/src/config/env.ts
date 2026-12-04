import 'dotenv/config';
import path from 'node:path';

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 4000),
  appOrigin: process.env.APP_ORIGIN ?? 'http://localhost:5173',
  publicBaseUrl: process.env.PUBLIC_BASE_URL ?? 'http://localhost:5173',
  sessionSecret:
    process.env.SESSION_SECRET ??
    'ctu-dev-session-secret-change-before-staging-or-production-64c',
  sessionTtlHours: Number(process.env.SESSION_TTL_HOURS ?? 12),
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  storageRoot: path.resolve(process.cwd(), process.env.STORAGE_ROOT ?? './storage'),
  studentVerificationMode:
    (process.env.STUDENT_VERIFICATION_MODE as 'dob' | 'verification_code' | 'demo_otp') ??
    'dob',
  enableQrVerification: process.env.ENABLE_QR_VERIFICATION !== 'false',
  maxImportFileBytes: Number(process.env.MAX_IMPORT_FILE_BYTES ?? 50 * 1024 * 1024),
  maxImportSheets: Number(process.env.MAX_IMPORT_SHEETS ?? 0),
  maxImportRows: Number(process.env.MAX_IMPORT_ROWS ?? 0),
  maxPhotoBytes: Number(process.env.MAX_PHOTO_BYTES ?? 5 * 1024 * 1024),
  maxZipBytes: Number(process.env.MAX_ZIP_BYTES ?? 50 * 1024 * 1024),
};
