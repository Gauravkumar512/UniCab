import { env } from '../config/env';

export interface BullConnectionOptions {
  host: string;
  port: number;
  password?: string;
  maxRetriesPerRequest: null;
}

export function createBullConnection(): BullConnectionOptions {
  const redisUrl = new URL(env.REDIS_URL);

  const connection: BullConnectionOptions = {
    host: redisUrl.hostname,
    port: Number(redisUrl.port),
    maxRetriesPerRequest: null,
  };
  if (redisUrl.password) {
    connection.password = redisUrl.password;
  }
  return connection;
}
