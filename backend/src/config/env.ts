import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().min(1).default('postgresql://possumfit:possumfit_secret@localhost:5432/possumfit'),
  JWT_SECRET: z.string().min(16).default('dev-possumfit-jwt-secret-change-in-production-32chars'),
  ENCRYPTION_SECRET: z.string().min(32).default('0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  GEMINI_DEFAULT_MODEL: z.string().default('gemini-3.5-flash-lite'),
  GEMINI_SYSTEM_API_KEY: z.string().optional().default(''),
});

export const env = envSchema.parse(process.env);
