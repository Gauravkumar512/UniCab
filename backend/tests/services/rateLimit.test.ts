import { describe, expect, it } from 'vitest';

import { slidingWindowLimit } from '../../src/services/rateLimit';

describe('slidingWindowLimit', () => {
  it('allows requests under the limit and blocks once exceeded', async () => {
    const key = `test-rate-${Math.random()}`;
    expect(await slidingWindowLimit(key, 3, 60_000)).toBe(true);
    expect(await slidingWindowLimit(key, 3, 60_000)).toBe(true);
    expect(await slidingWindowLimit(key, 3, 60_000)).toBe(true);
    expect(await slidingWindowLimit(key, 3, 60_000)).toBe(false);
  });

  it('tracks separate keys independently', async () => {
    const keyA = `test-rate-a-${Math.random()}`;
    const keyB = `test-rate-b-${Math.random()}`;
    expect(await slidingWindowLimit(keyA, 1, 60_000)).toBe(true);
    expect(await slidingWindowLimit(keyB, 1, 60_000)).toBe(true);
  });
});
