# Cloud-Native Platform

![CI](https://github.com/Abd-Rehman-07/cloud-native-platform/actions/workflows/ci.yml/badge.svg)

A hands-on DevOps project: two Node.js microservices, containerized with Docker, deployed to Kubernetes with Helm, secured by an Istio service mesh with strict mutual TLS, exposed through a Kong API gateway with API-key authentication and rate limiting, and built, tested and published by a GitHub Actions pipeline.

## Architecture

```mermaid
flowchart LR
  Dev[Developer] -->|git push| GH[GitHub]
  GH -->|Actions: lint, test, build| CI[CI pipeline]
  CI -->|sha-tagged images| GHCR[(GHCR registry)]

  Client[Client with API key] -->|port-forward :8000| Kong
  subgraph Cluster["Kind cluster, Istio mesh"]
    Kong[Kong Gateway] -->|mTLS| Frontend[Frontend]
    Frontend -->|mTLS| Backend[Backend]
  end
```

- **Frontend**: Express app that serves a web page and proxies API calls to the backend (3 s timeout, `502` if the backend is down).
- **Backend**: JSON API with `/health`, `/info` and `/api/greeting` (input validated).
- **Helm chart** (`helm/microservices`): Deployments, Services, health probes, non-root security context, resource limits and a conditional `PeerAuthentication`.
- **Istio** (sidecar mode): automatic sidecar injection and strict mTLS between services.
- **Kong** (Kong Ingress Controller): routes traffic to the frontend, requires an API key and limits each caller to 5 requests per minute.
- **GitHub Actions**: lints and tests both services, then builds Docker images and pushes them to GHCR tagged with the Git commit SHA.

## Technology Stack

| Area | Technology |
|---|---|
| Services | Node.js 22, Express, `node:test`, ESLint |
| Containers | Docker (multi-stage, Alpine, non-root UID 1001) |
| Orchestration | Kubernetes (Kind, node image v1.34.0), Helm |
| Service mesh | Istio 1.30.9 (sidecar injection, strict mTLS) |
| API gateway | Kong Gateway + Kong Ingress Controller |
| CI/CD | GitHub Actions, GitHub Container Registry (GHCR) |

## Prerequisites

WSL2 Ubuntu, Docker, kubectl, Helm, Kind and Node.js 22. Versions used on the development machine are in [docs/prerequisites.txt](docs/prerequisites.txt). Running Kind with Istio and Kong needs about 6 GB of free memory.

## Project Structure

```text
.
├── .github/workflows/ci.yml      # lint, test, build and push images
├── README.md
├── docs/                         # verification evidence and screenshots
├── gateway/                      # Kong plugins, consumer and ingress route
├── helm/microservices/           # Helm chart for both services
├── scripts/verify-gateway.sh     # checks API-key auth and rate limiting
└── services/
    ├── backend/                  # JSON API
    └── frontend/                 # web UI and backend proxy
```

## Run Locally with Docker

```bash
git clone https://github.com/Abd-Rehman-07/cloud-native-platform.git
cd cloud-native-platform

docker build -t backend:1.1.0 ./services/backend
docker build -t frontend:1.1.0 ./services/frontend

docker network create cnp-net
docker run -d --name backend  --network cnp-net -p 8081:5000 backend:1.1.0
docker run -d --name frontend --network cnp-net -p 8080:3000 \
  -e BACKEND_URL=http://backend:5000 frontend:1.1.0

curl http://localhost:8081/health
curl "http://localhost:8080/api/greeting?name=Abdul"
```

Clean up: `docker rm -f backend frontend && docker network rm cnp-net`

## Run on Kubernetes

### 1. Cluster

Kubernetes 1.35+ does not start on cgroup v1 hosts (the WSL2 default), so the node image is pinned to 1.34.

```bash
kind create cluster --name microservices --image kindest/node:v1.34.0
kubectl get nodes

docker build -t backend:1.1.0 ./services/backend
docker build -t frontend:1.1.0 ./services/frontend
kind load docker-image backend:1.1.0 frontend:1.1.0 --name microservices
```

### 2. Istio

```bash
helm repo add istio https://istio-release.storage.googleapis.com/charts
helm repo update
kubectl create namespace istio-system
helm install istio-base istio/base -n istio-system --set defaultRevision=default --wait
helm install istiod istio/istiod -n istio-system --wait
```

### 3. Application (strict mTLS is on by default)

```bash
kubectl create namespace microservices
kubectl label namespace microservices istio-injection=enabled
helm install microservices ./helm/microservices -n microservices
kubectl get pods -n microservices        # READY should be 2/2
```

### 4. Kong gateway

```bash
kubectl apply --server-side -f https://github.com/kubernetes-sigs/gateway-api/releases/download/v1.5.1/standard-install.yaml
kubectl create namespace kong
kubectl label namespace kong istio-injection=enabled
helm repo add kong https://charts.konghq.com
helm repo update
helm install kong kong/ingress -n kong --wait --timeout 5m

# API key: stored as a Secret, never committed to Git
KEY=$(openssl rand -hex 16)
kubectl create secret generic student-apikey -n microservices --from-literal=key="$KEY"
kubectl label secret student-apikey -n microservices konghq.com/credential=key-auth
echo "$KEY" > ~/kong-api-key.txt && chmod 600 ~/kong-api-key.txt

kubectl apply -f gateway/
```

The frontend workload runs in PERMISSIVE mTLS mode so that Kong can reach it; the backend and all other traffic stay STRICT. -->

## Using the Gateway

```bash
kubectl port-forward -n kong svc/kong-gateway-proxy 8000:80
```

In another terminal:

```bash
KEY=$(cat ~/kong-api-key.txt)
curl -i http://localhost:8000/info                          # 401, no API key
curl -i -H "apikey: $KEY" http://localhost:8000/info        # 200, frontend info
```

The route allows **5 requests per minute** per consumer; the sixth request returns `429`. Run the full check with:

```bash
./scripts/verify-gateway.sh "$(cat ~/kong-api-key.txt)"
```

Browsers cannot add the `apikey` header, so opening the gateway in a browser returns `401`. This is the intended behaviour. To use the web UI directly, port-forward the frontend instead: `kubectl port-forward -n microservices svc/frontend 8080:3000`.

## CI/CD Pipeline

The workflow in [.github/workflows/ci.yml](.github/workflows/ci.yml) runs on every push to `main` and on pull requests:

1. **Lint and test** both services (ESLint and `node:test`) in parallel.
2. **Build and push** both Docker images, only if step 1 passed. Pull requests build but do not push.

Images are published to GitHub Container Registry:

```text
ghcr.io/abd-rehman-07/cloud-native-platform/backend
ghcr.io/abd-rehman-07/cloud-native-platform/frontend
```

**Tagging strategy.** Every image gets `sha-<short commit SHA>` and the full commit SHA, so any running image can be traced to the exact commit that built it. `latest` is added only for the default branch and is never used for deployments.

```bash
docker pull ghcr.io/abd-rehman-07/cloud-native-platform/backend:sha-$(git rev-parse --short=7 HEAD)
```

The workflow authenticates with the built-in `GITHUB_TOKEN` and has the minimum permissions it needs (`contents: read`, plus `packages: write` for the push job). No secrets are stored in the repository.

## Security

- Strict mutual TLS between all services (Istio `PeerAuthentication`).
- API-key authentication and rate limiting at the gateway.
- API keys live in Kubernetes Secrets and are never committed.
- Non-root containers (UID 1001), `allowPrivilegeEscalation: false`, resource limits, health probes.
- Input validation, request timeouts and graceful shutdown in the services.

## Testing

```bash
cd services/backend  && npm ci && npm run lint && npm test
cd services/frontend && npm ci && npm run lint && npm test
```

## Verification

| Evidence | What it shows |
|---|---|
| [docs/week2-verification.txt](docs/week2-verification.txt) | 2/2 sidecars; strict mTLS blocks un-injected traffic |
| [docs/week3-verification.txt](docs/week3-verification.txt) | 401 without a key, five 200s then 429 with a key, Kong and mesh status |
| [docs/week3-ci-verification.txt](docs/week3-ci-verification.txt) | Image tags pulled from GHCR matching the commit SHA |

![CI run](docs/week3-ci.png)
![Registry packages](docs/week3-packages.png)

## Design Decisions

- **Kind, pinned to Kubernetes 1.34**: lightweight, and Kubernetes 1.35+ refuses to run on cgroup v1 hosts such as WSL2.
- **Kong inside the mesh**: the gateway namespace is injected with a sidecar so gateway-to-service traffic is also mTLS. The frontend Service is annotated as a Kong upstream so the sidecar handles load balancing.
- **API key as a Secret**: the repository holds only the consumer definition, not the key.
- **`policy: local` rate limiting**: correct for a single gateway replica; multiple replicas would need a shared store such as Redis.
- **SHA tags over `latest`**: immutable and traceable to a commit.
- **GHCR**: no extra account or secrets; authenticates with `GITHUB_TOKEN`.
- **Tests gate the build**: images are only pushed when lint and tests pass.

## Cleanup

```bash
kind delete cluster --name microservices
```

## Roadmap

| Week | Topic | Status |
|---|---|---|
| 1 | Microservices and containerization | Complete |
| 2 | Helm, service mesh and mTLS | Complete |
| 3 | Kong gateway and CI pipeline | Complete |
