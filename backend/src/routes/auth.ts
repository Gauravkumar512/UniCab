import { Router, type Response } from 'express';

import { env } from '../config/env';
import { requireAuth } from '../middleware/auth';
import { issueOtp, verifyOtp } from '../lib/otp';
import { comparePassword, DUMMY_PASSWORD_HASH, hashPassword } from '../lib/password';
import { prisma } from '../lib/prisma';
import { otpEmailQueue } from '../lib/queue';
import { slidingWindowLimit } from '../lib/rateLimit';
import {
  ACCESS_TOKEN_TTL_MS,
  issueRefreshToken,
  REFRESH_TOKEN_TTL_MS,
  revokeRefreshToken,
  rotateRefreshToken,
  signAccessToken,
} from '../lib/tokens';
import { loginSchema, registerSchema, resendSchema, verifySchema } from '../schemas/auth';

export const authRouter = Router();

const HOUR_MS = 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;
const REGISTER_IP_LIMIT = 10;
const LOGIN_EMAIL_LIMIT = 5;
const LOGIN_EMAIL_WINDOW_MS = 15 * MINUTE_MS;
const LOGIN_IP_LIMIT = 20;
const VERIFY_IP_LIMIT = 20;
const RESEND_IP_LIMIT = 20;
const RESEND_GENERIC_MESSAGE = { message: 'If that email has a pending registration, a new code was sent.' };

function isUniqueConstraintViolation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && err.code === 'P2002';
}

function setAuthCookies(res: Response, accessToken: string, refreshToken: string): void {
  res
    .cookie('access_token', accessToken, {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: ACCESS_TOKEN_TTL_MS,
    })
    .cookie('refresh_token', refreshToken, {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: REFRESH_TOKEN_TTL_MS,
      path: '/auth',
    });
}

function clearAuthCookies(res: Response): void {
  res.clearCookie('access_token').clearCookie('refresh_token', { path: '/auth' });
}

authRouter.post('/register', async (req, res) => {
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
    const updated = await prisma.user.updateMany({
      where: { collegeEmail: email, verified: false },
      data: { passwordHash, phone, firstName },
    });

    if (updated.count === 0) {
      res.status(409).json({ error: 'Email already registered.' });
      return;
    }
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
});

authRouter.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid input', issues: parsed.error.issues });
    return;
  }

  const { password } = parsed.data;
  const email = parsed.data.email.toLowerCase();

  const [emailAllowed, ipAllowed] = await Promise.all([
    slidingWindowLimit(`login-email:${email}`, LOGIN_EMAIL_LIMIT, LOGIN_EMAIL_WINDOW_MS),
    slidingWindowLimit(`login-ip:${req.ip}`, LOGIN_IP_LIMIT, HOUR_MS),
  ]);
  if (!emailAllowed || !ipAllowed) {
    res.status(429).json({ error: 'Too many login attempts. Try again later.' });
    return;
  }

  const user = await prisma.user.findUnique({ where: { collegeEmail: email } });

  // Always run bcrypt.compare, even when there's no user to check against —
  // otherwise a nonexistent email short-circuits and responds measurably
  // faster than a wrong-password one, leaking which emails are registered.
  const passwordValid = await comparePassword(password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);

  if (!user || !passwordValid) {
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

  res.status(200).json({ id: user.id, email: user.collegeEmail, firstName: user.firstName });
});

authRouter.post('/verify', async (req, res) => {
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
});

authRouter.post('/resend', async (req, res) => {
  const parsed = resendSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid input', issues: parsed.error.issues });
    return;
  }

  const email = parsed.data.email.toLowerCase();

  // Unauthenticated and keyed only by email, so it's an easy probing
  // target — every branch below returns the exact same response,
  // regardless of whether an OTP was actually issued, so nothing here can
  // be used to enumerate which emails have a pending registration.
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
});

authRouter.post('/refresh', async (req, res) => {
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
});

authRouter.post('/logout', async (req, res) => {
  const token = req.cookies?.refresh_token as string | undefined;
  if (token) {
    await revokeRefreshToken(token);
  }

  clearAuthCookies(res);
  res.status(200).json({ message: 'Logged out.' });
});

authRouter.get('/me', requireAuth, async (req, res) => {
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

  res.status(200).json({ id: user.id, email: user.collegeEmail, firstName: user.firstName });
});
