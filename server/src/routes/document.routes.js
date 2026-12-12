import express, { Router } from 'express';
import {
  archiveDocumentController,
  downloadDocumentController,
  listDocumentsController,
  uploadDocumentController,
} from '../controllers/document.controller.js';
import { authenticate, requirePasswordChangeComplete } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  documentIdSchema,
  documentListSchema,
  uploadDocumentSchema,
} from '../validation/finance.schemas.js';

export const documentRouter = Router();
documentRouter.use(authenticate, requirePasswordChangeComplete);
documentRouter.get('/', validate(documentListSchema), listDocumentsController);
documentRouter.post(
  '/upload',
  express.raw({ type: 'application/octet-stream', limit: '10mb' }),
  validate(uploadDocumentSchema),
  uploadDocumentController,
);
documentRouter.get('/:documentId/download', validate(documentIdSchema), downloadDocumentController);
documentRouter.delete('/:documentId', validate(documentIdSchema), archiveDocumentController);
