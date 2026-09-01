import { Queue } from 'bullmq';

import { createBullConnection } from '../lib/bullConnection';

const connection = createBullConnection();

export interface OtpEmailJob {
  email: string;
  firstName: string;
  otp: string;
  purpose?: 'register' | 'reset-password';
}

export const otpEmailQueue = new Queue<OtpEmailJob, void, 'send-otp'>('otp-email', {
  connection,
  defaultJobOptions: {
    // Bounds Redis memory (Upstash free tier caps at 256MB) — completed
    // jobs are kept briefly for debugging, failed ones longer.
    removeOnComplete: { age: 3600, count: 1000 },
    removeOnFail: { age: 43200, count: 1000 },
  },
});
