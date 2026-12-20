/* Photo-history endpoints (see backend/app/routes/history.py). All need a signed-in person. */
import { request, apiUrl } from './http';

const SHORT = 20000;

export const historyApi = {
  /** {items: [{id, created_at, housing_type, problem_count, top_severity, problems, assessment}]}, newest first */
  list: () => request('/api/history', { timeoutMs: SHORT }),

  /** {item: {..., details: {analysis, plan, prices, costs, geometry}}} */
  get: (id) => request('/api/history/' + encodeURIComponent(id), { timeoutMs: SHORT }),

  /** Save a photo (Blob) with whatever results exist so far -> {item: {id, ...}} */
  create(blob, details) {
    const form = new FormData();
    form.append('file', blob, 'photo.jpg');
    form.append('data', JSON.stringify(details || {}));
    return request('/api/history', { method: 'POST', form, timeoutMs: 60000 });
  },

  /** Replace the saved details of an entry (the photo stays). */
  update: (id, details) =>
    request('/api/history/' + encodeURIComponent(id), { method: 'PUT', json: details, timeoutMs: 60000 }),

  remove: (id) => request('/api/history/' + encodeURIComponent(id), { method: 'DELETE', timeoutMs: SHORT }),

  /** URL for <img src>; the login cookie authorises it. */
  imageUrl: (id) => apiUrl('/api/history/' + encodeURIComponent(id) + '/image'),
};
