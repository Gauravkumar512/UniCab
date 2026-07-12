import { Worker } from 'bullmq';
import { sendOtpEmail } from './jobs/email';
import { scheduleTripExpiryJob } from './jobs/expiryQueue';
import type { OtpEmailJob } from './jobs/queue';
import { expireStaleTrips } from './jobs/tripExpiry';
import { cleanupStaleUnverifiedUsers } from './jobs/userCleanup';
import { scheduleUserCleanupJob } from './jobs/userCleanupQueue';
import { createBullConnection } from './lib/bullConnection';

const connection = createBullConnection();

const otpEmailWorker = new Worker<OtpEmailJob>(
  'otp-email',
  async (job) => {
    await sendOtpEmail(job.data);
  },
  { connection }
);

otpEmailWorker.on('completed', (job) => {
  console.log(`[otp-email] sent to ${job.data.email}`);
});

otpEmailWorker.on('failed', (job, err) => {
  console.error(`[otp-email] failed for ${job?.data.email ?? 'unknown'}: ${err.message}`);
});

const tripExpiryWorker = new Worker(
  'trip-expiry',
  async () => {
    const count = await expireStaleTrips();
    return { count };
  },
  { connection }
);

tripExpiryWorker.on('completed', (_job, result: { count: number }) => {
  console.log(`[trip-expiry] expired ${result.count} trip(s)`);
});

tripExpiryWorker.on('failed', (_job, err) => {
  console.error(`[trip-expiry] failed: ${err.message}`);
});

scheduleTripExpiryJob().catch((err) => {
  console.error('[trip-expiry] failed to schedule repeatable job:', err);
});

const userCleanupWorker = new Worker(
  'user-cleanup',
  async () => {
    const count = await cleanupStaleUnverifiedUsers();
    return { count };
  },
  { connection }
);

userCleanupWorker.on('completed', (_job, result: { count: number }) => {
  console.log(`[user-cleanup] removed ${result.count} stale unverified user(s)`);
});

userCleanupWorker.on('failed', (_job, err) => {
  console.error(`[user-cleanup] failed: ${err.message}`);
});

scheduleUserCleanupJob().catch((err) => {
  console.error('[user-cleanup] failed to schedule repeatable job:', err);
});

console.log('Workers started, waiting for jobs...');
