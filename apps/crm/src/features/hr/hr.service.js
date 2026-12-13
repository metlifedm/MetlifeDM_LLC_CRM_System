import { apiRequest } from '../../services/api-client.js';

function qs(values = {}) {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value !== '' && value !== undefined && value !== null) params.set(key, value);
  });
  return params.toString() ? `?${params}` : '';
}

export const attendanceApi = {
  list: (query) => apiRequest(`/attendance${qs(query)}`),
  summary: (query) => apiRequest(`/attendance/summary${qs(query)}`),
  today: (schedule) => apiRequest(`/attendance/today${qs({ schedule })}`),
  checkIn: (schedule, note) =>
    apiRequest('/attendance/check-in', { method: 'POST', body: { schedule, note } }),
  checkOut: (note) => apiRequest('/attendance/check-out', { method: 'POST', body: { note } }),
  startInterval: () => apiRequest('/attendance/interval/start', { method: 'POST' }),
  endInterval: () => apiRequest('/attendance/interval/end', { method: 'POST' }),
  adjust: (id, body) => apiRequest(`/attendance/${id}`, { method: 'PATCH', body }),
  schedules: () => apiRequest('/attendance/settings/schedules'),
  createSchedule: (body) => apiRequest('/attendance/settings/schedules', { method: 'POST', body }),
  updateSchedule: (id, body) =>
    apiRequest(`/attendance/settings/schedules/${id}`, { method: 'PATCH', body }),
};

export const leaveApi = {
  list: (query) => apiRequest(`/leave${qs(query)}`),
  create: (body) => apiRequest('/leave', { method: 'POST', body }),
  categories: () => apiRequest('/leave/categories'),
  createCategory: (body) => apiRequest('/leave/categories', { method: 'POST', body }),
  updateCategory: (id, body) => apiRequest(`/leave/categories/${id}`, { method: 'PATCH', body }),
  balances: (query) => apiRequest(`/leave/balances${qs(query)}`),
  adjustBalance: (body) => apiRequest('/leave/balances', { method: 'PATCH', body }),
  review: (id, decision, note) =>
    apiRequest(`/leave/${id}/review`, { method: 'POST', body: { decision, note } }),
  cancel: (id, reason) => apiRequest(`/leave/${id}/cancel`, { method: 'POST', body: { reason } }),
};
