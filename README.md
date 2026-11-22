# Cloud-Native Platform

A hands-on DevOps project where I build, containerize, and deploy a microservices
application, evolving it week by week into a production-style platform.

## Architecture

```mermaid
flowchart LR
  C[Client / curl] -->|localhost:8080| F[frontend :3000]
  C -->|localhost:8081| B[backend :5000]
```

Two independent services, each running in its own Docker container.

## Tech Stack

| Area | Tools |
|---|---|
| Services | Node.js 22, Express |
| Containers | Docker (multi-stage builds, Alpine, non-root) |
| Orchestration | Kubernetes, Helm (coming) |
| Infrastructure | Terraform (coming) |

## Prerequisites

WSL2 (Ubuntu), Docker, kubectl, Helm, Terraform, Node.js 22 (local dev only).
Exact versions used: [docs/prerequisites.txt](docs/prerequisites.txt)

## Project Structure

```
.
├── README.md
├── docs/
└── services/
    ├── frontend/   # HTTP server: /, /health, /info
    └── backend/    # JSON API: /health, /info
```

## Local Setup

```bash
git clone https://github.com/Abd-Rehman-07/cloud-native-platform.git
cd cloud-native-platform

docker build -t backend:1.0.0 -t backend:latest ./services/backend
docker build -t frontend:1.0.0 -t frontend:latest ./services/frontend

docker run -d --name backend  -p 8081:5000 backend:1.0.0
docker run -d --name frontend -p 8080:3000 frontend:1.0.0

curl localhost:8081/health
curl localhost:8080/health
```

Clean up: `docker rm -f backend frontend`

## Endpoints

| Service | Path | Returns |
|---|---|---|
| backend | `/health` | `{"status":"ok"}` |
| backend | `/info` | service name, version, hostname, uptime |
| frontend | `/` | landing page |
| frontend | `/health`, `/info` | same shape as backend |

## Container Best Practices Used

- Multi-stage builds to keep final images small
- Lightweight `node:22-alpine` base image
- Runs as non-root user (UID 1001), verified with `docker exec <name> id`
- `.dockerignore` keeps secrets and junk out of images
- Layer ordering optimized for build caching

## Verification

Real outputs from my machine: [docs/verification.txt](docs/verification.txt)

![Frontend running](docs/frontend.png)

## Roadmap

| Week | Topic | Status |
|---|---|---|
| 1 | Microservices and containerization | Done |
| 2 | Kubernetes | Planned |
| 3 | Helm | Planned |
| 4 | Terraform | Planned |
