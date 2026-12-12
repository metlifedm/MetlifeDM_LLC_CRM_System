import { Router } from 'express';
import {
  reportController,
  reportCsvController,
  reportPdfController,
} from '../controllers/finance.controller.js';
import { authenticate, requirePasswordChangeComplete } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { reportQuerySchema } from '../validation/finance.schemas.js';

export const reportRouter = Router();
reportRouter.use(authenticate, requirePasswordChangeComplete);
reportRouter.get('/:reportType', validate(reportQuerySchema), reportController);
reportRouter.get('/:reportType/export.csv', validate(reportQuerySchema), reportCsvController);
reportRouter.get('/:reportType/export.pdf', validate(reportQuerySchema), reportPdfController);
