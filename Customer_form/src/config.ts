export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? 'http://localhost:5000/api/v1' : 'https://crm-ai-blue.vercel.app/api/v1');

export const PUBLIC_TENANT_SLUG = import.meta.env.VITE_PUBLIC_TENANT_SLUG || 'xyz-company-92032';
