import { Router } from 'express';
import {
  addLeadNoteController,
  archiveLeadController,
  convertLeadController,
  createLeadController,
  getLeadController,
  listLeadsController,
  updateLeadController,
} from '../controllers/sales.controller.js';
import { authenticate, requirePasswordChangeComplete } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  convertLeadSchema,
  createLeadSchema,
  leadIdSchema,
  leadListSchema,
  leadNoteSchema,
  updateLeadSchema,
} from '../validation/work.schemas.js';
export const leadRouter = Router();
leadRouter.use(authenticate, requirePasswordChangeComplete);
leadRouter.get('/', validate(leadListSchema), listLeadsController);
leadRouter.post('/', validate(createLeadSchema), createLeadController);
leadRouter.post('/:leadId/notes', validate(leadNoteSchema), addLeadNoteController);
leadRouter.post('/:leadId/convert', validate(convertLeadSchema), convertLeadController);
leadRouter.get('/:leadId', validate(leadIdSchema), getLeadController);
leadRouter.patch('/:leadId', validate(updateLeadSchema), updateLeadController);
leadRouter.delete('/:leadId', validate(leadIdSchema), archiveLeadController);
