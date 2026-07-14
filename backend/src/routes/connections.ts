import { Router } from 'express';

import {
  createConnection,
  getConnectionContact,
  getIncomingConnections,
  getOutgoingConnections,
  updateConnection,
} from '../controllers/connectionController';
import { requireAuth } from '../middleware/auth';

export const connectionsRouter = Router();

connectionsRouter.post('/', requireAuth, createConnection);
connectionsRouter.patch('/:id', requireAuth, updateConnection);
connectionsRouter.get('/incoming', requireAuth, getIncomingConnections);
connectionsRouter.get('/outgoing', requireAuth, getOutgoingConnections);
connectionsRouter.get('/:id/contact', requireAuth, getConnectionContact);
