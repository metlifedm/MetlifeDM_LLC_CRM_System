import mongoose from 'mongoose';
import { PERMISSIONS } from '../constants/auth.constants.js';
import { NOTIFICATION_SECTIONS, NOTIFICATION_TYPES } from '../constants/communication.constants.js';
import { Client } from '../models/client.model.js';
import { Lead } from '../models/lead.model.js';
import { Project } from '../models/project.model.js';
import { User } from '../models/user.model.js';
import { AppError } from '../utils/app-error.js';
import { recordAuditEvent } from './audit.service.js';
import { hasPermission } from './permission.service.js';
import { createNotifications } from './notification.service.js';
import { nextSequence } from './sequence.service.js';
import { canManageScoped, clientScope, leadScope } from './work-access.service.js';

const leadPopulate = [
  { path: 'assignedTo', select: 'firstName lastName employeeId email' },
  { path: 'department', select: 'name code' },
  { path: 'notes.author', select: 'firstName lastName' },
  { path: 'convertedClient', select: 'clientNumber name' },
];
const clientPopulate = [
  { path: 'accountManager', select: 'firstName lastName employeeId email' },
  { path: 'department', select: 'name code' },
  { path: 'convertedFromLead', select: 'leadNumber title' },
];
function regex(value) {
  return new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
}
function paginated(page, limit, total) {
  return { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) };
}
function idOf(value) {
  return (value?._id ?? value)?.toString();
}

