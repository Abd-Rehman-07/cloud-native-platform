# Cloud-Native Platform

A hands-on DevOps project for building, containerizing, and deploying a microservices application using Docker, Kubernetes, Helm, and Istio.

## Architecture

```mermaid
flowchart LR
    Client[Client / Browser] --> Frontend[Frontend :3000]
    Frontend -->|BACKEND_URL| Backend[Backend :5000]

    subgraph Kubernetes Mesh
        Frontend
        Backend
    end
```

- **Frontend:** Express web application that displays service information and sends greeting requests to the backend.
- **Backend:** JSON API that validates names and returns greetings.
- **Istio:** Provides automatic sidecar injection and strict mutual TLS between services.
- **Helm:** Deploys and configures both microservices.

## Technology Stack

| Area | Technology |
|---|---|
| Services | Node.js 22, Express |
| Containers | Docker, Alpine Linux |
| Orchestration | Kubernetes |
| Package Management | Helm |
| Service Mesh | Istio |
| Testing | Node.js built-in test runner |
| Local Platform | Docker Desktop / Kubernetes / Kind |

## Prerequisites

- Ubuntu 24.04 or WSL2
- Docker 27.4+
- kubectl 1.37+
- Helm 3.17+
- Istio 1.30.9
- Terraform 1.17+
- Node.js 22 for local development

Current environment details are available in [docs/prerequisites.txt](docs/prerequisites.txt).

## Project Structure

```text
.
├── README.md
├── docs/
│   ├── prerequisites.txt
│   ├── verification.txt
│   ├── week2-verification.txt
│   └── week2-ui.png
├── helm/
│   └── microservices/
│       ├── Chart.yaml
│       ├── values.yaml
│       └── templates/
│           ├── backend.yaml
│           ├── frontend.yaml
│           └── peerauthentication.yaml
└── services/
    ├── backend/
    │   ├── Dockerfile
    │   ├── app.js
    │   ├── server.js
    │   ├── package.json
    │   └── test/
    │       └── app.test.js
    └── frontend/
        ├── Dockerfile
        ├── app.js
        ├── server.js
        ├── package.json
        ├── public/
        └── test/
            └── app.test.js
```

## Running Locally with Docker

Clone the repository:

```bash
git clone https://github.com/Abd-Rehman-07/cloud-native-platform.git
cd cloud-native-platform
```

Build the container images:

```bash
docker build -t backend:1.1.0 ./services/backend
docker build -t frontend:1.1.0 ./services/frontend
```

Run the containers:

```bash
docker run -d \
  --name backend \
  -p 8081:5000 \
  backend:1.1.0

docker run -d \
  --name frontend \
  -p 8080:3000 \
  -e BACKEND_URL=http://host.docker.internal:5000 \
  frontend:1.1.0
```

Test the services:

```bash
curl http://localhost:8081/health
curl http://localhost:8081/info
curl http://localhost:8080/health
```

Clean up:

```bash
docker rm -f backend frontend
```

## Running on Kubernetes

### 1. Start Kubernetes

For Docker Desktop:

```bash
kubectl config use-context docker-desktop
```

Verify the cluster:

```bash
kubectl get nodes
```

### 2. Install Istio

Install the Istio base chart:

```bash
helm repo add istio https://istio-release.storage.googleapis.com/charts
helm repo update

kubectl create namespace istio-system

helm install istio-base istio/base \
  -n istio-system \
  --set defaultRevision=default
```

Install Istiod:

```bash
helm install istiod istio/istiod \
  -n istio-system \
  --wait
```

Verify the control plane:

```bash
kubectl get pods -n istio-system
```

### 3. Load the Application Images

Build the application images:

```bash
docker build -t backend:1.1.0 ./services/backend
docker build -t frontend:1.1.0 ./services/frontend
```

If you use Kind, load them with:

```bash
kind load docker-image backend:1.1.0
kind load docker-image frontend:1.1.0
```

### 4. Enable Istio Injection

```bash
kubectl create namespace microservices
kubectl label namespace microservices istio-injection=enabled
```

Verify the namespace label:

```bash
kubectl get namespace microservices --show-labels
```

### 5. Deploy with Helm

From the repository root:

```bash
helm upgrade --install microservices ./helm/microservices \
  --namespace microservices \
  --create-namespace
```

Check the application:

```bash
kubectl get pods -n microservices
kubectl get deployments -n microservices
kubectl get services -n microservices
```

## Accessing the Application

Expose the frontend locally:

```bash
kubectl port-forward service/frontend 8080:3000 -n microservices
```

Open:

```text
http://localhost:8080
```

Test the backend directly:

```bash
kubectl port-forward service/backend 8081:5000 -n microservices
curl http://localhost:8081/health
```

## API Endpoints

