import type { Request, Response } from 'express';

import { env } from '../config/env';
import { otpEmailQueue } from '../jobs/queue';
import { prisma } from '../lib/prisma';
import { isUniqueConstraintViolation } from '../lib/prismaErrors';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resendSchema,
  resetPasswordSchema,
  updateProfileSchema,
  verifySchema,
} from '../schemas/auth';
import { issueOtp, verifyOtp } from '../services/otp';
import { comparePassword, DUMMY_PASSWORD_HASH, hashPassword } from '../services/password';
import { slidingWindowLimit } from '../services/rateLimit';
import {
  ACCESS_TOKEN_TTL_MS,
  issueRefreshToken,
  REFRESH_TOKEN_TTL_MS,
  revokeAllRefreshTokensForUser,
  revokeRefreshToken,
  rotateRefreshToken,
  signAccessToken,
} from '../services/tokens';

const HOUR_MS = 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;
const REGISTER_IP_LIMIT = 10;
const LOGIN_EMAIL_LIMIT = 5;
const LOGIN_EMAIL_WINDOW_MS = 15 * MINUTE_MS;
const LOGIN_IP_LIMIT = 20;
const VERIFY_IP_LIMIT = 20;
const RESEND_IP_LIMIT = 20;
const RESEND_GENERIC_MESSAGE = { message: 'If that email has a pending registration, a new code was sent.' };
const FORGOT_PASSWORD_IP_LIMIT = 20;
const RESET_PASSWORD_IP_LIMIT = 20;
const FORGOT_PASSWORD_GENERIC_MESSAGE = { message: 'If that email is registered, a reset code was sent.' };

function setAuthCookies(res: Response, accessToken: string, refreshToken: string): void {
  res
    .cookie('access_token', accessToken, {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
      maxAge: ACCESS_TOKEN_TTL_MS,
    })
    .cookie('refresh_token', refreshToken, {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
      maxAge: REFRESH_TOKEN_TTL_MS,
      path: '/auth',
    });
}

function clearAuthCookies(res: Response): void {
  res.clearCookie('access_token').clearCookie('refresh_token', { path: '/auth' });
}

export async function register(req: Request, res: Response): Promise<void> {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid input', issues: parsed.error.issues });
    return;
  }

  const { password, phone, firstName } = parsed.data;
  const email = parsed.data.email.toLowerCase();

  const ipAllowed = await slidingWindowLimit(`register-ip:${req.ip}`, REGISTER_IP_LIMIT, HOUR_MS);
  if (!ipAllowed) {
    res.status(429).json({ error: 'Too many registration attempts. Try again later.' });
    return;
  }

  const passwordHash = await hashPassword(password);

  try {
    await prisma.user.create({
      data: { collegeEmail: email, passwordHash, phone, firstName, verified: false },
    });
  } catch (err) {
    if (!isUniqueConstraintViolation(err)) {
      throw err;
    }

    // An account already exists for this email. If it's unverified, do NOT overwrite its credentials
    const existing = await prisma.user.findUnique({ where: { collegeEmail: email } });
    if (!existing || existing.verified) {
      res.status(409).json({ error: 'Email already registered.' });
      return;
    }

    const issueResult = await issueOtp(email);

    if (issueResult.status === 'rate_limited') {
      res.status(429).json({ error: 'Too many verification codes requested. Try again later.' });
      return;
    }

    if (issueResult.status === 'issued') {
      await otpEmailQueue.add('send-otp', { email, firstName: existing.firstName, otp: issueResult.otp });
    }

    res.status(200).json({ message: 'OTP already sent. Check your inbox.' });
    return;
  }

  const issueResult = await issueOtp(email);

  if (issueResult.status === 'rate_limited') {
    res.status(429).json({ error: 'Too many verification codes requested. Try again later.' });
    return;
  }

  if (issueResult.status === 'cooldown') {
    res.status(200).json({ message: 'OTP already sent. Check your inbox.' });
    return;
  }

  await otpEmailQueue.add('send-otp', { email, firstName, otp: issueResult.otp });

  res.status(200).json({ message: 'OTP sent. Check your inbox.' });
}

