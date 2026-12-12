import { PERMISSIONS } from '../constants/auth.constants.js';
import { PAYROLL_STATUSES } from '../constants/finance.constants.js';
import { assignedDepartmentIds, idOf } from './organization-access.service.js';
import { hasPermission } from './permission.service.js';

export function invoiceScope(user) {
  if (hasPermission(user, PERMISSIONS.INVOICES_READ_ANY)) return {};
  if (hasPermission(user, PERMISSIONS.INVOICES_READ_DEPARTMENT))
    return { department: { $in: assignedDepartmentIds(user) } };
  return { _id: null };
}

export function expenseScope(user) {
  if (hasPermission(user, PERMISSIONS.EXPENSES_READ_ANY)) return {};
  if (hasPermission(user, PERMISSIONS.EXPENSES_READ_DEPARTMENT))
    return {
      $or: [{ submittedBy: user._id }, { department: { $in: assignedDepartmentIds(user) } }],
    };
  if (hasPermission(user, PERMISSIONS.EXPENSES_READ_SELF)) return { submittedBy: user._id };
  return { _id: null };
}

export function payrollScope(user) {
  if (hasPermission(user, PERMISSIONS.PAYROLL_MANAGE)) return {};
  if (hasPermission(user, PERMISSIONS.PAYROLL_READ_SELF))
    return {
      employee: user._id,
      status: { $in: [PAYROLL_STATUSES.APPROVED, PAYROLL_STATUSES.PAID] },
    };
  return { _id: null };
}

export function canManageFinanceDepartment(user, department) {
  if (hasPermission(user, PERMISSIONS.INVOICES_READ_ANY)) return true;
  return assignedDepartmentIds(user).includes(idOf(department));
}

export function reportEmployeeScope(user) {
  if (hasPermission(user, PERMISSIONS.REPORTS_READ_ANY)) return {};
  if (hasPermission(user, PERMISSIONS.REPORTS_READ_DEPARTMENT))
    return { department: { $in: assignedDepartmentIds(user) } };
  return { _id: user._id };
}
