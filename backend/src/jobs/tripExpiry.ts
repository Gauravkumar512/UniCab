import { prisma } from '../lib/prisma';

export async function expireStaleTrips(): Promise<number> {
  const result = await prisma.trip.updateMany({
    where: { status: 'active', travelAt: { lt: new Date() } },
    data: { status: 'expired' },
  });
  return result.count;
}
