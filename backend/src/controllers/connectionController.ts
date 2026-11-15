import type { Request, Response } from 'express';

import { prisma } from '../lib/prisma';
import { isUniqueConstraintViolation } from '../lib/prismaErrors';
import { extractCollegeDomain } from '../schemas/auth';
import { createConnectionSchema, updateConnectionSchema } from '../schemas/connection';
import { slidingWindowLimit } from '../services/rateLimit';

const HOUR_MS = 60 * 60 * 1000;
const CONNECTION_CREATE_LIMIT = 20;

export async function createConnection(req: Request, res: Response): Promise<void> {
  const parsed = createConnectionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid input', issues: parsed.error.issues });
    return;
  }

  const userId = req.userId;
  if (!userId) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }

  const allowed = await slidingWindowLimit(`connection-create:${userId}`, CONNECTION_CREATE_LIMIT, HOUR_MS);
  if (!allowed) {
    res.status(429).json({ error: 'Too many connection requests. Try again later.' });
    return;
  }

  const { tripId } = parsed.data;

  const [trip, requester] = await Promise.all([
    prisma.trip.findUnique({
      where: { id: tripId },
      include: { user: { select: { collegeEmail: true } } },
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: { collegeEmail: true },
    }),
  ]);

  if (!trip) {
    res.status(404).json({ error: 'Trip not found.' });
    return;
  }

  if (!requester) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }

  if (trip.status !== 'active') {
    res.status(400).json({ error: 'This trip is no longer active.' });
    return;
  }

  if (trip.userId === userId) {
    res.status(400).json({ error: 'You cannot connect to your own trip.' });
    return;
  }

  if (extractCollegeDomain(trip.user.collegeEmail) !== extractCollegeDomain(requester.collegeEmail)) {
    res.status(403).json({ error: 'You can only connect with students from your own college.' });
    return;
  }

  try {
    const connection = await prisma.connection.create({
      data: { tripId, requestingUserId: userId, status: 'pending' },
    });
    res.status(201).json(connection);
  } catch (err) {
    if (!isUniqueConstraintViolation(err)) {
      throw err;
    }
    res.status(409).json({ error: 'You have already requested to connect to this trip.' });
  }
}

export async function updateConnection(req: Request, res: Response): Promise<void> {
  const parsed = updateConnectionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid input', issues: parsed.error.issues });
    return;
  }

  const userId = req.userId;
  if (!userId) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }

  const { id } = req.params;
  if (typeof id !== 'string') {
    res.status(400).json({ error: 'Invalid connection id.' });
    return;
  }
  const { status } = parsed.data;

  const connection = await prisma.connection.findUnique({
    where: { id },
    include: { trip: true },
  });

  if (!connection) {
    res.status(404).json({ error: 'Connection not found.' });
    return;
  }

  if (connection.trip.userId !== userId) {
    res.status(403).json({ error: 'Only the trip owner can respond to this request.' });
    return;
  }

  if (connection.trip.status !== 'active') {
    res.status(400).json({ error: 'This trip is no longer active.' });
    return;
  }

  const updated = await prisma.connection.updateMany({
    where: { id, status: 'pending' },
    data: { status },
  });

  if (updated.count === 0) {
    res.status(409).json({ error: 'This request has already been responded to.' });
    return;
  }

  res.status(200).json({ id, status });
}

export async function getIncomingConnections(req: Request, res: Response): Promise<void> {
  const userId = req.userId;
  if (!userId) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }

  const connections = await prisma.connection.findMany({
    where: { status: 'pending', trip: { userId } },
    select: {
      id: true,
      createdAt: true,
      requestingUser: { select: { firstName: true } },
      trip: { select: { id: true, fromLocation: true, toLocation: true, travelAt: true } },
    },
    orderBy: { createdAt: 'asc' },
  });

  res.status(200).json(
    connections.map((connection) => ({
      id: connection.id,
      createdAt: connection.createdAt,
      requesterFirstName: connection.requestingUser.firstName,
      trip: connection.trip,
    }))
  );
}

export async function getOutgoingConnections(req: Request, res: Response): Promise<void> {
  const userId = req.userId;
  if (!userId) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }

  const connections = await prisma.connection.findMany({
    where: { requestingUserId: userId },
    select: {
      id: true,
      status: true,
      createdAt: true,
      trip: {
        select: {
          id: true,
          fromLocation: true,
          toLocation: true,
          travelAt: true,
          user: { select: { firstName: true } },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  res.status(200).json(
    connections.map((connection) => ({
      id: connection.id,
      status: connection.status,
      createdAt: connection.createdAt,
      tripOwnerFirstName: connection.trip.user.firstName,
      trip: {
        id: connection.trip.id,
        fromLocation: connection.trip.fromLocation,
        toLocation: connection.trip.toLocation,
        travelAt: connection.trip.travelAt,
      },
    }))
  );
}

export async function getConnectionContact(req: Request, res: Response): Promise<void> {
  const userId = req.userId;
  if (!userId) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }

  const { id } = req.params;
  if (typeof id !== 'string') {
    res.status(400).json({ error: 'Invalid connection id.' });
    return;
  }

  const connection = await prisma.connection.findUnique({
    where: { id },
    include: {
      trip: { include: { user: { select: { firstName: true, phone: true } } } },
      requestingUser: { select: { firstName: true, phone: true } },
    },
  });

  if (!connection) {
    res.status(404).json({ error: 'Connection not found.' });
    return;
  }

  if (connection.status !== 'accepted') {
    res.status(403).json({ error: 'This connection has not been accepted yet.' });
    return;
  }

  const isOwner = connection.trip.userId === userId;
  const isRequester = connection.requestingUserId === userId;

  if (!isOwner && !isRequester) {
    res.status(403).json({ error: 'You are not part of this connection.' });
    return;
  }

  const other = isOwner ? connection.requestingUser : connection.trip.user;
  res.status(200).json({ firstName: other.firstName, phone: other.phone });
}
