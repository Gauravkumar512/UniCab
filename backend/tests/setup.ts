import { afterAll, afterEach, beforeAll, vi } from 'vitest';

import { prisma } from '../src/lib/prisma';
import { redis } from '../src/lib/redis';

vi.mock('../src/jobs/queue', () => ({
  otpEmailQueue: { add: vi.fn().mockResolvedValue(undefined) },
}));

beforeAll(async () => {
  await redis.flushdb();
});

afterEach(async () => {
  await prisma.$transaction([prisma.connection.deleteMany(), prisma.trip.deleteMany(), prisma.user.deleteMany()]);
  await redis.flushdb();
});

afterAll(async () => {
  await prisma.$disconnect();
  await redis.quit();
});
