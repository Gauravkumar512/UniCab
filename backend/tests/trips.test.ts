import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { app } from '../src/app';
import { registeredAgent } from './helpers/agent';

function futureIso(hoursFromNow: number): string {
  return new Date(Date.now() + hoursFromNow * 60 * 60 * 1000).toISOString();
}

describe('trips', () => {
  it('creates a trip for the authenticated user', async () => {
    const { agent } = await registeredAgent();
    const res = await agent
      .post('/trips')
      .send({ fromLocation: 'Campus Main Gate', toLocation: 'Railway Station', travelAt: futureIso(2) });
    expect(res.status).toBe(201);
    expect(res.body.fromLocation).toBe('Campus Main Gate');
    expect(res.body.status).toBe('active');
  });

  it('rejects a trip with identical from/to locations', async () => {
    const { agent } = await registeredAgent();
    const res = await agent
      .post('/trips')
      .send({ fromLocation: 'Campus Main Gate', toLocation: 'Campus Main Gate', travelAt: futureIso(2) });
    expect(res.status).toBe(400);
  });

  it('rejects a trip more than 7 days in the future', async () => {
    const { agent } = await registeredAgent();
    const res = await agent
      .post('/trips')
      .send({ fromLocation: 'Campus Main Gate', toLocation: 'Railway Station', travelAt: futureIso(24 * 8) });
    expect(res.status).toBe(400);
  });

  it('rejects a duplicate trip on the same route and time', async () => {
    const { agent } = await registeredAgent();
    const travelAt = futureIso(2);
    await agent
      .post('/trips')
      .send({ fromLocation: 'Campus Main Gate', toLocation: 'Railway Station', travelAt })
      .expect(201);
    const res = await agent
      .post('/trips')
      .send({ fromLocation: 'Campus Main Gate', toLocation: 'Railway Station', travelAt });
    expect(res.status).toBe(409);
  });

  it('requires authentication to create a trip', async () => {
    const res = await request(app)
      .post('/trips')
      .send({ fromLocation: 'Campus Main Gate', toLocation: 'Railway Station', travelAt: futureIso(2) });
    expect(res.status).toBe(401);
  });

  it('finds another user\'s trip within the search window, excluding your own', async () => {
    const owner = await registeredAgent();
    const searcher = await registeredAgent();
    const travelAt = futureIso(5);

    await owner.agent
      .post('/trips')
      .send({ fromLocation: 'Campus Main Gate', toLocation: 'Railway Station', travelAt })
      .expect(201);

    const res = await searcher.agent
      .get('/trips/search')
      .query({ fromLocation: 'Campus Main Gate', toLocation: 'Railway Station', travelAt });
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].firstName).toBe(owner.user.firstName);

    const ownSearch = await owner.agent
      .get('/trips/search')
      .query({ fromLocation: 'Campus Main Gate', toLocation: 'Railway Station', travelAt });
    expect(ownSearch.body).toHaveLength(0);
  });

  it('lists only the authenticated user\'s trips', async () => {
    const { agent } = await registeredAgent();
    await agent
      .post('/trips')
      .send({ fromLocation: 'Campus Main Gate', toLocation: 'Railway Station', travelAt: futureIso(2) })
      .expect(201);
    const res = await agent.get('/trips/mine');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
  });

  it('lets the owner mark a trip done, and blocks a second attempt', async () => {
    const { agent } = await registeredAgent();
    const created = await agent
      .post('/trips')
      .send({ fromLocation: 'Campus Main Gate', toLocation: 'Railway Station', travelAt: futureIso(2) })
      .expect(201);

    const res = await agent.patch(`/trips/${created.body.id}/done`);
    expect(res.status).toBe(200);

    const res2 = await agent.patch(`/trips/${created.body.id}/done`);
    expect(res2.status).toBe(409);
  });

  it('blocks a non-owner from marking a trip done', async () => {
    const owner = await registeredAgent();
    const other = await registeredAgent();
    const created = await owner.agent
      .post('/trips')
      .send({ fromLocation: 'Campus Main Gate', toLocation: 'Railway Station', travelAt: futureIso(2) })
      .expect(201);

    const res = await other.agent.patch(`/trips/${created.body.id}/done`);
    expect(res.status).toBe(403);
  });

  it('rejects a search with an invalid location', async () => {
    const { agent } = await registeredAgent();
    const res = await agent
      .get('/trips/search')
      .query({ fromLocation: 'A', toLocation: 'Railway Station', travelAt: futureIso(2) });
    expect(res.status).toBe(400);
  });

  it('matches trips within the coordinate radius and isolates by college domain', async () => {
    const ownerSameCollege = await registeredAgent({ email: `owner-${Date.now()}@uni-a.ac.in`, firstName: 'Aarav' });
    const ownerOtherCollege = await registeredAgent({ email: `other-${Date.now()}@uni-b.ac.in`, firstName: 'Vikram' });
    const searcher = await registeredAgent({ email: `search-${Date.now()}@uni-a.ac.in`, firstName: 'Riya' });
    const travelAt = futureIso(4);

    // Owner from same college posts a trip with coordinates (Hostel Gate -> IGI Airport T3)
    await ownerSameCollege.agent
      .post('/trips')
      .send({
        fromLocation: 'Hostel Block A',
        toLocation: 'IGI Airport Terminal 3',
        fromLat: 28.6304,
        fromLng: 77.3721,
        toLat: 28.5562,
        toLng: 77.1,
        travelAt,
      })
      .expect(201);

    // Owner from different college posts an identical route
    await ownerOtherCollege.agent
      .post('/trips')
      .send({
        fromLocation: 'Hostel Block A',
        toLocation: 'IGI Airport Terminal 3',
        fromLat: 28.6304,
        fromLng: 77.3721,
        toLat: 28.5562,
        toLng: 77.1,
        travelAt,
      })
      .expect(201);

    // Searcher from uni-a searches nearby coordinates (~1 km away at both ends)
    const res = await searcher.agent.get('/trips/search').query({
      fromLocation: 'Campus Main Gate',
      toLocation: 'IGI Airport Terminal 2',
      fromLat: 28.635,
      fromLng: 77.375,
      toLat: 28.55,
      toLng: 77.09,
      radiusKm: 5,
      travelAt,
    });

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].firstName).toBe('Aarav');
    expect(res.body[0].fromLocation).toBe('Hostel Block A');
    expect(res.body[0].toLocation).toBe('IGI Airport Terminal 3');
    expect(res.body[0].fromDistanceKm).toBeTypeOf('number');
    expect(res.body[0].toDistanceKm).toBeTypeOf('number');
  });

  it('excludes trips outside the +/-3 hour search window', async () => {
    const owner = await registeredAgent();
    const searcher = await registeredAgent();
    const travelAt = futureIso(10);
    await owner.agent
      .post('/trips')
      .send({ fromLocation: 'Campus Main Gate', toLocation: 'Railway Station', travelAt })
      .expect(201);

    const res = await searcher.agent
      .get('/trips/search')
      .query({ fromLocation: 'Campus Main Gate', toLocation: 'Railway Station', travelAt: futureIso(14) });
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(0);
  });

  it('returns 404 when marking a nonexistent trip done', async () => {
    const { agent } = await registeredAgent();
    const res = await agent.patch('/trips/nonexistent-id/done');
    expect(res.status).toBe(404);
  });

  it('requires authentication to mark a trip done', async () => {
    const res = await request(app).patch('/trips/some-id/done');
    expect(res.status).toBe(401);
  });
});
