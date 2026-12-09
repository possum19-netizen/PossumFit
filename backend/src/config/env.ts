import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

// Development-only fallbacks. They are rejected when NODE_ENV=production.
const DEV_JWT_SECRET = 'dev-possumfit-jwt-secret-change-in-production-32chars';
const DEV_ENCRYPTION_SECRET = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

// Placeholder values shipped in .env.example / docker-compose.yml / older defaults.
const KNOWN_INSECURE_SECRETS = new Set([
  DEV_JWT_SECRET,
  DEV_ENCRYPTION_SECRET,
  'change-this-to-a-long-random-jwt-secret-in-production',
  'change-this-jwt-secret-in-production-32chars',
]);

const envSchema = z
  .object({
    PORT: z.coerce.number().int().positive().default(4000),
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    DATABASE_URL: z.string().min(1).default('postgresql://possumfit:possumfit_secret@localhost:5432/possumfit'),
    JWT_SECRET: z.string().min(16).default(DEV_JWT_SECRET),
    ENCRYPTION_SECRET: z.string().min(32).default(DEV_ENCRYPTION_SECRET),
    CORS_ORIGIN: z.string().default('http://localhost:5173'),
    GEMINI_DEFAULT_MODEL: z.string().default('gemini-3.5-flash-lite'),
    GEMINI_SYSTEM_API_KEY: z.string().optional().default(''),
  })
  .superRefine((cfg, ctx) => {
    if (cfg.NODE_ENV !== 'production') return;
    for (const key of ['JWT_SECRET', 'ENCRYPTION_SECRET'] as const) {
      if (KNOWN_INSECURE_SECRETS.has(cfg[key])) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [key],
          message: `${key} must be set to a unique random value in production (it is using a development/placeholder default)`,
        });
      }
    }
  });

export const env = envSchema.parse(process.env);
