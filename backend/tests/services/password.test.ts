import { describe, expect, it } from 'vitest';

import { comparePassword, DUMMY_PASSWORD_HASH, hashPassword } from '../../src/services/password';

describe('password service', () => {
  it('hashes and verifies a matching password', async () => {
    const hash = await hashPassword('Sup3rSecret!');
    expect(await comparePassword('Sup3rSecret!', hash)).toBe(true);
  });

  it('rejects a wrong password', async () => {
    const hash = await hashPassword('Sup3rSecret!');
    expect(await comparePassword('WrongPassword1', hash)).toBe(false);
  });

  it('never matches the dummy hash used for login timing-safety', async () => {
    expect(await comparePassword('anything', DUMMY_PASSWORD_HASH)).toBe(false);
  });
});
