// client/src/services/api.js
const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/+$/, '');

export function getStoredToken() {
  return localStorage.getItem('ar_token');
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem('ar_token', token);
  } else {
    localStorage.removeItem('ar_token');
  }
}

export async function apiRequest(path, { method = 'GET', body, token } = {}) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const headers = isFormData ? {} : { 'Content-Type': 'application/json' };

  const authToken = token || getStoredToken();
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const response = await fetch(`${API_BASE}${normalizedPath}`, {
    method,
    headers,
    body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
  });

  let payload;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok || !payload?.success) {
    const err = new Error(
      payload?.error?.message || `Request failed with status ${response.status}`
    );
    err.status = response.status;
    err.code = payload?.error?.code || 'API_ERROR';
    throw err;
  }

  return payload.data;
}