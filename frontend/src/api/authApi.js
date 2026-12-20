/* Account endpoints (see backend/app/routes/auth.py). */
import { request } from './http';

const SHORT = 20000;

export const authApi = {
  /** {user: {name, email} | null} - being logged out is not an error. */
  me: () => request('/api/auth/me', { timeoutMs: SHORT }),

  /** {google_client_id} (the id is public). */
  config: () => request('/api/auth/config', { timeoutMs: SHORT }),

  register: (name, email, password) =>
    request('/api/auth/register', { method: 'POST', json: { name, email, password }, timeoutMs: SHORT }),

  login: (email, password) =>
    request('/api/auth/login', { method: 'POST', json: { email, password }, timeoutMs: SHORT }),

  /** `credential` is the Google ID token from "Continue with Google". */
  google: (credential) =>
    request('/api/auth/google', { method: 'POST', json: { credential }, timeoutMs: SHORT }),

  forgot: (email) =>
    request('/api/auth/forgot-password', { method: 'POST', json: { email }, timeoutMs: SHORT }),

  reset: (email, token, password) =>
    request('/api/auth/reset-password', { method: 'POST', json: { email, token, password }, timeoutMs: SHORT }),

  logout: () => request('/api/auth/logout', { method: 'POST', timeoutMs: SHORT }),
};
