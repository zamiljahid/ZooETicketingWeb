<div align="center">

# 🦁 ZooTicketingWeb

**A blazing-fast, high-concurrency e-ticketing platform built for modern zoological parks.**

<p align="center">
  <a href="#tech-stack">
    <img src="https://img.shields.io/badge/react-%2320232a.svg?style=for-the-badge&logo=react&logoColor=%2361DAFB" alt="React" />
  </a>
  <a href="#tech-stack">
    <img src="https://img.shields.io/badge/tailwindcss-%2338B2AC.svg?style=for-the-badge&logo=tailwind-css&logoColor=white" alt="TailwindCSS" />
  </a>
  <a href="#tech-stack">
    <img src="https://img.shields.io/badge/javascript-%23323330.svg?style=for-the-badge&logo=javascript&logoColor=%23F7DF1E" alt="JavaScript" />
  </a>
  <a href="#tech-stack">
    <img src="https://img.shields.io/badge/.NET-%235C2D91.svg?style=for-the-badge&logo=dotnet&logoColor=white" alt=".NET 8" />
  </a>
  <a href="#tech-stack">
    <img src="https://img.shields.io/badge/docker-%230db7ed.svg?style=for-the-badge&logo=docker&logoColor=white" alt="Docker" />
  </a>
  <a href="#tech-stack">
    <img src="https://img.shields.io/badge/kubernetes-%23326ce5.svg?style=for-the-badge&logo=kubernetes&logoColor=white" alt="Kubernetes" />
  </a>
</p>

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](https://opensource.org/licenses/MIT)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg?style=flat-square)](http://makeapullrequest.com)

</div>

---

## ✨ Features

- **🛡️ Role-Based Access Control (RBAC):** Dedicated workflows for **Admins** (Analytics & Management), **Counters** (Ticket Issuance & Gate Scanning), and **Customers** (Online Purchases).
- **🚀 High-Concurrency Resilience:** Custom built resilient API client featuring exponential backoff, jitter, concurrency limits, and a robust circuit breaker to handle extreme traffic surges.
- **📊 Real-Time Analytics Dashboard:** Gorgeous admin dashboards utilizing `Chart.js` for monitoring revenue, sales, and gate entry metrics.
- **📷 Smart QR Ticket System:** Native integration with `html5-qrcode` and `qrcode-generator` for seamless ticket generation, printing, and scanning at entry gates.
- **🌗 Beautiful UI & Accessibility:** Smooth Dark/Light mode transitions combined with flawless English and Bengali (বাংলা) localization.
- **⚡ Zero Build-Step Architecture:** Pure ES Modules + React/htm over CDN. Lightning fast to load, incredibly simple to maintain.

## 🏗️ System Architecture

Our platform utilizes an edge-cached proxy with a horizontally scaling backend to ensure 100% uptime even during the highest visitor surges (e.g., national holidays).

```mermaid
graph TD
    classDef edge fill:#f9f9f9,stroke:#333,stroke-width:2px;
    classDef client fill:#e1f5fe,stroke:#0288d1,stroke-width:2px;
    classDef backend fill:#e8f5e9,stroke:#388e3c,stroke-width:2px;
    classDef db fill:#fff3e0,stroke:#f57c00,stroke-width:2px;

    User([🧑‍💻 Visitor / Zoo Staff]) -->|HTTPS Request| LB{Nginx Edge LB & Proxy}
    
    subgraph Frontend [Web Application UI]
        LB -->|Serves Static Files| SPA[index.html & CDN Modules]:::client
        SPA -->|htm/React| UI[Tailwind UI Components]:::client
        UI -->|Resilient Fetch| APIClient[[API Wrapper\nCircuit Breaker + Retry]]:::client
    end
    
    subgraph Backend [High Availability Infrastructure]
        APIClient -->|REST API Calls| LB:::edge
        LB -->|Rate Limited / Micro-Cache| API1(.NET API Replica 1):::backend
        LB -->|Least Conn Load Balancing| API2(.NET API Replica 2):::backend
        LB -->|Gzip & Failover| APIN(.NET API Replica N):::backend
        
        API1 --> DB[(PostgreSQL / SQL Server)]:::db
        API2 --> DB
        APIN --> DB
    end
```

---

## 🚀 Getting Started

### ☑️ Prerequisites

Before you begin, ensure you have the following installed:
- [x] **Python 3.x** (for local development server)
- [x] **.NET 8 SDK** (for running the backend API)
- [x] **Docker & Docker Compose** (for production deployments)

### 💻 Local Development

You can run the web client locally without any complex build tools. Just serve the directory!

```bash
# 1. Clone the repository
git clone https://github.com/yourusername/ZooTicketingWeb.git
cd ZooTicketingWeb

# 2. Start a simple local HTTP server
python3 -m http.server 5173

# 3. Access the application in your browser
open http://localhost:5173
```

> **Note:** Ensure that the `.NET API` backend is running on `http://localhost:5065` and configured to allow CORS from `http://localhost:5173`.

---

## 💻 Usage & Configuration

Configuration is extremely straightforward. The API handles heavy lifting while the client provides a smooth UX.

| ⚙️ Configuration Area | 📄 File / Directory | 📝 Description |
| :--- | :--- | :--- |
| **Client API Configuration** | `js/config.js` | Update the `API_BASE` URL and load-protection tuning parameters. |
| **Nginx Edge Proxy** | `deploy/nginx.conf` | Configure load-balancing (`least_conn`), micro-caching, rate-limiting, and stale cache delivery. |
| **Docker Compose** | `deploy/docker-compose.yml` | Command to scale up: `docker compose up --scale api=8` |
| **Kubernetes Autoscaling** | `deploy/k8s/` | Contains the `HorizontalPodAutoscaler` rules (CPU/Memory scaling). |

### 🔧 Tuning Client Resilience
Modify `js/config.js` to adjust circuit breaker thresholds and retry logic:
```javascript
window.CONFIG = {
  API_BASE: `http://localhost:5065/api`,
  REQUEST_TIMEOUT: 12000,   // abort after 12s
  MAX_RETRIES: 3,           // retries for 5xx/429
  MAX_CONCURRENT: 6,        // throttle simultaneous requests
  CB_THRESHOLD: 5,          // failures before breaker opens
};
```

---

## 🛠️ Tech Stack & Tools

### 🎨 Frontend
- **React 18** (No-build via CDN)
- **htm** (Hyperscript Tagged Markup)
- **Tailwind CSS** (Utility-first styling for rapid UI development)
- **Chart.js** (Beautiful data visualization)
- **html5-qrcode** (Native camera scanning integration)

### ⚙️ Backend & Infrastructure
- **.NET 8 C# Web API** (High performance backend)
- **Nginx** (Reverse Proxy, Load Balancer, and Caching Layer)
- **Docker** (Containerization for consistent environments)
- **Kubernetes (K8s)** (Orchestration & Horizontal Pod Autoscaling)
