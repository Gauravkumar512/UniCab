import { Router } from 'express';

import { createTrip, getMyTrips, markTripDone, searchTrips } from '../controllers/tripController';
import { requireAuth } from '../middleware/auth';

export const tripsRouter = Router();

tripsRouter.post('/', requireAuth, createTrip);
tripsRouter.get('/search', requireAuth, searchTrips);
tripsRouter.get('/mine', requireAuth, getMyTrips);
tripsRouter.patch('/:id/done', requireAuth, markTripDone);
