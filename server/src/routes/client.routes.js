import { Router } from 'express';
import {
  archiveClientController,
  createClientController,
  getClientController,
  listClientsController,
  updateClientController,
} from '../controllers/sales.controller.js';
import { authenticate, requirePasswordChangeComplete } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  clientIdSchema,
  clientListSchema,
  createClientSchema,
  updateClientSchema,
} from '../validation/work.schemas.js';
export const clientRouter = Router();
clientRouter.use(authenticate, requirePasswordChangeComplete);
clientRouter.get('/', validate(clientListSchema), listClientsController);
clientRouter.post('/', validate(createClientSchema), createClientController);
clientRouter.get('/:clientId', validate(clientIdSchema), getClientController);
clientRouter.patch('/:clientId', validate(updateClientSchema), updateClientController);
clientRouter.delete('/:clientId', validate(clientIdSchema), archiveClientController);
