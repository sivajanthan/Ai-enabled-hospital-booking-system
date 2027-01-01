import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  DATABASE_URL: z.string().min(1),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  AI_SERVICE_URL: z.string().url().default('http://127.0.0.1:8000'),
  AI_INTERNAL_API_KEY: z.string().min(16),
  WHATSAPP_MODE: z.enum(['mock', 'meta', 'twilio']).default('mock'),
  WHATSAPP_META_TOKEN: z.string().optional().default(''),
  WHATSAPP_META_PHONE_NUMBER_ID: z.string().optional().default(''),
  WHATSAPP_TWILIO_ACCOUNT_SID: z.string().optional().default(''),
  WHATSAPP_TWILIO_AUTH_TOKEN: z.string().optional().default(''),
  WHATSAPP_TWILIO_FROM: z.string().optional().default('whatsapp:+14155238886'),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('❌ Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
