import { Router } from 'express';

import { issueOtp } from '../lib/otp';
import { hashPassword } from '../lib/password';
import { prisma } from '../lib/prisma';
import { otpEmailQueue } from '../lib/queue';
import { slidingWindowLimit } from '../lib/rateLimit';
import { registerSchema } from '../schemas/auth';

export const authRouter = Router();

const HOUR_MS = 60 * 60 * 1000;
const REGISTER_IP_LIMIT = 10;

function isUniqueConstraintViolation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && err.code === 'P2002';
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
