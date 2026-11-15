import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32),
  OTP_SECRET: z.string().min(32),
  COLLEGE_EMAIL_DOMAIN: z.string().min(1).default('edu,edu.in,ac.in'),
  RESEND_API_KEY: z.string().optional(),
  BREVO_API_KEY: z.string().optional(),
  EMAIL_FROM_ADDRESS: z.string().min(1).default('onboarding@resend.dev'),
  EMAIL_FROM_NAME: z.string().min(1).default('UniCab'),
  CORS_ORIGIN: z.string().min(1).default('http://localhost:5173'),
});

export const env = envSchema.parse(process.env);
