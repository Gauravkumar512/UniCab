import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { app } from '../src/app';
import { registeredAgent } from './helpers/agent';

function futureIso(hoursFromNow: number): string {
  return new Date(Date.now() + hoursFromNow * 60 * 60 * 1000).toISOString();
}

async function createTrip(agent: ReturnType<typeof request.agent>): Promise<{ id: string }> {
  const res = await agent
    .post('/trips')
    .send({ fromLocation: 'Campus Main Gate', toLocation: 'Railway Station', travelAt: futureIso(3) })
    .expect(201);
  return res.body;
}

describe('connections', () => {
  it('lets another user request to connect to a trip', async () => {
    const owner = await registeredAgent();
    const requester = await registeredAgent();
    const trip = await createTrip(owner.agent);

    const res = await requester.agent.post('/connections').send({ tripId: trip.id });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('pending');
  });

  it('blocks connecting to your own trip', async () => {
    const owner = await registeredAgent();
    const trip = await createTrip(owner.agent);
    const res = await owner.agent.post('/connections').send({ tripId: trip.id });
    expect(res.status).toBe(400);
  });

  it('rejects a connection request for a trip that does not exist', async () => {
    const requester = await registeredAgent();
    const res = await requester.agent.post('/connections').send({ tripId: 'nonexistent-id' });
    expect(res.status).toBe(404);
  });

  it('blocks a duplicate connection request', async () => {
    const owner = await registeredAgent();
    const requester = await registeredAgent();
    const trip = await createTrip(owner.agent);
    await requester.agent.post('/connections').send({ tripId: trip.id }).expect(201);
    const res = await requester.agent.post('/connections').send({ tripId: trip.id });
    expect(res.status).toBe(409);
  });

  it('lets the trip owner respond, blocks outsiders, and blocks a second response', async () => {
    const owner = await registeredAgent();
    const requester = await registeredAgent();
    const outsider = await registeredAgent();
    const trip = await createTrip(owner.agent);
    const created = await requester.agent.post('/connections').send({ tripId: trip.id }).expect(201);

    const blocked = await outsider.agent.patch(`/connections/${created.body.id}`).send({ status: 'accepted' });
    expect(blocked.status).toBe(403);

    const accepted = await owner.agent.patch(`/connections/${created.body.id}`).send({ status: 'accepted' });
    expect(accepted.status).toBe(200);

    const second = await owner.agent.patch(`/connections/${created.body.id}`).send({ status: 'declined' });
    expect(second.status).toBe(409);
  });

  it('reveals contact info only after acceptance and only to participants', async () => {
    const owner = await registeredAgent();
    const requester = await registeredAgent();
    const outsider = await registeredAgent();
    const trip = await createTrip(owner.agent);
    const created = await requester.agent.post('/connections').send({ tripId: trip.id }).expect(201);

    const tooSoon = await requester.agent.get(`/connections/${created.body.id}/contact`);
    expect(tooSoon.status).toBe(403);

    await owner.agent.patch(`/connections/${created.body.id}`).send({ status: 'accepted' }).expect(200);

    const forOutsider = await outsider.agent.get(`/connections/${created.body.id}/contact`);
    expect(forOutsider.status).toBe(403);

    const forRequester = await requester.agent.get(`/connections/${created.body.id}/contact`);
    expect(forRequester.status).toBe(200);
    expect(forRequester.body.firstName).toBe(owner.user.firstName);

    const forOwner = await owner.agent.get(`/connections/${created.body.id}/contact`);
    expect(forOwner.status).toBe(200);
    expect(forOwner.body.firstName).toBe(requester.user.firstName);
  });

  it('lists incoming and outgoing connections', async () => {
    const owner = await registeredAgent();
    const requester = await registeredAgent();
    const trip = await createTrip(owner.agent);
    await requester.agent.post('/connections').send({ tripId: trip.id }).expect(201);

    const incoming = await owner.agent.get('/connections/incoming');
    expect(incoming.status).toBe(200);
    expect(incoming.body).toHaveLength(1);
    expect(incoming.body[0].requesterFirstName).toBe(requester.user.firstName);

    const outgoing = await requester.agent.get('/connections/outgoing');
    expect(outgoing.status).toBe(200);
    expect(outgoing.body).toHaveLength(1);
    expect(outgoing.body[0].tripOwnerFirstName).toBe(owner.user.firstName);
  });

  it('blocks connecting to a trip that is no longer active', async () => {
    const owner = await registeredAgent();
    const requester = await registeredAgent();
    const trip = await createTrip(owner.agent);
    await owner.agent.patch(`/trips/${trip.id}/done`).expect(200);

    const res = await requester.agent.post('/connections').send({ tripId: trip.id });
    expect(res.status).toBe(400);
  });

  it('blocks responding to a connection once its trip is no longer active', async () => {
    const owner = await registeredAgent();
    const requester = await registeredAgent();
    const trip = await createTrip(owner.agent);
    const created = await requester.agent.post('/connections').send({ tripId: trip.id }).expect(201);
    await owner.agent.patch(`/trips/${trip.id}/done`).expect(200);

    const res = await owner.agent.patch(`/connections/${created.body.id}`).send({ status: 'accepted' });
    expect(res.status).toBe(400);
  });

  it('rejects an invalid status value on updateConnection', async () => {
    const owner = await registeredAgent();
    const requester = await registeredAgent();
    const trip = await createTrip(owner.agent);
    const created = await requester.agent.post('/connections').send({ tripId: trip.id }).expect(201);

    const res = await owner.agent.patch(`/connections/${created.body.id}`).send({ status: 'maybe' });
    expect(res.status).toBe(400);
  });

  it('returns 404 for updating or fetching contact info on a nonexistent connection', async () => {
    const { agent } = await registeredAgent();
    const updateRes = await agent.patch('/connections/nonexistent-id').send({ status: 'accepted' });
    expect(updateRes.status).toBe(404);

    const contactRes = await agent.get('/connections/nonexistent-id/contact');
    expect(contactRes.status).toBe(404);
  });

  it('requires authentication for all connection routes', async () => {
    expect((await request(app).post('/connections').send({ tripId: 'x' })).status).toBe(401);
    expect((await request(app).patch('/connections/x').send({ status: 'accepted' })).status).toBe(401);
    expect((await request(app).get('/connections/incoming')).status).toBe(401);
    expect((await request(app).get('/connections/outgoing')).status).toBe(401);
    expect((await request(app).get('/connections/x/contact')).status).toBe(401);
  });
});
