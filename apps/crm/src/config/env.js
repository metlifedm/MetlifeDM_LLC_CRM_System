const rawApiBaseUrl = import.meta.env.VITE_API_BASE_URL || '/api/v1';

if (!rawApiBaseUrl.startsWith('/') && !URL.canParse(rawApiBaseUrl)) {
  throw new Error('VITE_API_BASE_URL must be a root-relative path or a valid absolute URL.');
}

export const clientEnv = Object.freeze({
  appName: import.meta.env.VITE_APP_NAME || 'MetlifeDM CRM',
  apiBaseUrl: rawApiBaseUrl.replace(/\/$/, ''),
  isDevelopment: import.meta.env.DEV,
  isProduction: import.meta.env.PROD,
});
