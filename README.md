<div align="center">

# 🦁 Zoo Ticketing Web

**A blazing-fast, robust, and massively scalable e-ticketing platform for modern zoological parks.**

<p align="center">
  <img src="https://img.shields.io/badge/react-%2320232a.svg?style=for-the-badge&logo=react&logoColor=%2361DAFB" alt="React" />
  <img src="https://img.shields.io/badge/tailwindcss-%2338B2AC.svg?style=for-the-badge&logo=tailwind-css&logoColor=white" alt="TailwindCSS" />
  <img src="https://img.shields.io/badge/javascript-%23323330.svg?style=for-the-badge&logo=javascript&logoColor=%23F7DF1E" alt="JavaScript" />
  <img src="https://img.shields.io/badge/docker-%230db7ed.svg?style=for-the-badge&logo=docker&logoColor=white" alt="Docker" />
  <img src="https://img.shields.io/badge/kubernetes-%23326ce5.svg?style=for-the-badge&logo=kubernetes&logoColor=white" alt="Kubernetes" />
</p>

</div>

---

## ✨ Features

- **🛡️ Role-Based Access Control:** Dedicated workflows for **Admins** (Analytics & Management), **Counters** (Ticket Issuance & Gate Scanning), and **Customers** (Online Purchases).
- **🚀 High-Concurrency Resilience:** Custom built resilient API client (`js/api.js`) featuring exponential backoff, jitter, concurrency limits, and a robust circuit breaker to handle extreme traffic surges (vacations/national events).
- **📊 Real-Time Analytics Dashboard:** Gorgeous admin dashboards utilizing `Chart.js` for monitoring revenue, sales, and gate entry metrics.
- **📷 Smart QR Ticket System:** Native integration with `html5-qrcode` and `qrcode-generator` for seamless ticket generation, printing, and scanning at entry gates.
- **🌗 Beautiful UI & Accessibility:** Smooth Dark/Light mode transitions combined with flawless English and Bengali (বাংলা) localization.
- **⚡ Zero Build-Step Architecture:** Pure ES Modules + React/htm over CDN. Lightning fast to load, incredibly simple to maintain.

<br>

## 📸 Visual Preview / Demo

> **Note:** Replace these placeholders with actual screenshots or animated GIFs of the application.

<div align="center">
  <details>
    <summary><b>Click to expand and view the UI Mockups</b></summary>
    <br>
    <img src="https://placehold.co/800x400/1e293b/ffffff?text=Admin+Analytics+Dashboard+Demo" alt="Admin Dashboard" width="800"/>
    <br><br>
    <img src="https://placehold.co/800x400/1e293b/ffffff?text=QR+Code+Ticket+Scanning+Demo" alt="Ticket Scanning" width="800"/>
  </details>
</div>

<br>

## 🏗️ System Architecture

Our platform utilizes an edge-cached proxy with a horizontally scaling backend to ensure 100% uptime even during the highest visitor surges. 

```mermaid
flowchart LR
    User([🧑‍💻 Visitor / Zoo Staff]) -->|HTTPS Request| LB{Nginx Edge LB & Proxy}
    
    subgraph Frontend [Web Application UI]
        direction TB
        LB -->|Serves Static Files| SPA[index.html & CDN Modules]
        SPA -->|htm/React| UI[Tailwind UI Components]
        UI -->|Resilient Fetch| APIClient[[js/api.js API Wrapper\nCircuit Breaker + Retry]]
    end
    
    subgraph Backend [High Availability Infrastructure]
        direction TB
        APIClient -->|REST API Calls| LB
        LB -->|Rate Limited / Micro-Cache| API1(API Replica 1)
        LB -->|Least Conn Load Balancing| API2(API Replica 2)
        LB -->|Gzip & Failover| APIN(API Replica N)
        API1 -.->|Managed By| K8S[(K8s HPA / Docker Compose)]
    end
```

<br>

## 🚀 Getting Started

### ☑️ Prerequisites
- Python 3.x (for local development server)
- Docker & Docker Compose (for production deployments)
- Kubernetes `kubectl` (optional, for K8s deployments)

### 💻 Local Development
You can run the web client locally without any complex build tools. Just serve the directory!

```bash
# 1. Clone the repository and enter the directory
cd ZooTicketingWeb

# 2. Start a simple local HTTP server
python3 -m http.server 5173

# 3. Access the application
open http://localhost:5173
```
*Ensure that the `.NET API` backend is running and configured to allow CORS from `http://localhost:5173`.*

<br>

## ⚙️ Usage & Configuration

Configuration is extremely straightforward. The API handles heavy lifting while the client provides a smooth UX.

| Configuration Area | File / Directory | Description |
| :--- | :--- | :--- |
| **Client API Configuration** | `js/config.js` | Update the `API_BASE` URL and load-protection tuning parameters. |
| **Nginx Edge Proxy** | `deploy/nginx.conf` | Configure load-balancing (`least_conn`), micro-caching, rate-limiting, and stale cache delivery. |
| **Docker Compose** | `deploy/docker-compose.yml` | Command to scale up: `docker compose up --scale api=8` |
| **Kubernetes Autoscaling** | `deploy/k8s/` | Contains the `HorizontalPodAutoscaler` rules (CPU/Memory scaling). |

### Deploying Infrastructure

Use one of the following commands to spin up the entire infrastructure:

```bash
# Docker Compose (Manual Scaling)
docker compose -f deploy/docker-compose.yml up --build --scale api=4

# Kubernetes (Automatic Scaling)
kubectl apply -f deploy/k8s/
```

<br>

## 🛠️ Tech Stack & Tools

### Frontend
- **React 18** (No-build via CDN)
- **htm** (Hyperscript Tagged Markup)
- **Tailwind CSS** (Utility-first styling)
- **Chart.js** (Data Visualization)
- **html5-qrcode** (Camera Scanning Integration)

### Infrastructure & Operations
- **Nginx** (Reverse Proxy & Load Balancer)
- **Docker** (Containerization)
- **Kubernetes (K8s)** (Orchestration & Horizontal Pod Autoscaling)

<br>

## 🤝 Contributing & License

We welcome contributions from the open-source community! 

1. **Fork the repository**
2. **Create a feature branch** (`git checkout -b feature/AmazingFeature`)
3. **Commit your changes** (`git commit -m 'Add some AmazingFeature'`)
4. **Push to the branch** (`git push origin feature/AmazingFeature`)
5. **Open a Pull Request**

### License
Distributed under the MIT License. See `LICENSE` for more information.
