import { describe, expect, it } from 'vitest';

import { cleanupStaleUnverifiedUsers } from '../../src/jobs/userCleanup';
import { prisma } from '../../src/lib/prisma';

let userCounter = 0;

function nextEmail(): string {
  userCounter += 1;
  return `cleanup-user-${userCounter}@college.edu`;
}

describe('cleanupStaleUnverifiedUsers', () => {
  it('deletes unverified users older than 24 hours', async () => {
    const stale = await prisma.user.create({
      data: {
        collegeEmail: nextEmail(),
        passwordHash: 'hash',
        phone: '9876543210',
        firstName: 'Stale',
        verified: false,
        createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000),
      },
    });

    const count = await cleanupStaleUnverifiedUsers();
    expect(count).toBe(1);
    await expect(prisma.user.findUnique({ where: { id: stale.id } })).resolves.toBeNull();
  });

  it('keeps recently-registered unverified users and long-lived verified users', async () => {
    const recentUnverified = await prisma.user.create({
      data: {
        collegeEmail: nextEmail(),
        passwordHash: 'hash',
        phone: '9876543210',
        firstName: 'Recent',
        verified: false,
      },
    });
    const oldVerified = await prisma.user.create({
      data: {
        collegeEmail: nextEmail(),
        passwordHash: 'hash',
        phone: '9876543210',
        firstName: 'OldVerified',
        verified: true,
        createdAt: new Date(Date.now() - 48 * 60 * 60 * 1000),
      },
    });

    const count = await cleanupStaleUnverifiedUsers();
    expect(count).toBe(0);

    await expect(prisma.user.findUnique({ where: { id: recentUnverified.id } })).resolves.not.toBeNull();
    await expect(prisma.user.findUnique({ where: { id: oldVerified.id } })).resolves.not.toBeNull();
  });
});
