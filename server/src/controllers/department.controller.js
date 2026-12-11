import {
  archiveDepartment,
  createDepartment,
  createDesignation,
  getDepartment,
  listDepartments,
  listDesignations,
  updateDepartment,
  updateDesignation,
} from '../services/department.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { getRequestContext } from '../utils/request-context.js';

export const listDepartmentsController = asyncHandler(async (request, response) => {
  const departments = await listDepartments(request.validatedQuery, request.user);
  response.status(200).json({ success: true, data: { departments } });
});

export const getDepartmentController = asyncHandler(async (request, response) => {
  const department = await getDepartment(request.params.departmentId, request.user);
  response.status(200).json({ success: true, data: { department } });
});

export const createDepartmentController = asyncHandler(async (request, response) => {
  const department = await createDepartment(request.body, request.user, getRequestContext(request));
  response.status(201).json({ success: true, data: { department } });
});

export const updateDepartmentController = asyncHandler(async (request, response) => {
  const department = await updateDepartment(
    request.params.departmentId,
    request.body,
    request.user,
    getRequestContext(request),
  );
  response.status(200).json({ success: true, data: { department } });
});

export const archiveDepartmentController = asyncHandler(async (request, response) => {
  await archiveDepartment(request.params.departmentId, request.user, getRequestContext(request));
  response
    .status(200)
    .json({ success: true, data: { message: 'Department archived successfully' } });
});

export const listDesignationsController = asyncHandler(async (request, response) => {
  const designations = await listDesignations(request.params.departmentId, request.user);
  response.status(200).json({ success: true, data: { designations } });
});

export const createDesignationController = asyncHandler(async (request, response) => {
  const designation = await createDesignation(
    request.params.departmentId,
    request.body,
    request.user,
    getRequestContext(request),
  );
  response.status(201).json({ success: true, data: { designation } });
});

export const updateDesignationController = asyncHandler(async (request, response) => {
  const designation = await updateDesignation(
    request.params.designationId,
    request.body,
    request.user,
    getRequestContext(request),
  );
  response.status(200).json({ success: true, data: { designation } });
});