export async function listLeads(query, user) {
  const filters = [leadScope(user), { archivedAt: null }];
  if (query.search) {
    const r = regex(query.search);
    filters.push({
      $or: [{ title: r }, { companyName: r }, { 'contact.name': r }, { 'contact.email': r }],
    });
  }
  if (query.stage) filters.push({ stage: query.stage });
  if (query.assignedTo) filters.push({ assignedTo: query.assignedTo });
  if (query.department) filters.push({ department: query.department });
  const filter = { $and: filters };
  const [leads, total] = await Promise.all([
    Lead.find(filter)
      .sort({ updatedAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .populate(leadPopulate),
    Lead.countDocuments(filter),
  ]);
  return { leads, pagination: paginated(query.page, query.limit, total) };
}

export async function getLead(id, user) {
  const lead = await Lead.findOne({
    $and: [{ _id: id, archivedAt: null }, leadScope(user)],
  }).populate(leadPopulate);
  if (!lead) throw new AppError('Lead was not found', { statusCode: 404, code: 'LEAD_NOT_FOUND' });
  return lead;
}

async function validateAssignee(id) {
  if (id && !(await User.exists({ _id: id, archivedAt: null })))
    throw new AppError('Assigned employee was not found', {
      statusCode: 422,
      code: 'ASSIGNEE_NOT_FOUND',
    });
}

export async function createLead(input, user, context) {
  if (!hasPermission(user, PERMISSIONS.LEADS_CREATE))
    throw new AppError('You cannot create leads', { statusCode: 403, code: 'PERMISSION_DENIED' });
  await validateAssignee(input.assignedTo);
  const lead = await Lead.create({
    ...input,
    leadNumber: await nextSequence('lead', 'LEAD'),
    createdBy: user._id,
  });
  await recordAuditEvent({
    actor: user._id,
    action: 'lead.created',
    targetType: 'Lead',
    targetId: lead._id,
    ...context,
  });
  if (lead.assignedTo && idOf(lead.assignedTo) !== idOf(user))
    await createNotifications({
      recipients: [lead.assignedTo],
      type: NOTIFICATION_TYPES.SYSTEM,
      section: NOTIFICATION_SECTIONS.LEADS,
      title: `New lead assigned: ${lead.title}`,
      body: `${lead.leadNumber} has been assigned to you.`,
      link: '/leads',
      entityType: 'Lead',
      entityId: lead._id,
    });
  return lead.populate(leadPopulate);
}

export async function updateLead(id, input, user, context) {
  if (!hasPermission(user, PERMISSIONS.LEADS_UPDATE_ASSIGNED))
    throw new AppError('You cannot update leads', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  const lead = await Lead.findOne({ _id: id, archivedAt: null });
  if (!lead) throw new AppError('Lead was not found', { statusCode: 404, code: 'LEAD_NOT_FOUND' });
  if (!canManageScoped(user, lead, 'assignedTo'))
    throw new AppError('You cannot update this lead', {
      statusCode: 403,
      code: 'RESOURCE_ACCESS_DENIED',
    });
  if (lead.convertedClient)
    throw new AppError('Converted leads cannot be edited', {
      statusCode: 409,
      code: 'LEAD_ALREADY_CONVERTED',
    });
  await validateAssignee(input.assignedTo);
  Object.assign(lead, input);
  await lead.save();
  await recordAuditEvent({
    actor: user._id,
    action: 'lead.updated',
    targetType: 'Lead',
    targetId: lead._id,
    metadata: { fields: Object.keys(input) },
    ...context,
  });
  if (lead.assignedTo && idOf(lead.assignedTo) !== idOf(user))
    await createNotifications({
      recipients: [lead.assignedTo],
      type: NOTIFICATION_TYPES.SYSTEM,
      section: NOTIFICATION_SECTIONS.LEADS,
      title: `Lead updated: ${lead.title}`,
      body: `${lead.leadNumber}: ${Object.keys(input).join(', ')} updated.`,
      link: '/leads',
      entityType: 'Lead',
      entityId: lead._id,
    });
  return lead.populate(leadPopulate);
}

export async function archiveLead(id, user, context) {
  if (!hasPermission(user, PERMISSIONS.LEADS_ARCHIVE))
    throw new AppError('You cannot archive leads', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  const lead = await Lead.findOne({ _id: id, archivedAt: null });
  if (!lead) throw new AppError('Lead was not found', { statusCode: 404, code: 'LEAD_NOT_FOUND' });
  lead.archivedAt = new Date();
  await lead.save();
  await recordAuditEvent({
    actor: user._id,
    action: 'lead.archived',
    targetType: 'Lead',
    targetId: lead._id,
    ...context,
  });
}

export async function addLeadNote(id, content, user) {
  const lead = await getLead(id, user);
  lead.notes.push({ content, author: user._id });
  await lead.save();
  return lead.populate(leadPopulate);
}

export async function convertLead(id, input, user, context) {
  if (!hasPermission(user, PERMISSIONS.LEADS_CONVERT))
    throw new AppError('You cannot convert leads', { statusCode: 403, code: 'PERMISSION_DENIED' });
  const session = await mongoose.startSession();
  let client;
  try {
    await session.withTransaction(async () => {
      const lead = await Lead.findOne({ _id: id, archivedAt: null }).session(session);
      if (!lead)
        throw new AppError('Lead was not found', { statusCode: 404, code: 'LEAD_NOT_FOUND' });
      if (!canManageScoped(user, lead, 'assignedTo'))
        throw new AppError('You cannot convert this lead', {
          statusCode: 403,
          code: 'RESOURCE_ACCESS_DENIED',
        });
      if (lead.convertedClient)
        throw new AppError('Lead has already been converted', {
          statusCode: 409,
          code: 'LEAD_ALREADY_CONVERTED',
        });
      const [created] = await Client.create(
        [
          {
            ...input,
            clientNumber: await nextSequence('client', 'CLI', session),
            primaryContact: lead.contact,
            companyName: lead.companyName,
            services: lead.serviceRequirements,
            accountManager: input.accountManager || lead.assignedTo,
            department: input.department || lead.department,
            convertedFromLead: lead._id,
            createdBy: user._id,
          },
        ],
        { session },
      );
      client = created;
      lead.stage = 'won';
      lead.convertedClient = client._id;
      lead.convertedAt = new Date();
      await lead.save({ session });
    });
  } finally {
    await session.endSession();
  }
  await recordAuditEvent({
    actor: user._id,
    action: 'lead.converted',
    targetType: 'Client',
    targetId: client._id,
    metadata: { leadId: id },
    ...context,
  });
  if (client.accountManager && idOf(client.accountManager) !== idOf(user))
    await createNotifications({
      recipients: [client.accountManager],
      type: NOTIFICATION_TYPES.SYSTEM,
      section: NOTIFICATION_SECTIONS.CLIENTS,
      title: `New client account: ${client.name}`,
      body: `${client.clientNumber} was created from a converted lead.`,
      link: '/clients',
      entityType: 'Client',
      entityId: client._id,
    });
  return client.populate(clientPopulate);
}

export async function listClients(query, user) {
  const filters = [clientScope(user), { archivedAt: null }];
  if (query.search) {
    const r = regex(query.search);
    filters.push({
      $or: [{ name: r }, { companyName: r }, { 'primaryContact.email': r }, { clientNumber: r }],
    });
  }
  if (query.status) filters.push({ status: query.status });
  if (query.accountManager) filters.push({ accountManager: query.accountManager });
  if (query.department) filters.push({ department: query.department });
  const filter = { $and: filters };
  const [clients, total] = await Promise.all([
    Client.find(filter)
      .sort({ name: 1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .populate(clientPopulate),
    Client.countDocuments(filter),
  ]);
  return { clients, pagination: paginated(query.page, query.limit, total) };
}

export async function getClient(id, user) {
  const client = await Client.findOne({
    $and: [{ _id: id, archivedAt: null }, clientScope(user)],
  }).populate(clientPopulate);
  if (!client)
    throw new AppError('Client was not found', { statusCode: 404, code: 'CLIENT_NOT_FOUND' });
  return client;
}

export async function createClient(input, user, context) {
  if (!hasPermission(user, PERMISSIONS.CLIENTS_CREATE))
    throw new AppError('You cannot create clients', { statusCode: 403, code: 'PERMISSION_DENIED' });
  await validateAssignee(input.accountManager);
  const client = await Client.create({
    ...input,
    clientNumber: await nextSequence('client', 'CLI'),
    createdBy: user._id,
  });
  await recordAuditEvent({
    actor: user._id,
    action: 'client.created',
    targetType: 'Client',
    targetId: client._id,
    ...context,
  });
  if (client.accountManager && idOf(client.accountManager) !== idOf(user))
    await createNotifications({
      recipients: [client.accountManager],
      type: NOTIFICATION_TYPES.SYSTEM,
      section: NOTIFICATION_SECTIONS.CLIENTS,
      title: `New client assigned: ${client.name}`,
      body: `${client.clientNumber} has been assigned to you.`,
      link: '/clients',
      entityType: 'Client',
      entityId: client._id,
    });
  return client.populate(clientPopulate);
}

export async function updateClient(id, input, user, context) {
  if (!hasPermission(user, PERMISSIONS.CLIENTS_UPDATE_ASSIGNED))
    throw new AppError('You cannot update clients', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  const client = await Client.findOne({ _id: id, archivedAt: null });
  if (!client)
    throw new AppError('Client was not found', { statusCode: 404, code: 'CLIENT_NOT_FOUND' });
  if (!canManageScoped(user, client, 'accountManager'))
    throw new AppError('You cannot update this client', {
      statusCode: 403,
      code: 'RESOURCE_ACCESS_DENIED',
    });
  await validateAssignee(input.accountManager);
  Object.assign(client, input);
  await client.save();
  await recordAuditEvent({
    actor: user._id,
    action: 'client.updated',
    targetType: 'Client',
    targetId: client._id,
    metadata: { fields: Object.keys(input) },
    ...context,
  });
  if (client.accountManager && idOf(client.accountManager) !== idOf(user))
    await createNotifications({
      recipients: [client.accountManager],
      type: NOTIFICATION_TYPES.SYSTEM,
      section: NOTIFICATION_SECTIONS.CLIENTS,
      title: `Client updated: ${client.name}`,
      body: `${client.clientNumber}: ${Object.keys(input).join(', ')} updated.`,
      link: '/clients',
      entityType: 'Client',
      entityId: client._id,
    });
  return client.populate(clientPopulate);
}

export async function archiveClient(id, user, context) {
  if (!hasPermission(user, PERMISSIONS.CLIENTS_ARCHIVE))
    throw new AppError('You cannot archive clients', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  const client = await Client.findOne({ _id: id, archivedAt: null });
  if (!client)
    throw new AppError('Client was not found', { statusCode: 404, code: 'CLIENT_NOT_FOUND' });
  if (await Project.exists({ client: client._id, archivedAt: null }))
    throw new AppError("Archive this client's active projects before archiving the client", {
      statusCode: 409,
      code: 'CLIENT_HAS_ACTIVE_PROJECTS',
    });
  client.archivedAt = new Date();
  client.status = 'inactive';
  await client.save();
  await recordAuditEvent({
    actor: user._id,
    action: 'client.archived',
    targetType: 'Client',
    targetId: client._id,
    ...context,
  });
}
