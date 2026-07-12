import { Queue } from 'bullmq';

import { createBullConnection } from '../lib/bullConnection';

const connection = createBullConnection();

export const userCleanupQueue = new Queue('user-cleanup', {
  connection,
  defaultJobOptions: {
    removeOnComplete: { age: 3600, count: 100 },
    removeOnFail: { age: 86400, count: 100 },
  },
});

const CLEANUP_JOB = 'cleanup-unverified-users';

export async function scheduleUserCleanupJob(): Promise<void> {
  await userCleanupQueue.add(CLEANUP_JOB, {}, { repeat: { pattern: '0 0 * * *', tz: 'UTC' } });
}
