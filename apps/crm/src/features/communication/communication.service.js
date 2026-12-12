import { apiRequest } from '../../services/api-client.js';

function qs(values = {}) {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value !== '' && value !== undefined && value !== null) params.set(key, value);
  });
  return params.toString() ? `?${params}` : '';
}

export const communicationApi = {
  people: (query) => apiRequest(`/communication/people${qs(query)}`),
  conversations: () => apiRequest('/communication/conversations'),
  createConversation: (body) =>
    apiRequest('/communication/conversations', { method: 'POST', body }),
  messages: (conversationId, query) =>
    apiRequest(`/communication/conversations/${conversationId}/messages${qs(query)}`),
  sendMessage: (conversationId, body) =>
    apiRequest(`/communication/conversations/${conversationId}/messages`, {
      method: 'POST',
      body,
    }),
  readConversation: (conversationId) =>
    apiRequest(`/communication/conversations/${conversationId}/read`, { method: 'POST' }),
  editMessage: (messageId, body) =>
    apiRequest(`/communication/messages/${messageId}`, { method: 'PATCH', body: { body } }),
  deleteMessage: (messageId) =>
    apiRequest(`/communication/messages/${messageId}`, { method: 'DELETE' }),
  announcements: () => apiRequest('/communication/announcements'),
  createAnnouncement: (body) =>
    apiRequest('/communication/announcements', { method: 'POST', body }),
  readAnnouncement: (id) =>
    apiRequest(`/communication/announcements/${id}/read`, { method: 'POST' }),
  archiveAnnouncement: (id) =>
    apiRequest(`/communication/announcements/${id}`, { method: 'DELETE' }),
};

export const notificationsApi = {
  list: (query) => apiRequest(`/notifications${qs(query)}`),
  read: (id) => apiRequest(`/notifications/${id}/read`, { method: 'PATCH' }),
  readSection: (section) =>
    apiRequest(`/notifications/sections/${encodeURIComponent(section)}/read`, { method: 'PATCH' }),
  readAll: () => apiRequest('/notifications/read-all', { method: 'POST' }),
  preferences: () => apiRequest('/notifications/preferences/me'),
  updatePreferences: (body) =>
    apiRequest('/notifications/preferences/me', { method: 'PATCH', body }),
};
