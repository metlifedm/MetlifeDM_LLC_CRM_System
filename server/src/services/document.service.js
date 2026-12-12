import path from 'node:path';
import { v2 as cloudinary } from 'cloudinary';
import { PERMISSIONS, USER_ROLES } from '../constants/auth.constants.js';
import { DOCUMENT_VISIBILITIES } from '../constants/finance.constants.js';
import { env } from '../config/env.js';
import { Client } from '../models/client.model.js';
import { Department } from '../models/department.model.js';
import { Document } from '../models/document.model.js';
import { Expense } from '../models/expense.model.js';
import { Invoice } from '../models/invoice.model.js';
import { PayrollRecord } from '../models/payroll-record.model.js';
import { Project } from '../models/project.model.js';
import { User } from '../models/user.model.js';
import { AppError } from '../utils/app-error.js';
import { expenseScope, invoiceScope, payrollScope } from './finance-access.service.js';
import { employeeScopeFilter, assignedDepartmentIds, idOf } from './organization-access.service.js';
import { hasPermission } from './permission.service.js';
import { clientScope, projectScope } from './work-access.service.js';
import { nextSequence } from './sequence.service.js';
import { recordAuditEvent } from './audit.service.js';

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const extensionMime = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  txt: 'text/plain',
  csv: 'text/csv',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

function ensureCloudinary() {
  if (!env.cloudinary.cloudName || !env.cloudinary.apiKey || !env.cloudinary.apiSecret)
    throw new AppError('Document storage is not configured', {
      statusCode: 503,
      code: 'DOCUMENT_STORAGE_NOT_CONFIGURED',
    });
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
    secure: true,
  });
}

function safeFilename(header) {
  let decoded;
  try {
    decoded = decodeURIComponent(header || '');
  } catch {
    decoded = '';
  }
  const forbidden = new Set('<>:"/\\|?*'.split(''));
  const name = path
    .basename(decoded)
    .split('')
    .map((character) =>
      character.charCodeAt(0) <= 31 || forbidden.has(character) ? '_' : character,
    )
    .join('')
    .trim();
  if (!name || name.length > 255)
    throw new AppError('A valid file name is required', {
      statusCode: 422,
      code: 'INVALID_FILE_NAME',
    });
  return name;
}

function detectedFile(buffer, filename) {
  if (!Buffer.isBuffer(buffer) || !buffer.length)
    throw new AppError('A file body is required', { statusCode: 422, code: 'FILE_REQUIRED' });
  if (buffer.length > MAX_FILE_SIZE)
    throw new AppError('Files cannot exceed 10 MB', { statusCode: 413, code: 'FILE_TOO_LARGE' });
  const extension = filename.split('.').pop()?.toLowerCase();
  const mimeType = extensionMime[extension];
  if (!mimeType)
    throw new AppError('Unsupported file type', { statusCode: 422, code: 'UNSUPPORTED_FILE_TYPE' });
  const isPdf = buffer.subarray(0, 5).toString() === '%PDF-';
  const isPng = buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isWebp =
    buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP';
  const isZip = buffer[0] === 0x50 && buffer[1] === 0x4b && [0x03, 0x05, 0x07].includes(buffer[2]);
  const textLike = !buffer.subarray(0, Math.min(buffer.length, 4096)).includes(0);
  const valid =
    (extension === 'pdf' && isPdf) ||
    (extension === 'png' && isPng) ||
    (['jpg', 'jpeg'].includes(extension) && isJpeg) ||
    (extension === 'webp' && isWebp) ||
    (['docx', 'xlsx'].includes(extension) && isZip) ||
    (['txt', 'csv'].includes(extension) && textLike);
  if (!valid)
    throw new AppError('File contents do not match the extension', {
      statusCode: 422,
      code: 'FILE_SIGNATURE_MISMATCH',
    });
  return { extension, mimeType };
}

function uploadBuffer(buffer, options) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (error, result) =>
      error ? reject(error) : resolve(result),
    );
    stream.end(buffer);
  });
}

function searchRegex(value) {
  return new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
}

