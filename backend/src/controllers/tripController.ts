import type { Request, Response } from 'express';

import { prisma } from '../lib/prisma';
import { isUniqueConstraintViolation } from '../lib/prismaErrors';
import { extractCollegeDomain } from '../schemas/auth';
import { createTripSchema, haversineKm, searchTripsSchema } from '../schemas/trip';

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

  const { fromLocation, toLocation, fromLat, fromLng, toLat, toLng, travelAt } = parsed.data;

  try {
    const trip = await prisma.trip.create({
      data: {
        userId,
        fromLocation,
        toLocation,
        fromLat: fromLat ?? null,
        fromLng: fromLng ?? null,
        toLat: toLat ?? null,
        toLng: toLng ?? null,
        travelAt,
      },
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

  const currentUser = await prisma.user.findUnique({
    where: { id: userId },
    select: { collegeEmail: true },
  });
  if (!currentUser) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }

  const collegeDomain = extractCollegeDomain(currentUser.collegeEmail);
  const { fromLocation, toLocation, fromLat, fromLng, toLat, toLng, radiusKm, travelAt } = parsed.data;
  const windowStart = new Date(travelAt.getTime() - THREE_HOURS_MS);
  const windowEnd = new Date(travelAt.getTime() + THREE_HOURS_MS);

  const hasSearchCoords =
    fromLat !== undefined && fromLng !== undefined && toLat !== undefined && toLng !== undefined;

  const candidates = await prisma.trip.findMany({
    where: {
      status: 'active',
      travelAt: { gte: windowStart, lte: windowEnd },
      userId: { not: userId },
      user: {
        collegeEmail: {
          endsWith: `@${collegeDomain}`,
          mode: 'insensitive',
        },
      },
    },
    select: {
      id: true,
      fromLocation: true,
      toLocation: true,
      fromLat: true,
      fromLng: true,
      toLat: true,
      toLng: true,
      travelAt: true,
      user: { select: { firstName: true } },
    },
    orderBy: { travelAt: 'asc' },
  });

  const normalizedFrom = fromLocation.toLowerCase();
  const normalizedTo = toLocation.toLowerCase();

  type MatchedTrip = (typeof candidates)[number] & {
    fromDistanceKm: number | null;
    toDistanceKm: number | null;
  };

  const matchedTrips: MatchedTrip[] = [];

  for (const trip of candidates) {
    const hasTripCoords =
      trip.fromLat !== null && trip.fromLng !== null && trip.toLat !== null && trip.toLng !== null;

    if (hasSearchCoords && hasTripCoords) {
      const fromDist = haversineKm(fromLat, fromLng, trip.fromLat!, trip.fromLng!);
      const toDist = haversineKm(toLat, toLng, trip.toLat!, trip.toLng!);

      if (fromDist <= radiusKm && toDist <= radiusKm) {
        matchedTrips.push({
          ...trip,
          fromDistanceKm: Math.round(fromDist * 10) / 10,
          toDistanceKm: Math.round(toDist * 10) / 10,
        });
        continue;
      }
    }

    const tripFromLower = trip.fromLocation.toLowerCase();
    const tripToLower = trip.toLocation.toLowerCase();
    const fromTextMatch =
      tripFromLower === normalizedFrom ||
      (normalizedFrom.length >= 3 &&
        (tripFromLower.includes(normalizedFrom) || normalizedFrom.includes(tripFromLower)));
    const toTextMatch =
      tripToLower === normalizedTo ||
      (normalizedTo.length >= 3 &&
        (tripToLower.includes(normalizedTo) || normalizedTo.includes(tripToLower)));

    if (fromTextMatch && toTextMatch) {
      matchedTrips.push({
        ...trip,
        fromDistanceKm: null,
        toDistanceKm: null,
      });
    }
  }

  matchedTrips.sort((a, b) => {
    const distA = (a.fromDistanceKm ?? 0) + (a.toDistanceKm ?? 0);
    const distB = (b.fromDistanceKm ?? 0) + (b.toDistanceKm ?? 0);
    if (Math.abs(distA - distB) > 0.3) {
      return distA - distB;
    }
    return a.travelAt.getTime() - b.travelAt.getTime();
  });

  const topTrips = matchedTrips.slice(0, 50);

  const existingConnections = await prisma.connection.findMany({
    where: { requestingUserId: userId, tripId: { in: topTrips.map((trip) => trip.id) } },
    select: { tripId: true },
  });
  const requestedTripIds = new Set(existingConnections.map((connection) => connection.tripId));

  res.status(200).json(
    topTrips.map((trip) => ({
      id: trip.id,
      fromLocation: trip.fromLocation,
      toLocation: trip.toLocation,
      fromLat: trip.fromLat,
      fromLng: trip.fromLng,
      toLat: trip.toLat,
      toLng: trip.toLng,
      fromDistanceKm: trip.fromDistanceKm,
      toDistanceKm: trip.toDistanceKm,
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
    select: {
      id: true,
      fromLocation: true,
      toLocation: true,
      fromLat: true,
      fromLng: true,
      toLat: true,
      toLng: true,
      travelAt: true,
      status: true,
      createdAt: true,
    },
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
