/* Resilient API client.
 * Features that keep the UI alive under heavy (holiday / event) traffic:
 *   - per-request timeout via AbortController
 *   - automatic retry with exponential backoff + jitter for 5xx / 429 / network errors
 *   - Retry-After header is honoured
 *   - concurrency limiter so the browser never floods the backend
 *   - short-lived GET cache + in-flight de-duplication (many widgets, one network call)
 *   - circuit breaker: after repeated failures we fail fast for a cooldown window
 */
window.API = (function () {
  const C = window.CONFIG;

  // ---- concurrency limiter ----
  let active = 0;
  const waitQ = [];
  function schedule(task) {
    return new Promise((resolve, reject) => {
      waitQ.push({ task, resolve, reject });
      pump();
    });
  }
  function pump() {
    while (active < C.MAX_CONCURRENT && waitQ.length) {
      const { task, resolve, reject } = waitQ.shift();
      active++;
      task().then(resolve, reject).finally(() => { active--; pump(); });
    }
  }

  // ---- circuit breaker ----
  let failures = 0, openUntil = 0;
  const cbOpen = () => Date.now() < openUntil;
  const cbOk = () => { failures = 0; openUntil = 0; };
  const cbFail = () => { if (++failures >= C.CB_THRESHOLD) { openUntil = Date.now() + C.CB_COOLDOWN; failures = 0; } };

  // ---- cache + de-dupe ----
  const cache = new Map();
  const inflight = new Map();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function raw(method, path, { body, params, signal } = {}) {
    let url = C.API_BASE + path;
    if (params) {
      const q = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') q.append(k, v); });
      const s = q.toString();
      if (s) url += '?' + s;
    }
    const headers = {};
    const tok = window.Store.get().token;
    if (tok) headers['Authorization'] = 'Bearer ' + tok;
    let payload;
    if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }

    const res = await fetch(url, { method, headers, body: payload, signal });
    const text = await res.text();
    let data;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }

    if (!res.ok) {
      const err = new Error(typeof data === 'string' && data ? data : (data && data.message) || ('HTTP ' + res.status));
      err.status = res.status;
      err.retryAfter = res.headers.get('Retry-After');
      throw err;
    }
    return data;
  }

  async function request(method, path, opts = {}) {
    const isGet = method === 'GET';
    const key = method + ' ' + path + JSON.stringify(opts.params || {});

    if (isGet && opts.cache !== false) {
      const c = cache.get(key);
      if (c && Date.now() - c.t < (opts.ttl || C.CACHE_TTL)) return c.v;
      if (inflight.has(key)) return inflight.get(key);
    }
    if (cbOpen()) throw new Error(window.t('errBusy'));

    const exec = async () => {
      let lastErr;
      for (let attempt = 0; attempt <= C.MAX_RETRIES; attempt++) {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), opts.timeout || C.REQUEST_TIMEOUT);
        try {
          const v = await raw(method, path, { ...opts, signal: ctrl.signal });
          clearTimeout(timer);
          cbOk();
          return v;
        } catch (e) {
          clearTimeout(timer);
          lastErr = e;
          const status = e.status;
          const transient = e.name === 'AbortError' || status === undefined || status >= 500 || status === 429;
          if (!transient || attempt === C.MAX_RETRIES) {
            if (status === undefined || status >= 500) cbFail();
            throw e;
          }
          let delay = e.retryAfter ? Number(e.retryAfter) * 1000 : Math.min(8000, 2 ** attempt * 300);
          delay += Math.random() * 250; // jitter avoids thundering-herd retries
          await sleep(delay);
        }
      }
      throw lastErr;
    };

    const p = schedule(exec);
    if (isGet && opts.cache !== false) {
      inflight.set(key, p);
      p.then((v) => cache.set(key, { t: Date.now(), v })).catch(() => {}).finally(() => inflight.delete(key));
    }
    return p;
  }

  function invalidate(fragment) {
    for (const k of [...cache.keys()]) if (k.includes(fragment)) cache.delete(k);
  }

  // mutate helper: run request then clear related cache entries
  const mut = (method, path, body, ...inv) =>
    request(method, path, { body, cache: false }).then((r) => { inv.forEach(invalidate); return r; });

  return {
    request, invalidate,

    // Auth
    login: (b) => request('POST', '/auth/login', { body: b, cache: false }),
    register: (b) => request('POST', '/auth/register', { body: b, cache: false }),
    findByContact: (query) => request('GET', '/auth/find', { params: { query }, cache: false }),

    // Ticket types
    ticketTypes: () => request('GET', '/ticket-types'),
    createTicketType: (b) => mut('POST', '/ticket-types', b, '/ticket-types'),
    updateTicketType: (id, b) => mut('PUT', `/ticket-types/${id}`, b, '/ticket-types'),
    deleteTicketType: (id) => mut('DELETE', `/ticket-types/${id}`, undefined, '/ticket-types'),

    // Gates
    gates: () => request('GET', '/gates'),
    createGate: (b) => mut('POST', '/gates', b, '/gates'),
    updateGate: (id, b) => mut('PUT', `/gates/${id}`, b, '/gates'),
    toggleGate: (id, isActive) => mut('PATCH', `/gates/${id}/status`, isActive, '/gates'),
    deleteGate: (id) => mut('DELETE', `/gates/${id}`, undefined, '/gates'),

    // Sales control
    salesControl: () => request('GET', '/sales-control'),
    todayCapacity: () => request('GET', '/sales-control/today/capacity', { ttl: 5000 }),
    salesByDate: (date) => request('GET', `/sales-control/${date}`, { cache: false }),
    upsertSalesControl: (b) => mut('POST', '/sales-control', b, '/sales-control'),
    toggleSales: (date, open) => mut('PATCH', `/sales-control/${date}/toggle`, open, '/sales-control'),

    // Orders & tickets
    orders: () => request('GET', '/orders', { ttl: 8000 }),
    ordersByUser: (uid) => request('GET', `/orders/user/${uid}`, { cache: false }),
    order: (id) => request('GET', `/orders/${id}`, { cache: false }),
    createOrder: (b) => mut('POST', '/orders', b, '/orders', '/analytics', '/sales-control'),
    ticket: (id) => request('GET', `/orders/tickets/${id}`),
    ticketByToken: (token) => request('GET', `/orders/tickets/token/${token}`, { cache: false }),
    cancelTicket: (id) => mut('DELETE', `/orders/tickets/${id}`, undefined, '/orders'),

    // Scan
    scan: (b) => request('POST', '/scan', { body: b, cache: false }),
    scanActivity: (date) => request('GET', '/scan/activity', { params: { date }, ttl: 8000 }),

    // Analytics
    analyticsSales: (from, to) => request('GET', '/analytics/sales', { params: { from, to }, ttl: 20000 }),
    analyticsGates: (date) => request('GET', '/analytics/gates', { params: { date }, ttl: 20000 }),
    analyticsCapacity: (date) => request('GET', '/analytics/capacity', { params: { date }, cache: false }),
  };
})();
