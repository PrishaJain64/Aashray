/*
 * AashrayAPI - the only module that talks to the FastAPI backend.
 *
 * Every function returns a Promise of the parsed JSON body and rejects with an
 * ApiError (kind: 'network' | 'timeout' | 'http') the UI can turn into a
 * friendly, translated message.
 *
 * Same-origin by default. To run the pages from another server (for example
 * VS Code Live Server) set, before this script loads:
 *     <script>window.AASHRAY_API_BASE = 'http://127.0.0.1:8000'</script>
 */
(function () {
  'use strict';

  var BASE = (window.AASHRAY_API_BASE || '').replace(/\/$/, '');

  function ApiError(kind, message, status) {
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status || 0;
    this.message = message || kind;
  }
  ApiError.prototype = Object.create(Error.prototype);

  /* FastAPI sends {detail: "text"} or {detail: [{loc, msg}, ...]} (validation). */
  function detailText(data) {
    if (!data || data.detail == null) return '';
    if (typeof data.detail === 'string') return data.detail;
    if (Array.isArray(data.detail)) {
      return data.detail.map(function (d) {
        var where = (d.loc || []).filter(function (p) { return p !== 'body'; }).join('.');
        return (where ? where + ': ' : '') + (d.msg || '');
      }).join('; ');
    }
    return '';
  }

  function request(path, options, timeoutMs) {
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, timeoutMs || 120000);
    options = options || {};
    options.signal = ctl.signal;

    return fetch(BASE + path, options).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (data) {
        if (!res.ok) throw new ApiError('http', detailText(data) || res.statusText, res.status);
        return data;
      });
    }, function (err) {
      throw new ApiError(err && err.name === 'AbortError' ? 'timeout' : 'network', String(err));
    }).then(function (data) { clearTimeout(timer); return data; },
            function (err) { clearTimeout(timer); throw err; });
  }

  function postJson(path, body, timeoutMs) {
    return request(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }, timeoutMs);
  }

  window.AashrayAPI = {
    ApiError: ApiError,

    health: function () { return request('/health', {}, 8000); },

    /** Step 1: photo -> {success, analysis} */
    analyzeImage: function (blob, filename) {
      var form = new FormData();
      form.append('file', blob, filename || 'photo.jpg');
      return request('/api/analyze-image', { method: 'POST', body: form }, 90000);
    },

    /** Step 2: analysis -> {success, repair_plan} */
    repairOptions: function (analysis) {
      return postJson('/api/repair-options', analysis, 120000);
    },

    /** Step 3: repair plan -> {success, provider, price_type, research, sources, ...} */
    researchPrices: function (repairPlan, location) {
      var q = '?location=' + encodeURIComponent((location || 'India').slice(0, 100));
      return postJson('/api/research-prices' + q, repairPlan, 150000);
    },

    /** Step 4: materials with prices -> {success, cost_estimate} */
    calculateCost: function (request_) {
      return postJson('/api/calculate-cost', request_, 30000);
    },

    /** Step 5: analysis + repair plan -> {success, provider, geometry_plan} */
    generateGeometry: function (analysis, repairPlan) {
      return postJson('/api/generate-geometry', { analysis: analysis, repair_plan: repairPlan }, 120000);
    },

    validateGeometry: function (plan) {
      return postJson('/api/validate-geometry', plan, 30000);
    }
  };
})();
