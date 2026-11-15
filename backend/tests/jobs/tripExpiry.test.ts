import { describe, expect, it } from 'vitest';

import { expireStaleTrips } from '../../src/jobs/tripExpiry';
import { prisma } from '../../src/lib/prisma';

let userCounter = 0;

async function createUser() {
  userCounter += 1;
  return prisma.user.create({
    data: {
      collegeEmail: `expiry-user-${userCounter}@college.edu`,
      passwordHash: 'hash',
      phone: '9876543210',
      firstName: 'Test',
      verified: true,
    },
  });
}

describe('expireStaleTrips', () => {
  it('marks active trips past their travel time as expired', async () => {
    const user = await createUser();
    const pastTrip = await prisma.trip.create({
      data: {
        userId: user.id,
        fromLocation: 'Campus Main Gate',
        toLocation: 'Railway Station',
        travelAt: new Date(Date.now() - 60 * 60 * 1000),
        status: 'active',
      },
    });

    const count = await expireStaleTrips();
    expect(count).toBe(1);

    const updated = await prisma.trip.findUniqueOrThrow({ where: { id: pastTrip.id } });
    expect(updated.status).toBe('expired');
  });

  it('leaves future trips and already-closed trips alone', async () => {
    const user = await createUser();
    const futureTrip = await prisma.trip.create({
      data: {
        userId: user.id,
        fromLocation: 'Campus Main Gate',
        toLocation: 'Railway Station',
        travelAt: new Date(Date.now() + 60 * 60 * 1000),
        status: 'active',
      },
    });
    const doneTrip = await prisma.trip.create({
      data: {
        userId: user.id,
        fromLocation: 'Campus Main Gate',
        toLocation: 'Airport',
        travelAt: new Date(Date.now() - 60 * 60 * 1000),
        status: 'done',
      },
    });

    const count = await expireStaleTrips();
    expect(count).toBe(0);

    expect((await prisma.trip.findUniqueOrThrow({ where: { id: futureTrip.id } })).status).toBe('active');
    expect((await prisma.trip.findUniqueOrThrow({ where: { id: doneTrip.id } })).status).toBe('done');
  });
});
