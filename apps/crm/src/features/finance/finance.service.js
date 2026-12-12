import { apiDownload, apiRequest } from '../../services/api-client.js';

function qs(values = {}) {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value !== '' && value !== undefined && value !== null) params.set(key, value);
  });
  return params.toString() ? `?${params}` : '';
}

export function saveBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export const financeApi = {
  invoices: (query) => apiRequest(`/finance/invoices${qs(query)}`),
  createInvoice: (body) => apiRequest('/finance/invoices', { method: 'POST', body }),
  issueInvoice: (id) => apiRequest(`/finance/invoices/${id}/issue`, { method: 'POST' }),
  invoicePdf: (id) => apiDownload(`/finance/invoices/${id}/pdf`),
  recordPayment: (id, body) =>
    apiRequest(`/finance/invoices/${id}/payments`, { method: 'POST', body }),
  expenses: (query) => apiRequest(`/finance/expenses${qs(query)}`),
  createExpense: (body) => apiRequest('/finance/expenses', { method: 'POST', body }),
  reviewExpense: (id, body) =>
    apiRequest(`/finance/expenses/${id}/review`, { method: 'POST', body }),
  payroll: (query) => apiRequest(`/finance/payroll${qs(query)}`),
  createPayroll: (body) => apiRequest('/finance/payroll', { method: 'POST', body }),
  updatePayroll: (id, status) =>
    apiRequest(`/finance/payroll/${id}/status`, { method: 'PATCH', body: { status } }),
  payslipPdf: (id) => apiDownload(`/finance/payroll/${id}/pdf`),
};

export const documentsApi = {
  list: (query) => apiRequest(`/documents${qs(query)}`),
  upload: (file, metadata) =>
    apiRequest(`/documents/upload${qs(metadata)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-File-Name': encodeURIComponent(file.name),
      },
      body: file,
    }),
  download: (id) => apiRequest(`/documents/${id}/download`),
  archive: (id) => apiRequest(`/documents/${id}`, { method: 'DELETE' }),
};

export const reportsApi = {
  get: (type, query) => apiRequest(`/reports/${type}${qs(query)}`),
  download: (type, format, query) => apiDownload(`/reports/${type}/export.${format}${qs(query)}`),
};
