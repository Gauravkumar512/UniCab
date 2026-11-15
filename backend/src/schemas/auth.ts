import { z } from 'zod';

import { env } from '../config/env';

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[a-z]/, 'Password must contain a lowercase letter')
  .regex(/[A-Z]/, 'Password must contain an uppercase letter')
  .regex(/[0-9]/, 'Password must contain a number');

const phoneSchema = z.string().regex(/^\+?[0-9]{10,15}$/, 'Invalid phone number');

const CONSUMER_EMAIL_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.in',
  'Yahoo.co.in',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'icloud.com',
  'proton.me',
  'protonmail.com',
  'rediffmail.com',
  'aol.com',
  'zoho.com',
  'yandex.com',
  'mail.com',
]);

const ACADEMIC_TLD_SUFFIXES = new Set(['edu', 'ac.in', 'edu.in', 'ac.uk', 'edu.au']);

export function extractCollegeDomain(email: string): string {
  const parts = email.trim().toLowerCase().split('@');
  return parts.length === 2 ? (parts[1] ?? '') : '';
}

export function isValidCollegeEmail(email: string): boolean {
  const domain = extractCollegeDomain(email);
  if (!domain || !domain.includes('.') || CONSUMER_EMAIL_DOMAINS.has(domain)) {
    return false;
  }

  const configuredRules = env.COLLEGE_EMAIL_DOMAIN.split(',')
    .map((rule) => rule.trim().toLowerCase().replace(/^[@.]+/, ''))
    .filter(Boolean);

  if (configuredRules.length === 0) {
    return false;
  }

  return configuredRules.some((rule) => {
    if (rule === '*') return true;
    if (ACADEMIC_TLD_SUFFIXES.has(rule)) {
      return domain.endsWith(`.${rule}`) && domain.length > rule.length + 1;
    }
    return domain === rule || domain.endsWith(`.${rule}`);
  });
}

export const registerSchema = z.object({
  email: z.email().refine((email) => isValidCollegeEmail(email), {
    message: 'Please use a valid college or university email address (e.g. .edu, .ac.in, .edu.in)',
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

export const updateProfileSchema = z
  .object({
    firstName: z.string().trim().min(1, 'First name cannot be empty').max(100).optional(),
    phone: phoneSchema.optional(),
  })
  .refine((data) => data.firstName !== undefined || data.phone !== undefined, {
    message: 'Provide at least one field (firstName or phone) to update',
  });

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: passwordSchema,
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: 'New password must be different from your current password',
    path: ['newPassword'],
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
