import { Worker } from 'bullmq';
import { createBullConnection } from './lib/bullConnection';
import { sendOtpEmail } from './lib/email';
import type { OtpEmailJob } from './lib/queue';

const connection = createBullConnection();

const worker = new Worker<OtpEmailJob>(
  'otp-email',
  async (job) => {
    await sendOtpEmail(job.data);
  },
  { connection }
);

worker.on('completed', (job) => {
  console.log(`[otp-email] sent to ${job.data.email}`);
});

worker.on('failed', (job, err) => {
  console.error(`[otp-email] failed for ${job?.data.email ?? 'unknown'}: ${err.message}`);
});

console.log('OTP email worker started, waiting for jobs...');
