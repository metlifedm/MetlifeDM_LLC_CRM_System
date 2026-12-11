import {
  archiveEmployee,
  createEmployee,
  getEmployee,
  getEmployeeHistory,
  listEmployees,
  updateEmployee,
} from '../services/employee.service.js';
import { toPublicUser } from '../services/auth.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { getRequestContext } from '../utils/request-context.js';

export const listEmployeesController = asyncHandler(async (request, response) => {
  const result = await listEmployees(request.validatedQuery, request.user);
  response.status(200).json({ success: true, data: result });
});

export const getEmployeeController = asyncHandler(async (request, response) => {
  const employee = await getEmployee(request.params.employeeId, request.user);
  response.status(200).json({ success: true, data: { employee: toPublicUser(employee) } });
});

export const createEmployeeController = asyncHandler(async (request, response) => {
  const employee = await createEmployee(request.body, request.user, getRequestContext(request));
  response.status(201).json({ success: true, data: { employee } });
});

export const updateEmployeeController = asyncHandler(async (request, response) => {
  const employee = await updateEmployee(
    request.params.employeeId,
    request.body,
    request.user,
    getRequestContext(request),
  );
  response.status(200).json({ success: true, data: { employee } });
});

export const archiveEmployeeController = asyncHandler(async (request, response) => {
  await archiveEmployee(request.params.employeeId, request.user, getRequestContext(request));
  response.status(200).json({ success: true, data: { message: 'Employee archived successfully' } });
});

export const getEmployeeHistoryController = asyncHandler(async (request, response) => {
  const history = await getEmployeeHistory(request.params.employeeId, request.user);
  response.status(200).json({ success: true, data: { history } });
});
