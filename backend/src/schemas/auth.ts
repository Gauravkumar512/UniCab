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
  email: z.email().refine((email) => email.toLowerCase().endsWith(`@${env.COLLEGE_EMAIL_DOMAIN.toLowerCase()}`), {
    message: `Email must belong to the ${env.COLLEGE_EMAIL_DOMAIN} domain`,
  }),
  password: passwordSchema,
  phone: phoneSchema,
  firstName: z.string().min(1).max(100),
});

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const verifySchema = z.object({
  email: z.email(),
  otp: z.string().regex(/^[0-9]{6}$/, 'OTP must be 6 digits'),
});

export type VerifyInput = z.infer<typeof verifySchema>;

export const resendSchema = z.object({
  email: z.email(),
});

export type ResendInput = z.infer<typeof resendSchema>;

export const forgotPasswordSchema = z.object({
  email: z.email(),
});

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({
  email: z.email(),
  otp: z.string().regex(/^[0-9]{6}$/, 'OTP must be 6 digits'),
  password: passwordSchema,
});

export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
