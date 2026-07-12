import { Queue } from 'bullmq';

import { createBullConnection } from '../lib/bullConnection';

const connection = createBullConnection();

export const tripExpiryQueue = new Queue('trip-expiry', {
  connection,
  defaultJobOptions: {
    removeOnComplete: { age: 3600, count: 100 },
    removeOnFail: { age: 86400, count: 100 },
  },
});

const EXPIRE_TRIPS_JOB = 'expire-trips';

export async function scheduleTripExpiryJob(): Promise<void> {
  await tripExpiryQueue.add(EXPIRE_TRIPS_JOB, {}, { repeat: { pattern: '0 0 * * *', tz: 'UTC' } });
}
