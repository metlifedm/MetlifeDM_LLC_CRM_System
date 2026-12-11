import { apiRequest } from '../../services/api-client.js';

export function getDashboard() {
  return apiRequest('/dashboard');
}
