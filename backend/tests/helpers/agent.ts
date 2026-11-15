import request from 'supertest';
import type { Mock } from 'vitest';

import { app } from '../../src/app';
import { otpEmailQueue } from '../../src/jobs/queue';

let userCounter = 0;

export interface TestUser {
  email: string;
  password: string;
  phone: string;
  firstName: string;
}

export function makeUser(overrides: Partial<TestUser> = {}): TestUser {
  userCounter += 1;
  return {
    email: `student${userCounter}@college.edu`,
    password: 'Password123',
    phone: '9876543210',
    firstName: 'Test',
    ...overrides,
  };
}

function latestOtpFor(email: string): string {
  const addMock = otpEmailQueue.add as unknown as Mock;
  const call = [...addMock.mock.calls].reverse().find(([, payload]) => (payload as { email: string }).email === email);
  if (!call) {
    throw new Error(`No OTP email was queued for ${email}`);
  }
  return (call[1] as { otp: string }).otp;
}

export async function registerAndVerify(user: TestUser): Promise<void> {
  await request(app).post('/auth/register').send(user).expect(200);
  const otp = latestOtpFor(user.email);
  await request(app).post('/auth/verify').send({ email: user.email, otp }).expect(200);
}

export interface RegisteredAgent {
  agent: ReturnType<typeof request.agent>;
  user: TestUser;
}

export async function registeredAgent(overrides: Partial<TestUser> = {}): Promise<RegisteredAgent> {
  const user = makeUser(overrides);
  await registerAndVerify(user);
  const agent = request.agent(app);
  await agent.post('/auth/login').send({ email: user.email, password: user.password }).expect(200);
  return { agent, user };
}
