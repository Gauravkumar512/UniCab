import jwt from 'jsonwebtoken';
import { createHash, randomBytes } from 'node:crypto';
import { env } from '../config/env';
import { redis } from '../lib/redis';

const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
const REFRESH_TOKEN_TTL_SECONDS = 2 * 24 * 60 * 60;

export interface AccessTokenPayload {
  sub: string;
}

export function signAccessToken(userId: string): string {
  return jwt.sign({ sub: userId } satisfies AccessTokenPayload, env.JWT_SECRET, {
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload | null {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);
    if (typeof decoded === 'object' && decoded !== null && typeof decoded.sub === 'string') {
      return { sub: decoded.sub };
    }
    return null;
  } catch {
    return null;
  }
}

function refreshKey(token: string): string {
  return `refresh:${createHash('sha256').update(token).digest('hex')}`;
}

export async function issueRefreshToken(userId: string): Promise<string> {
  const token = randomBytes(32).toString('hex');
  await redis.set(refreshKey(token), JSON.stringify({ userId }), 'EX', REFRESH_TOKEN_TTL_SECONDS);
  return token;
}

export interface RotateRefreshTokenResult {
  userId: string;
  refreshToken: string;
}

// GETDEL atomically fetches and deletes the token record in one round-trip,
// so a refresh token can never be consumed twice — a second concurrent (or
// replayed) use of the same token simply finds nothing, which is itself the
// reuse/theft signal, with no separate check-then-delete race to worry about.
export async function rotateRefreshToken(token: string): Promise<RotateRefreshTokenResult | null> {
  const raw = await redis.getdel(refreshKey(token));
  if (!raw) {
    return null;
  }

  const { userId } = JSON.parse(raw) as { userId: string };
  const refreshToken = await issueRefreshToken(userId);
  return { userId, refreshToken };
}

export async function revokeRefreshToken(token: string): Promise<void> {
  await redis.del(refreshKey(token));
}

export const ACCESS_TOKEN_TTL_MS = ACCESS_TOKEN_TTL_SECONDS * 1000;
export const REFRESH_TOKEN_TTL_MS = REFRESH_TOKEN_TTL_SECONDS * 1000;