async function accessibleEntityIds(user) {
  const [users, clients, projects, invoices, expenses, payroll] = await Promise.all([
    User.find({ ...employeeScopeFilter(user), archivedAt: null }).distinct('_id'),
    Client.find({ ...clientScope(user), archivedAt: null }).distinct('_id'),
    Project.find({ ...projectScope(user), archivedAt: null }).distinct('_id'),
    Invoice.find({ ...invoiceScope(user), archivedAt: null }).distinct('_id'),
    Expense.find({ ...expenseScope(user), archivedAt: null }).distinct('_id'),
    PayrollRecord.find({ ...payrollScope(user), archivedAt: null }).distinct('_id'),
  ]);
  return {
    User: users,
    Client: clients,
    Project: projects,
    Invoice: invoices,
    Expense: expenses,
    PayrollRecord: payroll,
  };
}

async function documentScope(user) {
  if (user.role === USER_ROLES.CEO) return {};
  const entities = await accessibleEntityIds(user);
  return {
    $or: [
      { visibility: DOCUMENT_VISIBILITIES.COMPANY },
      {
        visibility: DOCUMENT_VISIBILITIES.PRIVATE,
        $or: [{ owner: user._id }, { uploadedBy: user._id }],
      },
      {
        visibility: DOCUMENT_VISIBILITIES.DEPARTMENT,
        department: { $in: assignedDepartmentIds(user) },
      },
      ...Object.entries(entities).map(([entityType, ids]) => ({
        visibility: DOCUMENT_VISIBILITIES.ENTITY,
        entityType,
        entityId: { $in: ids },
      })),
    ],
  };
}

async function canAccessEntity(entityType, entityId, user) {
  const entities = await accessibleEntityIds(user);
  return entities[entityType]?.some((id) => idOf(id) === idOf(entityId)) ?? false;
}

