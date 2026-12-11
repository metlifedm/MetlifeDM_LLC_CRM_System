import { apiRequest } from '../../services/api-client.js';

function queryString(values) {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') params.set(key, value);
  });
  const query = params.toString();
  return query ? `?${query}` : '';
}

export const employeesApi = {
  list: (filters = {}) => apiRequest(`/employees${queryString(filters)}`),
  get: (id) => apiRequest(`/employees/${id}`),
  create: (body) => apiRequest('/employees', { method: 'POST', body }),
  update: (id, body) => apiRequest(`/employees/${id}`, { method: 'PATCH', body }),
  archive: (id) => apiRequest(`/employees/${id}`, { method: 'DELETE' }),
  history: (id) => apiRequest(`/employees/${id}/history`),
};

export const departmentsApi = {
  list: (filters = {}) => apiRequest(`/departments${queryString(filters)}`),
  get: (id) => apiRequest(`/departments/${id}`),
  create: (body) => apiRequest('/departments', { method: 'POST', body }),
  update: (id, body) => apiRequest(`/departments/${id}`, { method: 'PATCH', body }),
  archive: (id) => apiRequest(`/departments/${id}`, { method: 'DELETE' }),
  designations: (id) => apiRequest(`/departments/${id}/designations`),
  createDesignation: (id, body) =>
    apiRequest(`/departments/${id}/designations`, { method: 'POST', body }),
  updateDesignation: (id, body) =>
    apiRequest(`/departments/designations/${id}`, { method: 'PATCH', body }),
};

export const teamsApi = {
  list: (filters = {}) => apiRequest(`/teams${queryString(filters)}`),
  get: (id) => apiRequest(`/teams/${id}`),
  create: (body) => apiRequest('/teams', { method: 'POST', body }),
  update: (id, body) => apiRequest(`/teams/${id}`, { method: 'PATCH', body }),
  archive: (id) => apiRequest(`/teams/${id}`, { method: 'DELETE' }),
  addMembers: (id, body) => apiRequest(`/teams/${id}/members`, { method: 'POST', body }),
  removeMember: (id, employeeId) =>
    apiRequest(`/teams/${id}/members/${employeeId}`, { method: 'DELETE' }),
};
