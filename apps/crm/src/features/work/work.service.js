import { apiRequest } from '../../services/api-client.js';

function qs(values = {}) {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value !== '' && value !== undefined && value !== null) params.set(key, value);
  });
  return params.toString() ? `?${params}` : '';
}

export const leadsApi = {
  list: (query) => apiRequest(`/leads${qs(query)}`),
  get: (id) => apiRequest(`/leads/${id}`),
  create: (body) => apiRequest('/leads', { method: 'POST', body }),
  update: (id, body) => apiRequest(`/leads/${id}`, { method: 'PATCH', body }),
  archive: (id) => apiRequest(`/leads/${id}`, { method: 'DELETE' }),
  note: (id, content) => apiRequest(`/leads/${id}/notes`, { method: 'POST', body: { content } }),
  convert: (id, body) => apiRequest(`/leads/${id}/convert`, { method: 'POST', body }),
};
export const clientsApi = {
  list: (query) => apiRequest(`/clients${qs(query)}`),
  get: (id) => apiRequest(`/clients/${id}`),
  create: (body) => apiRequest('/clients', { method: 'POST', body }),
  update: (id, body) => apiRequest(`/clients/${id}`, { method: 'PATCH', body }),
  archive: (id) => apiRequest(`/clients/${id}`, { method: 'DELETE' }),
};
export const projectsApi = {
  list: (query) => apiRequest(`/projects${qs(query)}`),
  get: (id) => apiRequest(`/projects/${id}`),
  create: (body) => apiRequest('/projects', { method: 'POST', body }),
  update: (id, body) => apiRequest(`/projects/${id}`, { method: 'PATCH', body }),
  archive: (id) => apiRequest(`/projects/${id}`, { method: 'DELETE' }),
  addMilestone: (id, body) => apiRequest(`/projects/${id}/milestones`, { method: 'POST', body }),
  updateMilestone: (id, milestoneId, body) =>
    apiRequest(`/projects/${id}/milestones/${milestoneId}`, { method: 'PATCH', body }),
  contributions: (id, query) => apiRequest(`/projects/${id}/contributions${qs(query)}`),
  addContribution: (id, body) =>
    apiRequest(`/projects/${id}/contributions`, { method: 'POST', body }),
};
export const tasksApi = {
  list: (query) => apiRequest(`/tasks${qs(query)}`),
  get: (id) => apiRequest(`/tasks/${id}`),
  create: (body) => apiRequest('/tasks', { method: 'POST', body }),
  update: (id, body) => apiRequest(`/tasks/${id}`, { method: 'PATCH', body }),
  archive: (id) => apiRequest(`/tasks/${id}`, { method: 'DELETE' }),
  transition: (id, status, note) =>
    apiRequest(`/tasks/${id}/transition`, { method: 'POST', body: { status, note } }),
  comment: (id, content) =>
    apiRequest(`/tasks/${id}/comments`, { method: 'POST', body: { content } }),
  logTime: (id, body) => apiRequest(`/tasks/${id}/time`, { method: 'POST', body }),
};
