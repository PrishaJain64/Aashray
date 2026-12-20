/*
 * One place that talks to the FastAPI backend.
 *
 * Requests are same-origin by default (FastAPI serves the built site, and Vite
 * proxies /api in development). To point the site at another server, set
 * VITE_API_BASE (for example in frontend/.env.local):
 *     VITE_API_BASE=http://127.0.0.1:8000
 *
 * Every failure is an ApiError with a `kind` the UI can turn into a friendly,
 * translated message:  'network' | 'timeout' | 'http' (then `status` is set).
 */

const BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '');

/** Full URL of an API path (used for <img src> of stored photos). */
export const apiUrl = (path) => BASE + path;

export class ApiError extends Error {
  constructor(kind, message, status = 0) {
    super(message || kind);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
  }
}

/* FastAPI sends {detail: "text"} or {detail: [{loc, msg}, ...]} (validation). */
function detailText(data) {
  if (!data || data.detail == null) return '';
  if (typeof data.detail === 'string') return data.detail;
  if (Array.isArray(data.detail)) {
    return data.detail
      .map((d) => {
        const where = (d.loc || []).filter((p) => p !== 'body').join('.');
        return (where ? where + ': ' : '') + (d.msg || '');
      })
      .join('; ');
  }
  return '';
}

/**
 * request('/api/...', { method, json, form, timeoutMs })
 * Resolves with the parsed JSON body. The login cookie is always sent.
 */
export async function request(path, { method = 'GET', json, form, timeoutMs = 120000 } = {}) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  const init = { method, credentials: 'include', signal: ctl.signal, headers: {} };

  if (json !== undefined) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(json);
  } else if (form) {
    init.body = form;
  }

  try {
    let res;
    try {
      res = await fetch(BASE + path, init);
    } catch (err) {
      throw new ApiError(err && err.name === 'AbortError' ? 'timeout' : 'network', String(err));
    }
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new ApiError('http', detailText(data) || res.statusText, res.status);
    return data;
  } finally {
    clearTimeout(timer);
  }
}