async function validateDocumentTarget(input, user) {
  if (input.visibility === DOCUMENT_VISIBILITIES.COMPANY && user.role !== USER_ROLES.CEO)
    throw new AppError('Only the CEO can upload company-wide documents', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  if (input.visibility === DOCUMENT_VISIBILITIES.DEPARTMENT) {
    const department = input.department ?? user.department;
    if (
      !department ||
      (user.role !== USER_ROLES.CEO && !assignedDepartmentIds(user).includes(idOf(department)))
    )
      throw new AppError('Document department is outside your scope', {
        statusCode: 403,
        code: 'RESOURCE_ACCESS_DENIED',
      });
    input.department = department;
  }
  if (
    input.department &&
    user.role !== USER_ROLES.CEO &&
    !assignedDepartmentIds(user).includes(idOf(input.department))
  )
    throw new AppError('Document department is outside your scope', {
      statusCode: 403,
      code: 'RESOURCE_ACCESS_DENIED',
    });
  if (input.department && !(await Department.exists({ _id: input.department, archivedAt: null })))
    throw new AppError('Document department was not found', {
      statusCode: 422,
      code: 'INVALID_DOCUMENT_DEPARTMENT',
    });
  if (
    input.visibility === DOCUMENT_VISIBILITIES.ENTITY &&
    !(await canAccessEntity(input.entityType, input.entityId, user))
  )
    throw new AppError('Document entity is outside your scope', {
      statusCode: 403,
      code: 'RESOURCE_ACCESS_DENIED',
    });
  if (input.owner && idOf(input.owner) !== idOf(user) && user.role !== USER_ROLES.CEO)
    throw new AppError('You cannot assign another document owner', {
      statusCode: 403,
      code: 'RESOURCE_ACCESS_DENIED',
    });
  if (input.owner && !(await User.exists({ _id: input.owner, archivedAt: null })))
    throw new AppError('Document owner was not found', {
      statusCode: 422,
      code: 'INVALID_DOCUMENT_OWNER',
    });
}

export async function listDocuments(query, user) {
  if (!hasPermission(user, PERMISSIONS.DOCUMENTS_READ_SCOPED))
    throw new AppError('You cannot view documents', { statusCode: 403, code: 'PERMISSION_DENIED' });
  const filters = [await documentScope(user), { archivedAt: null }];
  if (query.search) {
    const expression = searchRegex(query.search);
    filters.push({
      $or: [{ title: expression }, { originalName: expression }, { documentNumber: expression }],
    });
  }
  for (const key of ['category', 'entityType', 'entityId', 'visibility'])
    if (query[key]) filters.push({ [key]: query[key] });
  const filter = { $and: filters };
  const [documents, total] = await Promise.all([
    Document.find(filter)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .populate('uploadedBy owner', 'firstName lastName employeeId')
      .populate('department', 'name code'),
    Document.countDocuments(filter),
  ]);
  return {
    documents,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      pages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function uploadDocument(buffer, headers, input, user, context) {
  if (!hasPermission(user, PERMISSIONS.DOCUMENTS_UPLOAD))
    throw new AppError('You cannot upload documents', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  ensureCloudinary();
  const originalName = safeFilename(headers.fileName);
  const { extension, mimeType } = detectedFile(buffer, originalName);
  await validateDocumentTarget(input, user);
  const result = await uploadBuffer(buffer, {
    resource_type: 'auto',
    type: 'authenticated',
    folder: `metlifedm-crm/${input.category}`,
    use_filename: true,
    unique_filename: true,
    filename_override: originalName,
    tags: ['metlifedm-crm', input.category],
  });
  let document;
  try {
    document = await Document.create({
      ...input,
      documentNumber: await nextSequence('document', 'DOC'),
      originalName,
      format: result.format || extension,
      mimeType,
      size: buffer.length,
      owner: input.owner ?? user._id,
      department: input.department ?? user.department,
      cloudinary: {
        assetId: result.asset_id,
        publicId: result.public_id,
        resourceType: result.resource_type,
        deliveryType: result.type,
        version: result.version,
      },
      uploadedBy: user._id,
    });
  } catch (error) {
    await cloudinary.uploader
      .destroy(result.public_id, { resource_type: result.resource_type, type: result.type })
      .catch(() => undefined);
    throw error;
  }
  await recordAuditEvent({
    actor: user._id,
    action: 'document.uploaded',
    targetType: 'Document',
    targetId: document._id,
    metadata: { category: document.category, size: document.size, entityType: document.entityType },
    ...context,
  });
  return document.populate('uploadedBy owner', 'firstName lastName employeeId');
}

export async function getDocumentDownload(id, user) {
  ensureCloudinary();
  const document = await Document.findOne({
    $and: [{ _id: id, archivedAt: null }, await documentScope(user)],
  }).select(
    '+cloudinary.assetId +cloudinary.publicId +cloudinary.resourceType +cloudinary.deliveryType +cloudinary.version',
  );
  if (!document)
    throw new AppError('Document was not found', { statusCode: 404, code: 'DOCUMENT_NOT_FOUND' });
  const expiresAt = Math.floor(Date.now() / 1000) + 300;
  const url = cloudinary.utils.private_download_url(document.cloudinary.publicId, document.format, {
    resource_type: document.cloudinary.resourceType,
    type: document.cloudinary.deliveryType,
    expires_at: expiresAt,
    attachment: document.originalName,
  });
  return { url, expiresAt: new Date(expiresAt * 1000) };
}

export async function archiveDocument(id, user, context) {
  if (!hasPermission(user, PERMISSIONS.DOCUMENTS_ARCHIVE_SCOPED))
    throw new AppError('You cannot archive documents', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  const document = await Document.findOne({
    $and: [{ _id: id, archivedAt: null }, await documentScope(user)],
  });
  if (!document)
    throw new AppError('Document was not found', { statusCode: 404, code: 'DOCUMENT_NOT_FOUND' });
  const management =
    user.role === USER_ROLES.CEO ||
    (document.department && assignedDepartmentIds(user).includes(idOf(document.department)));
  if (!management && idOf(document.uploadedBy) !== idOf(user))
    throw new AppError('You cannot archive this document', {
      statusCode: 403,
      code: 'RESOURCE_ACCESS_DENIED',
    });
  document.archivedAt = new Date();
  document.archivedBy = user._id;
  await document.save();
  await recordAuditEvent({
    actor: user._id,
    action: 'document.archived',
    targetType: 'Document',
    targetId: document._id,
    ...context,
  });
}

export const documentInternals = { detectedFile, safeFilename };
