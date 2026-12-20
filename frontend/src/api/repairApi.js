/* Repair-guide endpoints (photo analysis, repair options, prices, costs, 3D geometry). */
import { request } from './http';

export const repairApi = {
  health: () => request('/health', { timeoutMs: 8000 }),

  /** Step 1: photo -> {success, analysis} */
  analyzeImage(blob, filename) {
    const form = new FormData();
    form.append('file', blob, filename || 'photo.jpg');
    return request('/api/analyze-image', { method: 'POST', form, timeoutMs: 90000 });
  },

  /** Step 2: analysis -> {success, repair_plan} */
  repairOptions: (analysis) =>
    request('/api/repair-options', { method: 'POST', json: analysis, timeoutMs: 120000 }),

  /** Step 3: repair plan -> {success, provider, price_type, research, sources, ...} */
  researchPrices: (repairPlan, location) =>
    request('/api/research-prices?location=' + encodeURIComponent((location || 'India').slice(0, 100)), {
      method: 'POST',
      json: repairPlan,
      timeoutMs: 150000,
    }),

  /** Step 4: materials with prices -> {success, cost_estimate} */
  calculateCost: (body) => request('/api/calculate-cost', { method: 'POST', json: body, timeoutMs: 30000 }),

  /** Step 5: analysis + repair plan -> {success, provider, geometry_plan} */
  generateGeometry: (analysis, repairPlan) =>
    request('/api/generate-geometry', {
      method: 'POST',
      json: { analysis, repair_plan: repairPlan },
      timeoutMs: 120000,
    }),

  /** English AI text -> Hindi, same order: {success, texts} */
  translate: (texts) =>
    request('/api/translate', { method: 'POST', json: { texts, target: 'hi' }, timeoutMs: 120000 }),

  validateGeometry: (plan) => request('/api/validate-geometry', { method: 'POST', json: plan, timeoutMs: 30000 }),
};
