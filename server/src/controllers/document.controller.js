import {
  archiveDocument,
  getDocumentDownload,
  listDocuments,
  uploadDocument,
} from '../services/document.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { getRequestContext } from '../utils/request-context.js';

export const listDocumentsController = asyncHandler(async (request, response) => {
  response
    .status(200)
    .json({ success: true, data: await listDocuments(request.validatedQuery, request.user) });
});
export const uploadDocumentController = asyncHandler(async (request, response) => {
  const document = await uploadDocument(
    request.body,
    { fileName: request.get('x-file-name') },
    request.validatedQuery,
    request.user,
    getRequestContext(request),
  );
  response.status(201).json({ success: true, data: { document } });
});
export const downloadDocumentController = asyncHandler(async (request, response) => {
  const download = await getDocumentDownload(request.params.documentId, request.user);
  response.status(200).json({ success: true, data: { download } });
});
export const archiveDocumentController = asyncHandler(async (request, response) => {
  await archiveDocument(request.params.documentId, request.user, getRequestContext(request));
  response.status(200).json({ success: true, data: { message: 'Document archived' } });
});
