# Zoo Ticketing — Web Frontend

Single-page app for the **ZooTicketing.API** (`http://localhost:5065/api`). No build step —
plain ES + React/htm over CDN, organized into small files.

## Roles
| Role | Capabilities |
|------|--------------|
| **Admin** | Analytics dashboard (revenue/sales/gate charts), manage ticket types, gates, sales control, create staff accounts |
| **Counter** | Issue tickets (with QR + print), scan QR at the gate (camera or manual) |
| **Customer** | Buy tickets online, download/print QR codes, view past orders |

Plus a dark/light toggle and an English/বাংলা toggle (top-right).

## Project layout
```
index.html              entry; loads CDNs + modules in dependency order
css/styles.css          custom styles + print rules + Bangla font
js/config.js            API base URL + load-protection tuning
js/i18n.js              English / Bangla strings, window.t()
js/store.js             auth + theme + language + toasts (pub/sub)
js/api.js               resilient API client (see "Handling load")
js/components.js        shared UI primitives + QR helpers
js/pages/login.js       login / customer self-registration
js/pages/shared.js      order form, ticket result, QR scanner
js/pages/admin.js       admin console + Chart.js analytics
js/pages/counter.js     counter workflows
js/pages/customer.js    customer workflows
js/app.js               navigation shell + role routing + render
deploy/                 nginx LB, Dockerfiles, compose, k8s + HPA
```

## Run locally
Serve the folder over HTTP (needed so the browser can load the JS modules and call the API):
```bash
cd ZooTicketingWeb
python3 -m http.server 5173
# open http://localhost:5173
```
Make sure the API allows CORS from this origin.

## Handling load (vacations & national events)
Two layers keep the platform up when traffic floods in:

**1. Client-side (`js/api.js`)** — every request goes through a wrapper that:
- times out and **retries** transient failures with exponential backoff + jitter (honours `Retry-After`);
- **caps concurrency** so one tab never floods the backend;
- **caches GETs** briefly and **de-duplicates** identical in-flight calls;
- trips a **circuit breaker** after repeated failures to fail fast and let the API recover.

**2. Infrastructure (`deploy/`)** — horizontal scaling + load balancing:
- `nginx.conf`: edge reverse proxy that **load-balances `/api` across all API replicas**
  (`least_conn`, keepalive), with gzip, per-IP **rate limiting**, a short **micro-cache**,
  and `proxy_cache_use_stale` to serve cached data while the backend recovers.
- `docker-compose.yml`: scale the API fleet on demand — `docker compose up --scale api=8`.
- `k8s/`: **HorizontalPodAutoscaler** auto-scales API pods (3→30) on CPU/memory and the
  web tier (2→10), ramping up fast for surges and cooling down slowly to avoid flapping.

### Deploy
```bash
# Docker (single host, manual scaling)
docker compose -f deploy/docker-compose.yml up --build --scale api=4

# Kubernetes (automatic scaling)
kubectl apply -f deploy/k8s/
```

## Notes
- The API exposes registration but no user-listing endpoint, so the admin "Employees" tab
  creates staff accounts; they then sign in with their own email/password.
- Order/ticket responses are rendered flexibly (array, `{tickets:[…]}`, or single ticket),
  so QR codes appear regardless of the exact DTO shape returned by `POST /orders`.
# ZooETicketingWeb