### Backend

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Returns service health |
| GET | `/info` | Returns service version, hostname, and uptime |
| GET | `/api/greeting?name=Abdul` | Returns a personalized greeting |

Example:

```bash
curl "http://localhost:8081/api/greeting?name=Abdul"
```

Response:

```json
{
  "message": "Hello, Abdul!",
  "servedBy": "backend-6d44d4d645-t49vs"
}
```

### Frontend

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Serves the web interface |
| GET | `/health` | Returns frontend health |
| GET | `/info` | Returns frontend information |
| GET | `/api/backend-info` | Retrieves backend information |
| GET | `/api/greeting?name=Abdul` | Retrieves a greeting through the backend |

## Istio Strict mTLS

The Helm chart creates a namespace-level `PeerAuthentication` policy:

```yaml
apiVersion: security.istio.io/v1
kind: PeerAuthentication
metadata:
  name: default
spec:
  mtls:
    mode: STRICT
```

Strict mTLS prevents plaintext traffic from pods outside the Istio mesh.

Before enabling strict mTLS:

```bash
kubectl run curl-test \
  --namespace legacy \
  --image=curlimages/curl \
  --restart=Never \
  -- curl -s http://backend.microservices.svc.cluster.local:5000/health
```

After enabling strict mTLS, the same request is rejected because the source pod does not have an Istio sidecar.

View the policy:

```bash
kubectl get peerauthentication -n microservices
kubectl describe peerauthentication default -n microservices
```

View service-mesh pods:

```bash
kubectl get pods -n microservices
kubectl get pods -n microservices -o wide
```

Application pods should show `2/2` containers, meaning one application container and one Istio Envoy sidecar.

## Helm Configuration

Default values are stored in [helm/microservices/values.yaml](helm/microservices/values.yaml).

```yaml
backend:
  image:
    repository: backend
    tag: "1.1.0"
  replicas: 1

frontend:
  image:
    repository: frontend
    tag: "1.1.0"
  replicas: 1

mtls:
  enabled: true
  mode: STRICT
```

Override values during deployment:

```bash
helm upgrade --install microservices ./helm/microservices \
  --namespace microservices \
  --set frontend.replicas=2 \
  --set backend.replicas=2
```

Inspect the rendered chart:

```bash
helm template microservices ./helm/microservices
```

Check an existing release:

```bash
helm list -n microservices
helm status microservices -n microservices
```

## Container Security

Both services use container and Kubernetes security controls:

- Multi-stage Docker builds
- Lightweight `node:22-alpine` base images
- Non-root runtime user with UID 1001
- Kubernetes `runAsNonRoot`
- Kubernetes `allowPrivilegeEscalation: false`
- CPU and memory requests and limits
- Readiness and liveness probes
- Graceful SIGTERM and SIGINT shutdown
- Backend request timeouts
- Input validation for greeting names

Verify the Kubernetes container user:

```bash
kubectl exec -n microservices deployment/backend -- id
kubectl exec -n microservices deployment/frontend -- id
```

## Testing

Run backend tests:

```bash
cd services/backend
npm install
npm test
```

Run frontend tests:

```bash
cd services/frontend
npm install
npm test
```

## Verification

The deployed platform was verified with:

- Istio control plane running
- Istiod running in `istio-system`
- Both application pods running with two containers
- Namespace sidecar injection enabled
- Strict mTLS policy active
- Successful frontend-to-backend communication inside the mesh
- Blocked plaintext traffic from an uninjected pod
- Successful Helm deployment

Full Week 2 verification output is available in [docs/week2-verification.txt](docs/week2-verification.txt).

![Week 2 application and verification](docs/week2-ui.png)

## Useful Commands

```bash
# Application pods
kubectl get pods -n microservices

# Istio control plane
kubectl get pods -n istio-system

# Helm releases
helm list -n microservices
helm list -n istio-system

# Application logs
kubectl logs -n microservices deployment/frontend
kubectl logs -n microservices deployment/backend

# Describe application resources
kubectl describe deployment frontend -n microservices
kubectl describe deployment backend -n microservices
```

## Cleanup

Remove the application release:

```bash
helm uninstall microservices --namespace microservices
kubectl delete namespace microservices
```

Remove Istio:

```bash
helm uninstall istiod --namespace istio-system
helm uninstall istio-base --namespace istio-system
kubectl delete namespace istio-system
```

Stop Docker containers:

```bash
docker rm -f backend frontend
```

## Project Roadmap

| Week | Topic | Status |
|---|---|---|
| 1 | Microservices and containerization | Complete |
| 2 | Kubernetes, Helm, and Istio mTLS | Complete |
| 3 | CI/CD and GitHub Actions | Planned |
| 4 | Terraform infrastructure | Planned |
| 5 | Monitoring and observability | Planned |
