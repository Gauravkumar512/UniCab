import { describe, expect, it } from 'vitest';

import {
  issueRefreshToken,
  revokeAllRefreshTokensForUser,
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

  it('revokes every refresh token issued to a user', async () => {
    const userId = `user-${Math.random()}`;
    const tokenA = await issueRefreshToken(userId);
    const tokenB = await issueRefreshToken(userId);
    const otherUserToken = await issueRefreshToken('some-other-user');

    await revokeAllRefreshTokensForUser(userId);

    expect(await rotateRefreshToken(tokenA)).toBeNull();
    expect(await rotateRefreshToken(tokenB)).toBeNull();
    expect((await rotateRefreshToken(otherUserToken))?.userId).toBe('some-other-user');
  });
});
