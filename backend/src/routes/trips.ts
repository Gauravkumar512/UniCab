import { Router } from 'express';

import { createTrip, markTripDone, searchTrips } from '../controllers/tripController';
import { requireAuth } from '../middleware/auth';

export const tripsRouter = Router();

tripsRouter.post('/', requireAuth, createTrip);
tripsRouter.get('/search', requireAuth, searchTrips);
tripsRouter.patch('/:id/done', requireAuth, markTripDone);
