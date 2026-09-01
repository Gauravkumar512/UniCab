import { createHmac, randomInt, randomUUID } from 'node:crypto';

import { env } from '../config/env';
import { redis } from '../lib/redis';

const OTP_TTL_SECONDS = 300;
const OTP_COOLDOWN_SECONDS = 60;
const MAX_OTP_ATTEMPTS = 5;
const OTP_ISSUE_RATE_LIMIT = 5;
const OTP_ISSUE_RATE_WINDOW_MS = 60 * 60 * 1000;

export type OtpPurpose = 'register' | 'reset-password';

function otpKey(email: string, purpose: OtpPurpose): string {
  return `otp:${purpose}:${email}`;
}

function otpIssueRateKey(email: string, purpose: OtpPurpose): string {
  return `otp-issue:${purpose}:${email}`;
}

function hashOtp(otp: string): string {
  return createHmac('sha256', env.OTP_SECRET).update(otp).digest('hex');
}

function generateOtp(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, '0');
}

// Combines the shared otp-issue rate limit, the reissue cooldown check, and
// the actual SET into one atomic round-trip — otherwise two concurrent
// requests could both pass the cooldown check before either writes,
// silently invalidating one of their OTPs.
const ISSUE_SCRIPT = `
local otpKey = KEYS[1]
local rateKey = KEYS[2]
local now = tonumber(ARGV[1])
local rateWindow = tonumber(ARGV[2])
local rateLimit = tonumber(ARGV[3])
local rateMember = ARGV[4]
local otpTtl = tonumber(ARGV[5])
local cooldown = tonumber(ARGV[6])
local otpHash = ARGV[7]

redis.call('ZREMRANGEBYSCORE', rateKey, 0, now - rateWindow)
local count = redis.call('ZCARD', rateKey)
if count >= rateLimit then
  return 'rate_limited'
end
redis.call('ZADD', rateKey, now, rateMember)
redis.call('PEXPIRE', rateKey, rateWindow)

local ttl = redis.call('TTL', otpKey)
if ttl > 0 then
  local elapsed = otpTtl - ttl
  if elapsed < cooldown then
    return 'cooldown'
  end
end

redis.call('SET', otpKey, cjson.encode({ hash = otpHash, attempts = 0 }), 'EX', otpTtl)
return 'issued'
`;

// Fetch, compare, and mutate (delete on success/lockout, increment
// otherwise) in one atomic round-trip — otherwise two concurrent verify
// attempts could both read the same attempts count and lose an increment.
const VERIFY_SCRIPT = `
local otpKey = KEYS[1]
local submittedHash = ARGV[1]
local maxAttempts = tonumber(ARGV[2])

local raw = redis.call('GET', otpKey)
if not raw then
  return 'expired'
end

local record = cjson.decode(raw)
if record.hash == submittedHash then
  redis.call('DEL', otpKey)
  return 'success'
end

local attempts = record.attempts + 1
if attempts >= maxAttempts then
  redis.call('DEL', otpKey)
  return 'locked'
end

record.attempts = attempts
redis.call('SET', otpKey, cjson.encode(record), 'KEEPTTL')
return 'invalid'
`;

export type IssueOtpResult = { status: 'issued'; otp: string } | { status: 'cooldown' } | { status: 'rate_limited' };

export async function issueOtp(email: string, purpose: OtpPurpose = 'register'): Promise<IssueOtpResult> {
  const otp = generateOtp();
  const hash = hashOtp(otp);
  const now = Date.now();
  const rateMember = `${now}-${randomUUID()}`;

  const status = (await redis.eval(
    ISSUE_SCRIPT,
    2,
    otpKey(email, purpose),
    otpIssueRateKey(email, purpose),
    now,
    OTP_ISSUE_RATE_WINDOW_MS,
    OTP_ISSUE_RATE_LIMIT,
    rateMember,
    OTP_TTL_SECONDS,
    OTP_COOLDOWN_SECONDS,
    hash
  )) as 'issued' | 'cooldown' | 'rate_limited';

  if (status === 'issued') {
    return { status: 'issued', otp };
  }
  return { status };
}

export type OtpVerifyResult = 'success' | 'invalid' | 'expired' | 'locked';

export async function verifyOtp(
  email: string,
  submittedOtp: string,
  purpose: OtpPurpose = 'register'
): Promise<OtpVerifyResult> {
  const submittedHash = hashOtp(submittedOtp);

  return (await redis.eval(
    VERIFY_SCRIPT,
    1,
    otpKey(email, purpose),
    submittedHash,
    MAX_OTP_ATTEMPTS
  )) as OtpVerifyResult;
}
