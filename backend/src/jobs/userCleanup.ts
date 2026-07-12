import { prisma } from '../lib/prisma';

const STALE_UNVERIFIED_MS = 24 * 60 * 60 * 1000;

export async function cleanupStaleUnverifiedUsers(): Promise<number> {
  const cutoff = new Date(Date.now() - STALE_UNVERIFIED_MS);
  const result = await prisma.user.deleteMany({
    where: { verified: false, createdAt: { lt: cutoff } },
  });
  return result.count;
}