export async function login(req: Request, res: Response): Promise<void> {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid input', issues: parsed.error.issues });
    return;
  }

  const { password } = parsed.data;
  const email = parsed.data.email.toLowerCase();

  const ipAllowed = await slidingWindowLimit(`login-ip:${req.ip}`, LOGIN_IP_LIMIT, HOUR_MS);
  if (!ipAllowed) {
    res.status(429).json({ error: 'Too many login attempts. Try again later.' });
    return;
  }

  const user = await prisma.user.findUnique({ where: { collegeEmail: email } });

  const passwordValid = await comparePassword(password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);

  if (!user || !passwordValid) {
    const failAllowed = await slidingWindowLimit(
      `login-fail:${req.ip}:${email}`,
      LOGIN_EMAIL_LIMIT,
      LOGIN_EMAIL_WINDOW_MS
    );
    if (!failAllowed) {
      res.status(429).json({ error: 'Too many login attempts. Try again later.' });
      return;
    }

    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  if (!user.verified) {
    res.status(403).json({ error: 'Please verify your email before logging in.' });
    return;
  }

  const accessToken = signAccessToken(user.id);
  const refreshToken = await issueRefreshToken(user.id);
  setAuthCookies(res, accessToken, refreshToken);

  res.status(200).json({ id: user.id, email: user.collegeEmail, firstName: user.firstName, phone: user.phone });
}

export async function verify(req: Request, res: Response): Promise<void> {
  const parsed = verifySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid input', issues: parsed.error.issues });
    return;
  }

  const { otp } = parsed.data;
  const email = parsed.data.email.toLowerCase();

  const ipAllowed = await slidingWindowLimit(`verify-ip:${req.ip}`, VERIFY_IP_LIMIT, HOUR_MS);
  if (!ipAllowed) {
    res.status(429).json({ error: 'Too many verification attempts. Try again later.' });
    return;
  }

  const result = await verifyOtp(email, otp);

  switch (result) {
    case 'success':
      await prisma.user.updateMany({ where: { collegeEmail: email }, data: { verified: true } });
      res.status(200).json({ message: 'Email verified. You can now log in.' });
      return;
    case 'invalid':
      res.status(400).json({ error: 'Incorrect OTP. Please try again.' });
      return;
    case 'locked':
      res.status(429).json({ error: 'Too many incorrect attempts. Please request a new OTP.' });
      return;
    case 'expired':
      res.status(400).json({ error: 'OTP expired or not requested. Please request a new one.' });
      return;
  }
}

export async function resend(req: Request, res: Response): Promise<void> {
  const parsed = resendSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid input', issues: parsed.error.issues });
    return;
  }

  const email = parsed.data.email.toLowerCase();

  const ipAllowed = await slidingWindowLimit(`resend-ip:${req.ip}`, RESEND_IP_LIMIT, HOUR_MS);
  if (!ipAllowed) {
    res.status(200).json(RESEND_GENERIC_MESSAGE);
    return;
  }

  const user = await prisma.user.findUnique({ where: { collegeEmail: email } });
  if (!user || user.verified) {
    res.status(200).json(RESEND_GENERIC_MESSAGE);
    return;
  }

  const issueResult = await issueOtp(email);
  if (issueResult.status === 'issued') {
    await otpEmailQueue.add('send-otp', { email, firstName: user.firstName, otp: issueResult.otp });
  }

  res.status(200).json(RESEND_GENERIC_MESSAGE);
}

export async function forgotPassword(req: Request, res: Response): Promise<void> {
  const parsed = forgotPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid input', issues: parsed.error.issues });
    return;
  }

  const email = parsed.data.email.toLowerCase();

  const ipAllowed = await slidingWindowLimit(`forgot-password-ip:${req.ip}`, FORGOT_PASSWORD_IP_LIMIT, HOUR_MS);
  if (!ipAllowed) {
    res.status(200).json(FORGOT_PASSWORD_GENERIC_MESSAGE);
    return;
  }

  const user = await prisma.user.findUnique({ where: { collegeEmail: email } });
  if (!user || !user.verified) {
    res.status(200).json(FORGOT_PASSWORD_GENERIC_MESSAGE);
    return;
  }

  const issueResult = await issueOtp(email, 'reset-password');
  if (issueResult.status === 'issued') {
    await otpEmailQueue.add('send-otp', {
      email,
      firstName: user.firstName,
      otp: issueResult.otp,
      purpose: 'reset-password',
    });
  }

  res.status(200).json(FORGOT_PASSWORD_GENERIC_MESSAGE);
}

