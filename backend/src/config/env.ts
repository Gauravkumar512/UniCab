import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  JWT_SECRET: z.string().min(1),
  OTP_SECRET: z.string().min(1),
  COLLEGE_EMAIL_DOMAIN: z.string().min(1),
  RESEND_API_KEY: z.string().optional(),
  BREVO_API_KEY: z.string().optional(),
});

export const env = envSchema.parse(process.env);
