import {
  addLeadNote,
  archiveClient,
  archiveLead,
  convertLead,
  createClient,
  createLead,
  getClient,
  getLead,
  listClients,
  listLeads,
  updateClient,
  updateLead,
} from '../services/sales.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { getRequestContext } from '../utils/request-context.js';

export const listLeadsController = asyncHandler(async (req, res) =>
  res.json({ success: true, data: await listLeads(req.validatedQuery, req.user) }),
);
export const getLeadController = asyncHandler(async (req, res) =>
  res.json({ success: true, data: { lead: await getLead(req.params.leadId, req.user) } }),
);
export const createLeadController = asyncHandler(async (req, res) =>
  res.status(201).json({
    success: true,
    data: { lead: await createLead(req.body, req.user, getRequestContext(req)) },
  }),
);
export const updateLeadController = asyncHandler(async (req, res) =>
  res.json({
    success: true,
    data: { lead: await updateLead(req.params.leadId, req.body, req.user, getRequestContext(req)) },
  }),
);
export const archiveLeadController = asyncHandler(async (req, res) => {
  await archiveLead(req.params.leadId, req.user, getRequestContext(req));
  res.status(204).send();
});
export const addLeadNoteController = asyncHandler(async (req, res) =>
  res.json({
    success: true,
    data: { lead: await addLeadNote(req.params.leadId, req.body.content, req.user) },
  }),
);
export const convertLeadController = asyncHandler(async (req, res) =>
  res.status(201).json({
    success: true,
    data: {
      client: await convertLead(req.params.leadId, req.body, req.user, getRequestContext(req)),
    },
  }),
);
export const listClientsController = asyncHandler(async (req, res) =>
  res.json({ success: true, data: await listClients(req.validatedQuery, req.user) }),
);
export const getClientController = asyncHandler(async (req, res) =>
  res.json({ success: true, data: { client: await getClient(req.params.clientId, req.user) } }),
);
export const createClientController = asyncHandler(async (req, res) =>
  res.status(201).json({
    success: true,
    data: { client: await createClient(req.body, req.user, getRequestContext(req)) },
  }),
);
export const updateClientController = asyncHandler(async (req, res) =>
  res.json({
    success: true,
    data: {
      client: await updateClient(req.params.clientId, req.body, req.user, getRequestContext(req)),
    },
  }),
);
export const archiveClientController = asyncHandler(async (req, res) => {
  await archiveClient(req.params.clientId, req.user, getRequestContext(req));
  res.status(204).send();
});
