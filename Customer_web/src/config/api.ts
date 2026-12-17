// Use the local API while developing, while keeping the production API as the deploy default.
const DEFAULT_API_BASE_URL = import.meta.env.DEV
  ? 'http://localhost:5000/api/v1'
  : 'https://crm-ai-blue.vercel.app/api/v1';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL;

export const API_HEADERS = {
  'Content-Type': 'application/json',
  Accept: 'application/json',
};
