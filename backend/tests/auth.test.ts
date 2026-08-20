import request from 'supertest';
import { describe, expect, it } from 'vitest';
import type { Mock } from 'vitest';

import { app } from '../src/app';
import { otpEmailQueue } from '../src/jobs/queue';
import { prisma } from '../src/lib/prisma';
import { redis } from '../src/lib/redis';
import { makeUser, registerAndVerify, registeredAgent } from './helpers/agent';

describe('auth flow', () => {
  it('registers a new user and queues an OTP email', async () => {
    const user = makeUser();
    const res = await request(app).post('/auth/register').send(user);
    expect(res.status).toBe(200);
    expect(otpEmailQueue.add).toHaveBeenCalledWith('send-otp', expect.objectContaining({ email: user.email }));
  });

  it('rejects registration with a non-college email', async () => {
    const user = makeUser({ email: 'someone@gmail.com' });
    const res = await request(app).post('/auth/register').send(user);
    expect(res.status).toBe(400);
  });

  it('rejects registration with a weak password', async () => {
    const user = makeUser({ password: 'weak' });
    const res = await request(app).post('/auth/register').send(user);
    expect(res.status).toBe(400);
  });

  it('rejects duplicate registration for an already-verified user', async () => {
    const user = makeUser();
    await registerAndVerify(user);
    const res = await request(app).post('/auth/register').send(user);
    expect(res.status).toBe(409);
  });

  it('re-sends an OTP for a duplicate registration of an unverified user', async () => {
    const user = makeUser();
    await request(app).post('/auth/register').send(user).expect(200);
    const res = await request(app).post('/auth/register').send(user);
    expect(res.status).toBe(200);
    expect(res.body.message).toMatch(/already sent/i);
  });

  it('verifies the OTP and flips the user to verified', async () => {
    const user = makeUser();
    await registerAndVerify(user);
    const dbUser = await prisma.user.findUniqueOrThrow({ where: { collegeEmail: user.email } });
    expect(dbUser.verified).toBe(true);
  });

  it('rejects an incorrect OTP', async () => {
    const user = makeUser();
    await request(app).post('/auth/register').send(user).expect(200);
    const res = await request(app).post('/auth/verify').send({ email: user.email, otp: '000000' });
    expect(res.status).toBe(400);
  });

  it('locks out after too many incorrect OTP attempts', async () => {
    const user = makeUser();
    await request(app).post('/auth/register').send(user).expect(200);
    for (let i = 0; i < 4; i += 1) {
      await request(app).post('/auth/verify').send({ email: user.email, otp: '000000' }).expect(400);
    }
    const res = await request(app).post('/auth/verify').send({ email: user.email, otp: '000000' });
    expect(res.status).toBe(429);
  });

  it('rejects login for an unverified user', async () => {
    const user = makeUser();
    await request(app).post('/auth/register').send(user).expect(200);
    const res = await request(app).post('/auth/login').send({ email: user.email, password: user.password });
    expect(res.status).toBe(403);
  });

  it('rejects login with the wrong password', async () => {
    const user = makeUser();
    await registerAndVerify(user);
    const res = await request(app).post('/auth/login').send({ email: user.email, password: 'WrongPass1' });
    expect(res.status).toBe(401);
  });

  it('logs in a verified user and sets auth cookies', async () => {
    const user = makeUser();
    await registerAndVerify(user);
    const res = await request(app).post('/auth/login').send({ email: user.email, password: user.password });
    expect(res.status).toBe(200);
    const cookies = res.headers['set-cookie'] as unknown as string[];
    expect(cookies.some((c) => c.startsWith('access_token='))).toBe(true);
    expect(cookies.some((c) => c.startsWith('refresh_token='))).toBe(true);
  });

  it('returns the current user from /auth/me when authenticated', async () => {
    const { agent, user } = await registeredAgent();
    const res = await agent.get('/auth/me');
    expect(res.status).toBe(200);
    expect(res.body.email).toBe(user.email);
  });

  it('rejects /auth/me without a session', async () => {
    const res = await request(app).get('/auth/me');
    expect(res.status).toBe(401);
  });

  it('rotates the refresh token on /auth/refresh', async () => {
    const { agent } = await registeredAgent();
    const res = await agent.post('/auth/refresh');
    expect(res.status).toBe(200);
  });

  it('rejects /auth/refresh without a refresh cookie', async () => {
    const res = await request(app).post('/auth/refresh');
    expect(res.status).toBe(401);
  });

  it('clears the session on logout', async () => {
    const { agent } = await registeredAgent();
    await agent.post('/auth/logout').expect(200);
    const res = await agent.get('/auth/me');
    expect(res.status).toBe(401);
  });

  it('issues a fresh OTP on resend once the previous cooldown is cleared', async () => {
    const user = makeUser();
    await request(app).post('/auth/register').send(user).expect(200);
    await redis.del(`otp:${user.email}`);
    (otpEmailQueue.add as unknown as Mock).mockClear();
    const res = await request(app).post('/auth/resend').send({ email: user.email });
    expect(res.status).toBe(200);
    expect(otpEmailQueue.add).toHaveBeenCalledTimes(1);
  });

  it('returns the generic resend message for an already-verified account', async () => {
    const user = makeUser();
    await registerAndVerify(user);
    const res = await request(app).post('/auth/resend').send({ email: user.email });
    expect(res.status).toBe(200);
    expect(res.body.message).toMatch(/pending registration/i);
  });

  it('returns the generic resend message for an unknown email', async () => {
    const res = await request(app).post('/auth/resend').send({ email: 'nobody@kiet.edu' });
    expect(res.status).toBe(200);
    expect(res.body.message).toMatch(/pending registration/i);
  });

  it('rate-limits repeated login failures for the same email', async () => {
    const user = makeUser();
    await registerAndVerify(user);
    for (let i = 0; i < 5; i += 1) {
      await request(app).post('/auth/login').send({ email: user.email, password: 'WrongPass1' }).expect(401);
    }
    const res = await request(app).post('/auth/login').send({ email: user.email, password: 'WrongPass1' });
    expect(res.status).toBe(429);
  });

  it('rejects a tampered access token', async () => {
    const res = await request(app).get('/auth/me').set('Cookie', 'access_token=not-a-real-jwt');
    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/invalid or expired/i);
  });

  it('rejects /auth/me once the underlying user has been deleted', async () => {
    const { agent, user } = await registeredAgent();
    await prisma.user.delete({ where: { collegeEmail: user.email } });
    const res = await agent.get('/auth/me');
    expect(res.status).toBe(401);
  });
});
