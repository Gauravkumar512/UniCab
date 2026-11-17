import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sendMock = vi.fn();
const fetchMock = vi.fn();

vi.mock('resend', () => ({
  Resend: vi.fn().mockImplementation(() => ({ emails: { send: sendMock } })),
}));

const baseEnv = {
  NODE_ENV: 'test',
  PORT: 4000,
  DATABASE_URL: 'postgresql://unused',
  REDIS_URL: 'redis://unused',
  JWT_SECRET: 'x'.repeat(32),
  OTP_SECRET: 'x'.repeat(32),
  COLLEGE_EMAIL_DOMAIN: 'edu,edu.in,ac.in',
  EMAIL_FROM_ADDRESS: 'support.unicab.app@gmail.com',
  EMAIL_FROM_NAME: 'UniCab Support',
  CORS_ORIGIN: 'http://localhost:5173',
};

const job = { email: 'student@college.edu', firstName: 'Test', otp: '123456' };

async function loadSendOtpEmail(envOverrides: Record<string, unknown>) {
  vi.resetModules();
  vi.doMock('../../src/config/env', () => ({ env: { ...baseEnv, ...envOverrides } }));
  const mod = await import('../../src/jobs/email');
  return mod.sendOtpEmail;
}

describe('sendOtpEmail', () => {
  beforeEach(() => {
    sendMock.mockReset();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends via Resend when it succeeds', async () => {
    sendMock.mockResolvedValue({ data: { id: '1' }, error: null });
    const sendOtpEmail = await loadSendOtpEmail({ RESEND_API_KEY: 're_test' });

    await expect(sendOtpEmail(job)).resolves.toBeUndefined();
    expect(sendMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('falls back to Brevo when Resend fails', async () => {
    sendMock.mockResolvedValue({ data: null, error: { name: 'quota_exceeded', message: 'over quota' } });
    fetchMock.mockResolvedValue({ ok: true, text: async () => '' });
    const sendOtpEmail = await loadSendOtpEmail({ RESEND_API_KEY: 're_test', BREVO_API_KEY: 'brevo_test' });

    await expect(sendOtpEmail(job)).resolves.toBeUndefined();
    expect(sendMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('throws when every configured provider fails', async () => {
    sendMock.mockResolvedValue({ data: null, error: { name: 'quota_exceeded', message: 'over quota' } });
    fetchMock.mockResolvedValue({ ok: false, status: 500, text: async () => 'brevo down' });
    const sendOtpEmail = await loadSendOtpEmail({ RESEND_API_KEY: 're_test', BREVO_API_KEY: 'brevo_test' });

    await expect(sendOtpEmail(job)).rejects.toThrow(/All email providers failed/);
  });

  it('throws when no provider is configured', async () => {
    const sendOtpEmail = await loadSendOtpEmail({});

    await expect(sendOtpEmail(job)).rejects.toThrow(/No email provider configured/);
    expect(sendMock).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
