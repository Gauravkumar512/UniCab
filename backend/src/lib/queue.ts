import { Queue } from 'bullmq';

import { env } from '../config/env';

const redisUrl = new URL(env.REDIS_URL);

const connection: { host: string; port: number; password?: string; maxRetriesPerRequest: null } = {
  host: redisUrl.hostname,
  port: Number(redisUrl.port),
  maxRetriesPerRequest: null,
};
if (redisUrl.password) {
  connection.password = redisUrl.password;
}

export interface OtpEmailJob {
  email: string;
  firstName: string;
  otp: string;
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
