import { describe, expect, it } from 'vitest';

import { issueOtp, verifyOtp } from '../../src/services/otp';

describe('otp service', () => {
  it('issues an otp and verifies it successfully', async () => {
    const email = `otp-${Math.random()}@college.edu`;
    const issued = await issueOtp(email);
    expect(issued.status).toBe('issued');
    if (issued.status !== 'issued') return;
    expect(await verifyOtp(email, issued.otp)).toBe('success');
  });

  it('reports expired when no otp was ever issued', async () => {
    const email = `otp-${Math.random()}@college.edu`;
    expect(await verifyOtp(email, '123456')).toBe('expired');
  });

  it('enforces a cooldown before a new otp can be issued', async () => {
    const email = `otp-${Math.random()}@college.edu`;
    await issueOtp(email);
    const second = await issueOtp(email);
    expect(second.status).toBe('cooldown');
  });

  it('locks out after too many incorrect verify attempts', async () => {
    const email = `otp-${Math.random()}@college.edu`;
    await issueOtp(email);
    for (let i = 0; i < 4; i += 1) {
      expect(await verifyOtp(email, '000000')).toBe('invalid');
    }
    expect(await verifyOtp(email, '000000')).toBe('locked');
  });
});
