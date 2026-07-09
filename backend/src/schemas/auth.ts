import { z } from 'zod';

import { env } from '../config/env';

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[a-z]/, 'Password must contain a lowercase letter')
  .regex(/[A-Z]/, 'Password must contain an uppercase letter')
  .regex(/[0-9]/, 'Password must contain a number');

const phoneSchema = z.string().regex(/^\+?[0-9]{10,15}$/, 'Invalid phone number');

export const registerSchema = z.object({
  email: z
    .string()
    .email()
    .refine((email) => email.toLowerCase().endsWith(`@${env.COLLEGE_EMAIL_DOMAIN.toLowerCase()}`), {
      message: `Email must belong to the ${env.COLLEGE_EMAIL_DOMAIN} domain`,
    }),
  password: passwordSchema,
  phone: phoneSchema,
  firstName: z.string().min(1).max(100),
});

export type RegisterInput = z.infer<typeof registerSchema>;
