import type { Request, Response } from 'express';

import { prisma } from '../lib/prisma';
import { isUniqueConstraintViolation } from '../lib/prismaErrors';
import { createTripSchema, searchTripsSchema } from '../schemas/trip';

const THREE_HOURS_MS = 3 * 60 * 60 * 1000;

export async function createTrip(req: Request, res: Response): Promise<void> {
  const parsed = createTripSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid input', issues: parsed.error.issues });
    return;
  }

  const userId = req.userId;
  if (!userId) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }

  const { fromLocation, toLocation, travelAt } = parsed.data;

  try {
    const trip = await prisma.trip.create({
      data: { userId, fromLocation, toLocation, travelAt },
    });
    res.status(201).json(trip);
  } catch (err) {
    if (!isUniqueConstraintViolation(err)) {
      throw err;
    }
    res.status(409).json({ error: 'You already have a trip posted for this route and time.' });
  }
}

export async function searchTrips(req: Request, res: Response): Promise<void> {
  const parsed = searchTripsSchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid input', issues: parsed.error.issues });
    return;
  }

  const userId = req.userId;
  if (!userId) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }

  const { fromLocation, toLocation, travelAt } = parsed.data;
  const windowStart = new Date(travelAt.getTime() - THREE_HOURS_MS);
  const windowEnd = new Date(travelAt.getTime() + THREE_HOURS_MS);

  const trips = await prisma.trip.findMany({
    where: {
      status: 'active',
      fromLocation,
      toLocation,
      travelAt: { gte: windowStart, lte: windowEnd },
      userId: { not: userId },
    },
    select: {
      id: true,
      travelAt: true,
      user: { select: { firstName: true } },
    },
    orderBy: { travelAt: 'asc' },
    take: 50,
  });

  const existingConnections = await prisma.connection.findMany({
    where: { requestingUserId: userId, tripId: { in: trips.map((trip) => trip.id) } },
    select: { tripId: true },
  });
  const requestedTripIds = new Set(existingConnections.map((connection) => connection.tripId));

  res.status(200).json(
    trips.map((trip) => ({
      id: trip.id,
      travelAt: trip.travelAt,
      firstName: trip.user.firstName,
      alreadyRequested: requestedTripIds.has(trip.id),
    }))
  );
}

export async function getMyTrips(req: Request, res: Response): Promise<void> {
  const userId = req.userId;
  if (!userId) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }

  const trips = await prisma.trip.findMany({
    where: { userId },
    select: { id: true, fromLocation: true, toLocation: true, travelAt: true, status: true, createdAt: true },
    orderBy: { travelAt: 'desc' },
  });

  res.status(200).json(trips);
}

export async function markTripDone(req: Request, res: Response): Promise<void> {
  const userId = req.userId;
  if (!userId) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }

  const { id } = req.params;
  if (typeof id !== 'string') {
    res.status(400).json({ error: 'Invalid trip id.' });
    return;
  }

  const trip = await prisma.trip.findUnique({ where: { id } });
  if (!trip) {
    res.status(404).json({ error: 'Trip not found.' });
    return;
  }

  if (trip.userId !== userId) {
    res.status(403).json({ error: 'Only the trip owner can mark this trip done.' });
    return;
  }

  const updated = await prisma.trip.updateMany({
    where: { id, status: 'active' },
    data: { status: 'done' },
  });

  if (updated.count === 0) {
    res.status(409).json({ error: 'This trip is already closed.' });
    return;
  }

  res.status(200).json({ id, status: 'done' });
}
