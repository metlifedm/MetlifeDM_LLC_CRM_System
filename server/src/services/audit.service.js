import { logger } from '../config/logger.js';
import { AuditLog } from '../models/audit-log.model.js';

export async function recordAuditEvent(event) {
  try {
    await AuditLog.create(event);
  } catch (error) {
    logger.error({ err: error, action: event.action }, 'Failed to persist audit event');
  }
}
