import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(8080),
  APP_BASE_URL: z.string().url().default('http://localhost:5173'),
  CAMPUS_TZ: z.string().min(1).default('Asia/Kolkata'),
  ALLOWED_EMAIL_DOMAINS: z.string().min(1).default('example.edu'),

  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  OTP_PEPPER: z.string().min(8, 'OTP_PEPPER must be at least 8 characters'),
  CODE_ENCRYPTION_KEY: z.string().min(1, 'CODE_ENCRYPTION_KEY is required'),

  CLOUDANT_URL: z.string().optional().default(''),
  CLOUDANT_SETUP_APIKEY: z.string().optional().default(''),
  CLOUDANT_APIKEY: z.string().optional().default(''),
  CLOUDANT_DB: z.string().min(1).default('claimpoint'),
  CLOUDANT_AUDIT_DB: z.string().min(1).default('claimpoint_audit'),

  STORAGE_PROVIDER: z.enum(['local', 'cos']).default('local'),
  LOCAL_STORAGE_DIR: z.string().optional().default('./data/uploads'),

  COS_ENDPOINT: z.string().optional().default(''),
  COS_APIKEY: z.string().optional().default(''),
  COS_INSTANCE_CRN: z.string().optional().default(''),
  COS_FILES_BUCKET: z.string().optional().default(''),
  COS_BACKUP_BUCKET: z.string().optional().default(''),

  MAIL_DRIVER: z.enum(['console', 'smtp']).default('console'),
});

export function validateEnv(source = process.env) {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const missing = result.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${missing}`);
  }
  return result.data;
}
