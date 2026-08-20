import { describe, expect, it } from 'vitest';

import { isUniqueConstraintViolation } from '../../src/lib/prismaErrors';

describe('isUniqueConstraintViolation', () => {
  it('returns true for a P2002 error', () => {
    expect(isUniqueConstraintViolation({ code: 'P2002' })).toBe(true);
  });

  it('returns false for other Prisma error codes', () => {
    expect(isUniqueConstraintViolation({ code: 'P2025' })).toBe(false);
  });

  it('returns false for non-object or missing values', () => {
    expect(isUniqueConstraintViolation(null)).toBe(false);
    expect(isUniqueConstraintViolation(undefined)).toBe(false);
    expect(isUniqueConstraintViolation('P2002')).toBe(false);
    expect(isUniqueConstraintViolation(new Error('boom'))).toBe(false);
  });
});
