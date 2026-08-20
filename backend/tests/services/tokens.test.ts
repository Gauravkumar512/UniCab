import { describe, expect, it } from 'vitest';

import {
  issueRefreshToken,
  revokeRefreshToken,
  rotateRefreshToken,
  signAccessToken,
  verifyAccessToken,
} from '../../src/services/tokens';

describe('tokens service', () => {
  it('signs and verifies an access token', () => {
    const token = signAccessToken('user-123');
    expect(verifyAccessToken(token)?.sub).toBe('user-123');
  });

  it('rejects a garbage access token', () => {
    expect(verifyAccessToken('not-a-real-token')).toBeNull();
  });

  it('rotates a refresh token exactly once', async () => {
    const token = await issueRefreshToken('user-123');
    const rotated = await rotateRefreshToken(token);
    expect(rotated?.userId).toBe('user-123');

    const reused = await rotateRefreshToken(token);
    expect(reused).toBeNull();
  });

  it('revokes a refresh token so it can no longer be rotated', async () => {
    const token = await issueRefreshToken('user-123');
    await revokeRefreshToken(token);
    expect(await rotateRefreshToken(token)).toBeNull();
  });
});
