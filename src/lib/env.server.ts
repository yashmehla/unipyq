import { z } from 'zod';

const serverEnvSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  STORAGE_PROVIDER: z.enum(['r2', 'b2', 'supabase', 'google_drive']).default('r2'),
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_PRIVATE_BUCKET: z.string().optional(),
  R2_PUBLIC_BUCKET: z.string().optional(),
  R2_PUBLIC_BASE_URL: z.string().optional(),
  TURNSTILE_SECRET_KEY: z.string().optional(),
  ADMIN_EMAIL: z.string().email().default('codelabs@jmit.ac.in'),
  ADMINPASS: z.string().optional(),
  SENTRY_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
});

export function getServerEnv() {
  if (typeof window !== 'undefined') {
    throw new Error('getServerEnv() must only be called on the server');
  }
  return serverEnvSchema.parse(process.env);
}