export async function resetPassword(req: Request, res: Response): Promise<void> {
  const parsed = resetPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid input', issues: parsed.error.issues });
    return;
  }

  const { otp, password } = parsed.data;
  const email = parsed.data.email.toLowerCase();

  const ipAllowed = await slidingWindowLimit(`reset-password-ip:${req.ip}`, RESET_PASSWORD_IP_LIMIT, HOUR_MS);
  if (!ipAllowed) {
    res.status(429).json({ error: 'Too many attempts. Try again later.' });
    return;
  }

  const result = await verifyOtp(email, otp, 'reset-password');

  switch (result) {
    case 'success': {
      const passwordHash = await hashPassword(password);
      const user = await prisma.user.update({ where: { collegeEmail: email }, data: { passwordHash } });
      await revokeAllRefreshTokensForUser(user.id);
      res.status(200).json({ message: 'Password reset. You can now log in.' });
      return;
    }
    case 'invalid':
      res.status(400).json({ error: 'Incorrect OTP. Please try again.' });
      return;
    case 'locked':
      res.status(429).json({ error: 'Too many incorrect attempts. Please request a new OTP.' });
      return;
    case 'expired':
      res.status(400).json({ error: 'OTP expired or not requested. Please request a new one.' });
      return;
  }
}

export async function refresh(req: Request, res: Response): Promise<void> {
  const token = req.cookies?.refresh_token as string | undefined;
  if (!token) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }

  const rotated = await rotateRefreshToken(token);
  if (!rotated) {
    clearAuthCookies(res);
    res.status(401).json({ error: 'Session expired. Please log in again.' });
    return;
  }

  const accessToken = signAccessToken(rotated.userId);
  setAuthCookies(res, accessToken, rotated.refreshToken);

  res.status(200).json({ message: 'Token refreshed.' });
}

export async function logout(req: Request, res: Response): Promise<void> {
  const token = req.cookies?.refresh_token as string | undefined;
  if (token) {
    await revokeRefreshToken(token);
  }

  clearAuthCookies(res);
  res.status(200).json({ message: 'Logged out.' });
}

export async function me(req: Request, res: Response): Promise<void> {
  const userId = req.userId;
  if (!userId) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }

  res.status(200).json({ id: user.id, email: user.collegeEmail, firstName: user.firstName, phone: user.phone });
}

const CHANGE_PASSWORD_USER_LIMIT = 10;

export async function updateProfile(req: Request, res: Response): Promise<void> {
  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid input', issues: parsed.error.issues });
    return;
  }

  const userId = req.userId;
  if (!userId) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }

  const { firstName, phone } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { id: userId } });
  if (!existing) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(firstName !== undefined ? { firstName } : {}),
      ...(phone !== undefined ? { phone } : {}),
    },
  });

  res.status(200).json({
    id: updated.id,
    email: updated.collegeEmail,
    firstName: updated.firstName,
    phone: updated.phone,
  });
}

export async function changePassword(req: Request, res: Response): Promise<void> {
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid input', issues: parsed.error.issues });
    return;
  }

  const userId = req.userId;
  if (!userId) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }

  const allowed = await slidingWindowLimit(`change-password:${userId}`, CHANGE_PASSWORD_USER_LIMIT, HOUR_MS);
  if (!allowed) {
    res.status(429).json({ error: 'Too many password change attempts. Try again later.' });
    return;
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }

  const isCurrentValid = await comparePassword(parsed.data.currentPassword, user.passwordHash);
  if (!isCurrentValid) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }

  const passwordHash = await hashPassword(parsed.data.newPassword);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash },
  });

  await revokeAllRefreshTokensForUser(userId);
  const accessToken = signAccessToken(userId);
  const refreshToken = await issueRefreshToken(userId);
  setAuthCookies(res, accessToken, refreshToken);

  res.status(200).json({ message: 'Password updated successfully.' });
}
