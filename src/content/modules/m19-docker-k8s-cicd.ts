import type { Module } from '../../types/curriculum';

export const module19DockerK8sCicd: Module = {
  id: 'm19',
  number: 19,
  slug: 'docker-kubernetes-cicd',
  title: 'Docker, Kubernetes & CI/CD for AI',
  shortTitle: 'Docker, K8s & CI/CD',
  description:
    'Package, orchestrate, autoscale, and continuously deploy production Generative AI services using Docker, Kubernetes, Helm, and GitHub Actions.',
  phase: 'Agentic & Production AI',
  difficulty: 'Advanced',
  estimatedHours: 7,
  prerequisites: ['Python & FastAPI', 'Linux CLI Basics', 'AWS Cloud Infrastructure (Module 18)'],
  chapters: [
    {
      id: 'ch-19-1',
      moduleId: 'm19',
      number: '19.1',
      title: 'Containerization & Docker for AI Services',
      subtitle: 'Linux kernel isolation, layer caching, multi-stage FastAPI Dockerfiles, local RAG stacks with Docker Compose, and registries (ECR/GHCR)',
      difficulty: 'Intermediate',
      estimatedMinutes: 50,
      prerequisites: ['FastAPI & Python Packaging (uv/pip)', 'Basic Terminal Navigation'],
      topicsCovered: [
        'Virtual Machines vs Containers (namespaces, cgroups, shared host kernel)',
        'Docker Architecture: Daemon, Images, UnionFS Layers, and Layer Caching',
        'Multi-Stage Production Dockerfiles for Python/FastAPI AI Services',
        'Docker Compose for a Local RAG Stack (FastAPI + Postgres + Redis + Qdrant)',
        'Container Registries (AWS ECR & GitHub Container Registry GHCR) and Security Hardening',
      ],
      content: `## 1. Virtual Machines vs Containers

AI Python environments are notorious for dependency conflicts (CUDA toolkits, \`torch\`, \`pydantic\`, C++ wheel bindings). Containers solve "works on my machine" without the overhead of booting a full guest OS.

| Dimension | Virtual Machines (VMs) | Containers (Docker / OCI) |
| :--- | :--- | :--- |
| **Isolation Boundary** | Hardware-level via Hypervisor (each VM runs a full Guest OS kernel) | OS-level via Linux **Namespaces** (PID, net, mount) & **cgroups** (CPU/RAM/GPU limits) |
| **Startup Time** | 30 seconds – 3 minutes | Milliseconds – 2 seconds (excluding model weight loading) |
| **Image Footprint** | 5 GB – 50 GB | 100 MB – 2 GB (up to ~8 GB with CUDA/PyTorch) |
| **Density & Portability** | Lower density; heavier autoscaling | High density; identical OCI artifact across laptop, CI, ECS, and EKS |

---

## 2. Docker Architecture & Layer Caching

A Docker image is a read-only stack of **immutable filesystem layers** (OverlayFS). Every \`RUN\`, \`COPY\`, and \`ADD\` instruction creates a new layer. When rebuilding an image, Docker reuses cached layers from the top down until the **first modified instruction** invalidates all subsequent layers.

### Golden Rule of Python Dockerfile Layer Ordering
1. **Copy dependency lockfiles FIRST** (\`pyproject.toml\`, \`uv.lock\` or \`requirements.txt\`) and install packages.
2. **Copy application source code LAST** (\`COPY ./app ./app\`).
If you \`COPY . .\` before \`pip install\`, every 1-line prompt edit forces a 5-minute full reinstall of \`torch\` and \`transformers\`!

### Production Multi-Stage Dockerfile (FastAPI + \`uv\`, Non-Root User)
Multi-stage builds compile native wheels in a heavy \`builder\` stage (with \`gcc\`, \`build-essential\`) and copy only the clean virtual environment into a slim runtime image—cutting image size by **60–80%** and shrinking the CVE attack surface.

\`\`\`dockerfile
# ---------- Stage 1: Builder ----------
FROM python:3.12-slim AS builder

COPY --from=ghcr.io/astral-sh/uv:0.5.11 /uv /usr/local/bin/uv

WORKDIR /app
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy

# 1. Install dependencies first (cached unless lockfile changes)
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-install-project --no-dev

# ---------- Stage 2: Minimal Runtime ----------
FROM python:3.12-slim AS runtime

# Install only runtime shared libs (e.g. libpq for psycopg, curl for healthchecks)
RUN apt-get update && apt-get install -y --no-install-recommends \\
    libpq5 curl \\
    && rm -rf /var/lib/apt/lists/*

# Security: create and switch to non-root user
RUN useradd --create-home --shell /bin/bash appuser
WORKDIR /app

# Copy pre-built venv from builder
COPY --from=builder --chown=appuser:appuser /app/.venv /app/.venv
COPY --chown=appuser:appuser ./src ./src

ENV PATH="/app/.venv/bin:\$PATH" \\
    PYTHONUNBUFFERED=1 \\
    PYTHONDONTWRITEBYTECODE=1

USER appuser
EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \\
  CMD curl -f http://localhost:8000/healthz || exit 1

CMD ["uvicorn", "src.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "2"]
\`\`\`

---

## 3. Docker Compose: Local Production-Parity RAG Stack

Use \`docker-compose.yml\` to spin up your entire local RAG topology—FastAPI, PostgreSQL, Redis, and Qdrant—with healthchecks and persistent named volumes in one command (\`docker compose up -d\`).

\`\`\`yaml
services:
  rag-api:
    build:
      context: .
      dockerfile: Dockerfile
    ports:
      - "8000:8000"
    env_file:
      - .env
    environment:
      DATABASE_URL: postgresql+asyncpg://postgres:postgres@postgres:5432/ragdb
      REDIS_URL: redis://redis:6379/0
      QDRANT_URL: http://qdrant:6333
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
      qdrant:
        condition: service_started
    restart: unless-stopped

  postgres:
    image: pgvector/pgvector:pg16
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: ragdb
    volumes:
      - pg_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres -d ragdb"]
      interval: 5s
      timeout: 3s
      retries: 5

  redis:
    image: redis:7.4-alpine
    command: ["redis-server", "--appendonly", "yes", "--maxmemory", "512mb", "--maxmemory-policy", "allkeys-lru"]
    volumes:
      - redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 3s
      retries: 5

  qdrant:
    image: qdrant/qdrant:v1.12.5
    ports:
      - "6333:6333"
    volumes:
      - qdrant_data:/qdrant/storage

volumes:
  pg_data:
  redis_data:
  qdrant_data:
\`\`\`

---

## 4. Container Registries: AWS ECR & GitHub Container Registry (GHCR)

- **AWS ECR**: Native to ECS/EKS with IAM authentication (zero static passwords), VPC Endpoint support for fast private pulls, **immutable image tags** (prevents overwriting \`v1.4.2\`), and automated **Amazon Inspector CVE scanning**.
- **GHCR (\`ghcr.io\`)**: Tightly integrated with GitHub Actions via \`GITHUB_TOKEN\`; ideal for open-source AI tools and multi-cloud teams.
- **Tagging Best Practice**: Never deploy \`:latest\` in production. Tag every image with the immutable Git commit SHA (\`sha-9f8e7d6\`) so rollbacks are deterministic and auditable.
`,
      keyConcepts: [
        'Containers share the host Linux kernel and achieve isolation via namespaces and cgroups',
        'Order Dockerfile instructions from least-frequently-changed (OS, lockfiles) to most-frequently-changed (app code) to maximize layer cache hits',
        'Multi-stage builds strip build toolchains (gcc/uv) from final runtime images, reducing size and CVE exposure',
        'Always run containers as a non-root user and include a `.dockerignore` excluding `.git`, `.venv`, and local model checkpoints',
        'Use immutable Git SHA tags in ECR/GHCR—never mutable `:latest` tags in production',
      ],
      quickRevision: [
        'Use `nvidia/cuda` base images + NVIDIA Container Toolkit (`--gpus all`) when containers need host GPU access.',
        'Bind Uvicorn to `0.0.0.0`, NOT `127.0.0.1`, or traffic from outside the container will be rejected.',
        'Always use `depends_on: condition: service_healthy` in Docker Compose so FastAPI does not crash while Postgres is still booting.',
        'Store `.env` secrets outside the image—never `COPY .env` into a Dockerfile.',
      ],
      commonMistakes: [
        'Baking OpenAI/Bedrock API keys or `.env` files into Docker image layers (even if deleted in a later `RUN rm` step, secrets remain readable in earlier image layers!).',
        'Baking 15 GB LLM weights directly into a Docker image instead of mounting them from S3/EFS/PVC at startup, causing 10-minute pod pull times.',
        'Running as `root` inside the container, turning a Python RCE vulnerability into a much higher-risk container escape vector.',
      ],
      realWorldApplications: [
        'AI engineering teams using identical multi-stage Dockerfiles across local Docker Compose, GitHub Actions CI, and AWS ECS/EKS production clusters.',
        'GPU inference teams building minimal vLLM containers on `nvidia/cuda:12.4-runtime-ubuntu22.04` that stream model weights from S3 via `s5cmd` in seconds.',
      ],
      interviewQuestions: [
        {
          id: 'iq-19-1-1',
          level: 'Beginner',
          question: 'Why does a multi-stage Dockerfile matter for a Python FastAPI AI service?',
          directAnswer:
            'A multi-stage Dockerfile separates build-time dependencies (compilers like gcc, package managers, build caches) from the runtime image, drastically shrinking image size, speeding up container pulls during autoscaling, and eliminating unnecessary security vulnerabilities (CVEs).',
          explanation:
            'Many Python AI/data libraries (`psycopg`, `tiktoken`, `numpy`, `faiss`) require build tools during installation. In a single-stage image, those compilers remain in the final production artifact, inflating images by 500 MB–2 GB and expanding the attack surface. Multi-stage builds copy only `/app/.venv` and source code into a slim runtime stage.',
          realWorldContext:
            'Shrinking a FastAPI RAG image from 1.8 GB to 280 MB cuts ECS Fargate / EKS scale-out cold start times from ~45 seconds to under 10 seconds.',
          followUps: [
            'What should always go in a `.dockerignore` file for a Python AI repo?',
            'Why should you run `USER appuser` instead of default `root`?',
          ],
          commonMistakes: [
            'Forgetting to pass `--no-install-recommends` and `rm -rf /var/lib/apt/lists/*` in `apt-get` layers.',
          ],
        },
        {
          id: 'iq-19-1-2',
          level: 'Intermediate',
          question: 'If someone accidentally copies an `.env` file with API keys in one Dockerfile layer and runs `RUN rm .env` in the next line, is the image safe to push?',
          directAnswer:
            'No! Docker images use layered filesystems (OverlayFS). Deleting a file in a later layer only writes a "whiteout" marker—the original secret remains fully intact and extractable in the earlier layer.',
          explanation:
            'Anyone with pull access can run `docker save` or inspect layer tarballs to recover `.env` verbatim. Secrets must never enter image layers at all: pass runtime secrets via Kubernetes Secrets / AWS Secrets Manager, and if a build step requires private package credentials (e.g., private PyPI), use BuildKit ephemeral secret mounts (`RUN --mount=type=secret,id=pip_conf ...`).',
          realWorldContext:
            'Automated scanners like TruffleHog and Trivy in CI pipelines fail builds immediately if secrets appear in any image layer.',
          followUps: [
            'How do Docker BuildKit `--mount=type=secret` and `--mount=type=cache` work?',
            'What should you do immediately if a secret was pushed to ECR/GHCR?',
          ],
          commonMistakes: [
            'Passing secrets via Docker `ARG` / `ENV`—both are baked into `docker history` and image metadata.',
          ],
        },
        {
          id: 'iq-19-1-3',
          level: 'Advanced',
          question: 'Should you bake a 14 GB LLM model checkpoint into your Docker image or load it dynamically at container startup?',
          directAnswer:
            'Almost always load weights dynamically (or mount from a fast shared volume / local NVMe cache) rather than baking them into the Docker image, unless you run ultra-stable, rarely changing models with pre-warmed node image caches.',
          explanation:
            'Baking 14 GB weights into an image makes every 1-line inference-server config change require pushing/pulling massive layers, slows CI/CD builds, and inflates registry storage bills. Instead, keep the inference container lightweight (~2–4 GB) and fetch weights on startup from S3 using parallel tools (`s5cmd` / `hf_transfer`) onto fast NVMe instance storage, or mount an EBS/FSx for Lustre / EFS volume.',
          realWorldContext:
            'High-scale EKS GPU clusters use AWS FSx for Lustre or SOCI (Seekable OCI) lazy-loading snapshots alongside S3 `s5cmd` to load 70B weights in under 20 seconds.',
          followUps: [
            'What happens to pod startup probes if weight loading takes 45 seconds?',
            'How does AWS SOCI (Seekable OCI) speed up large container starts?',
          ],
          commonMistakes: [
            'Using single-threaded Python `boto3` downloads inside container startup instead of parallelized `s5cmd` or shared NVMe caches.',
          ],
        },
        {
          id: 'iq-19-1-4',
          level: 'Senior',
          question: 'Your FastAPI RAG container works locally but gets OOMKilled (Exit Code 137) under production load in Docker/ECS even though `top` showed low memory before the spike. How do you debug and fix this?',
          directAnswer:
            'Exit Code 137 means the Linux cgroup OOM killer terminated the container for exceeding its memory limit. In Python FastAPI AI apps, the usual culprits are too many Uvicorn workers duplicating in-memory models/caches, unbounded PDF/chunk buffers in RAM, or `glibc` memory fragmentation.',
          explanation:
            'Each Uvicorn worker (`--workers 4`) spawns a separate OS process, multiplying resident memory (e.g., a 600 MB local reranker or tokenizer loaded per worker = 2.4 GB before a single request arrives). Additionally, reading 50 MB PDFs into memory simultaneously without streaming causes sudden RSS spikes. Fix by: (1) profiling RSS with `memray` / `tracemalloc`, (2) tuning `--workers` to match container cgroup CPU/RAM (often 1–2 async workers per container, scaling horizontally via replicas), (3) streaming file uploads to disk/S3, and (4) setting explicit `memory` requests/limits with headroom.',
          realWorldContext:
            'FastAPI async I/O handles hundreds of concurrent LLM API calls in a single worker process; spawning 8 Uvicorn workers inside a 1 GB container is a classic production outage trigger.',
          followUps: [
            'Why does Python often not return freed memory back to the OS (`glibc malloc` arenas)?',
            'When should you use `gunicorn` with `uvicorn.workers.UvicornWorker` vs pure `uvicorn --workers`?',
          ],
          commonMistakes: [
            'Setting `--workers $(nproc)` inside a container—`nproc` reads the *host* VM’s 64 cores instead of the container’s 1 vCPU cgroup limit, spawning 64 workers and instant OOM!',
          ],
        },
      ],
      quiz: [
        {
          id: 'q-19-1-1',
          question: 'In a Python Dockerfile, why should `COPY pyproject.toml uv.lock ./` and `RUN uv sync` appear BEFORE `COPY ./src ./src`?',
          options: [
            'Python cannot import modules otherwise',
            'To leverage Docker layer caching so code edits do not trigger full dependency reinstalls',
            'Because Docker requires JSON/TOML files at the top of the filesystem',
            'To enable GPU passthrough automatically',
          ],
          correctIndex: 1,
          explanation: 'Docker caches layers sequentially. Placing dependency installation before copying frequently changing source code prevents reinstalling packages on every code edit.',
        },
        {
          id: 'q-19-1-2',
          question: 'What does Exit Code 137 on a running FastAPI container typically indicate?',
          options: [
            'Syntax error in main.py',
            'Port 8000 is already in use',
            'The Linux kernel OOM killer terminated the container for exceeding its cgroup memory limit (SIGKILL)',
            'The container finished normally',
          ],
          correctIndex: 2,
          explanation: 'Exit code 137 = 128 + 9 (SIGKILL), most commonly triggered when a container exceeds its cgroup RAM limit and is killed by the OOM killer.',
        },
        {
          id: 'q-19-1-3',
          question: 'Why should you avoid deploying the `:latest` image tag in production?',
          options: [
            'Docker Hub bans the :latest tag',
            'It is mutable, making deployments non-reproducible and rollbacks ambiguous',
            'It doubles the container image size',
            'Kubernetes cannot pull :latest tags',
          ],
          correctIndex: 1,
          explanation: 'Mutable tags like `:latest` can point to different binaries over time. Immutable Git commit SHA tags guarantee deterministic deployments and instant rollbacks.',
        },
      ],
      flashcards: [
        {
          id: 'fc-19-1-1',
          front: 'Linux Namespaces vs cgroups',
          back: 'Namespaces isolate WHAT a container can see (PIDs, network, filesystem). cgroups limit HOW MUCH hardware a container can use (CPU, RAM, I/O).',
          tag: 'Docker Internals',
        },
        {
          id: 'fc-19-1-2',
          front: 'Why never use `RUN --workers $(nproc)` inside a container?',
          back: '`nproc` often reports the underlying host machine’s total CPU cores rather than the container’s cgroup CPU quota, spawning too many workers and causing OOMKills.',
          tag: 'FastAPI in Docker',
        },
        {
          id: 'fc-19-1-3',
          front: 'Multi-Stage Docker Build Benefit',
          back: 'Compiles dependencies in a builder stage and copies only runtime artifacts into a minimal final image—reducing size, cold starts, and CVE attack surface.',
          tag: 'Docker Best Practices',
        },
      ],
    },
    {
      id: 'ch-19-2',
      moduleId: 'm19',
      number: '19.2',
      title: 'Kubernetes & Helm for Scalable AI Workloads',
      subtitle: 'Control plane & worker architecture, core K8s manifests, HPA/KEDA autoscaling, GPU device plugins, and Helm templating',
      difficulty: 'Advanced',
      estimatedMinutes: 65,
      prerequisites: ['Chapter 19.1 Docker & Containers', 'YAML Configuration'],
      topicsCovered: [
        'Kubernetes Architecture: Control Plane (API Server, etcd, Scheduler) vs Worker Nodes (kubelet, kube-proxy)',
        'Core Primitives: Pods, Deployments, Services, ConfigMaps, Secrets, Ingress, and PersistentVolumes',
        'Probes (startupProbe, readinessProbe, livenessProbe) for slow-booting AI models',
        'Autoscaling: HPA (CPU/Memory) vs KEDA (SQS queue depth, vLLM KV-cache / Prometheus metrics)',
        'GPU Scheduling: NVIDIA Device Plugin, nodeSelector/taints/tolerations, and Karpenter',
        'Helm Charts for parameterized multi-environment deployments',
      ],
      content: `## 1. Kubernetes Architecture Overview

Kubernetes (K8s) is a declarative container orchestration engine: you declare your **desired state** in YAML, and K8s reconciliation loops continuously drive cluster state to match it.

\`\`\`mermaid
flowchart TB
    subgraph CP["Control Plane (Managed by AWS EKS)"]
        API["kube-apiserver"]
        ETCD[("etcd\n(Cluster State)")]
        SCHED["kube-scheduler"]
        CM["Controller Manager"]
        API <--> ETCD
        SCHED --> API
        CM --> API
    end
    subgraph N1["CPU Worker Node (FastAPI RAG)"]
        K1["kubelet"]
        P1["Pod: rag-api"]
        P2["Pod: rag-api"]
    end
    subgraph N2["GPU Worker Node (g5.2xlarge - NVIDIA A10G)"]
        K2["kubelet + NVIDIA Device Plugin"]
        P3["Pod: vllm-llama3\n(nvidia.com/gpu: 1)"]
    end
    Ingress["AWS ALB Ingress Controller"] --> SVC["ClusterIP Service"]
    SVC --> P1
    SVC --> P2
    P1 --> P3
    API <--> K1
    API <--> K2
\`\`\`

- **Control Plane**: \`kube-apiserver\` (front door), \`etcd\` (consistent key-value store), \`kube-scheduler\` (places pods onto nodes with sufficient CPU/RAM/GPUs), and \`kube-controller-manager\` (maintains replica counts).
- **Worker Nodes**: \`kubelet\` (starts/monitors containers via containerd), \`kube-proxy\` (service networking), and hardware plugins like the **NVIDIA GPU Device Plugin**.

---

## 2. Core Primitives Mapped to AI Services

| Resource | Purpose | GenAI Usage |
| :--- | :--- | :--- |
| **Pod** | Smallest deployable unit (1+ tightly coupled containers sharing IP/storage) | Single FastAPI container or vLLM inference container |
| **Deployment** | Manages stateless Pod replicas, rolling updates, and rollbacks | FastAPI RAG APIs, embedding services, vLLM servers |
| **Service** | Stable internal DNS & load balancing (\`ClusterIP\`, \`NodePort\`, \`LoadBalancer\`) | Internal \`http://vllm-svc:8000\` endpoint for FastAPI pods |
| **ConfigMap / Secret** | Decouples non-sensitive config (model IDs, top-k) and sensitive keys from images | Mount via External Secrets Operator (synced from AWS Secrets Manager) |
| **Ingress** | Layer-7 HTTP/HTTPS routing (e.g., AWS Load Balancer Controller -> ALB) | TLS termination, path routing, SSE idle timeout annotations |
| **PersistentVolume (PV/PVC)** | Durable network storage surviving Pod restarts | Shared read-only model weight cache (EFS/FSx) or stateful Qdrant/Postgres |

---

## 3. Production Kubernetes Manifests for a FastAPI RAG Service

Notice the critical production details below: **non-root securityContext**, **separate startup/readiness/liveness probes**, **graceful preStop shutdown** (so active SSE streams finish), and **resource requests/limits**.

\`\`\`yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: rag-api
  namespace: genai-prod
spec:
  replicas: 3
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0 # Zero-downtime deployments
  selector:
    matchLabels:
      app: rag-api
  template:
    metadata:
      labels:
        app: rag-api
    spec:
      serviceAccountName: rag-api-irsa # IAM Role for Bedrock & Secrets
      terminationGracePeriodSeconds: 75
      containers:
        - name: rag-api
          image: 123456789012.dkr.ecr.us-east-1.amazonaws.com/rag-api:sha-9f8e7d6
          ports:
            - containerPort: 8000
          envFrom:
            - configMapRef:
                name: rag-api-config
          env:
            - name: OPENAI_API_KEY
              valueFrom:
                secretKeyRef:
                  name: rag-api-secrets
                  key: openai-api-key
          resources:
            requests:
              cpu: "500m"
              memory: "512Mi"
            limits:
              cpu: "2000m"
              memory: "1536Mi"
          startupProbe:
            httpGet: { path: /healthz, port: 8000 }
            failureThreshold: 30
            periodSeconds: 5
          readinessProbe:
            httpGet: { path: /readyz, port: 8000 }
            periodSeconds: 10
          livenessProbe:
            httpGet: { path: /healthz, port: 8000 }
            periodSeconds: 15
          lifecycle:
            preStop:
              exec:
                command: ["sh", "-c", "sleep 10"] # Wait for ALB deregistration
          securityContext:
            runAsNonRoot: true
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true
\`\`\`

---

## 4. GPU Scheduling & Event-Driven Autoscaling (HPA vs KEDA)

### GPU Pod Scheduling (Taints, Tolerations, and Device Plugin)
GPU nodes cost 10x–50x more than CPU nodes. Always **taint** GPU nodes (\`nvidia.com/gpu=present:NoSchedule\`) so random CPU pods never land on expensive GPUs, and add matching **tolerations** + \`nvidia.com/gpu: 1\` limits only on inference pods:

\`\`\`yaml
      nodeSelector:
        node.kubernetes.io/instance-type: g5.2xlarge
      tolerations:
        - key: "nvidia.com/gpu"
          operator: "Exists"
          effect: "NoSchedule"
      containers:
        - name: vllm
          image: vllm/vllm-openai:v0.6.6
          resources:
            limits:
              nvidia.com/gpu: 1
\`\`\`

### HPA vs KEDA for AI Autoscaling
- **Standard HPA (Horizontal Pod Autoscaler)**: Scales on CPU/Memory. Fine for FastAPI JSON gateways, **terrible for GPU inference and async SQS workers** (CPU stays low while GPU KV-cache is 100% full or SQS has 10,000 queued PDFs).
- **KEDA (Kubernetes Event-Driven Autoscaling)**: Scales Deployments (including **scale-to-zero**) based on external metrics—SQS queue length, Prometheus \`vllm:num_requests_waiting\`, or GPU duty cycle.

\`\`\`yaml
apiVersion: keda.sh/v1alpha1
kind: ScaledObject
metadata:
  name: pdf-ingestion-worker-scaler
  namespace: genai-prod
spec:
  scaleTargetRef:
    name: pdf-ingestion-worker
  minReplicaCount: 0 # Scale to zero overnight
  maxReplicaCount: 25
  cooldownPeriod: 180
  triggers:
    - type: aws-sqs-queue
      metadata:
        queueURL: https://sqs.us-east-1.amazonaws.com/123456789012/rag-ingest-queue
        queueLength: "5" # 1 worker pod per 5 queued PDFs
        awsRegion: us-east-1
\`\`\`

---

## 5. Helm Charts: Templating Multi-Environment AI Releases

Copy-pasting 10 YAML files across \`dev\`, \`staging\`, and \`prod\` leads to configuration drift. **Helm** packages your Kubernetes manifests into a versioned chart parameterized by \`values.yaml\` (\`values-dev.yaml\`, \`values-prod.yaml\`).

\`\`\`bash
# Deploy or upgrade production RAG stack atomically with automatic rollback on failure
helm upgrade --install rag-api ./charts/rag-api \\
  --namespace genai-prod --create-namespace \\
  -f ./charts/rag-api/values-prod.yaml \\
  --set image.tag=sha-9f8e7d6 \\
  --atomic --timeout 5m
\`\`\`
`,
      keyConcepts: [
        'Kubernetes continuously reconciles actual cluster state against declarative YAML manifests stored in etcd',
        'Use startupProbe for slow-loading ML models so livenessProbe does not kill pods mid-weight-load',
        'Always taint GPU nodes and require explicit tolerations + `nvidia.com/gpu` resource limits on inference pods',
        'Use KEDA instead of CPU-only HPA to scale ingestion workers by SQS queue depth and LLMs by waiting-request / KV-cache Prometheus metrics',
        'Helm charts + `helm upgrade --atomic` standardize multi-environment releases with automatic rollback on failed healthchecks',
      ],
      quickRevision: [
        'Readiness probe removes a pod from Service/ALB traffic; Liveness probe restarts a wedged container; Startup probe protects slow-booting models.',
        'Set `maxUnavailable: 0` + `preStop: sleep 10` for zero-downtime rolling updates without dropped SSE streams.',
        'Karpenter provisions right-sized EC2/GPU nodes on AWS EKS in ~45–90 seconds, far faster than legacy Cluster Autoscaler.',
        'Never store raw Kubernetes `Secret` YAML in Git—use External Secrets Operator synced from AWS Secrets Manager.',
      ],
      commonMistakes: [
        'Omitting a `startupProbe` on a vLLM pod that takes 60 seconds to load weights, causing `livenessProbe` to kill it in an infinite `CrashLoopBackOff`.',
        'Putting heavy database/LLM-provider ping checks inside `livenessProbe`—if Bedrock has a 5-second hiccup, Kubernetes restarts ALL your healthy FastAPI pods simultaneously!',
        'Leaving GPU nodes untainted, allowing monitoring or FastAPI pods to fill GPU nodes and block inference pods from scheduling.',
      ],
      realWorldApplications: [
        'Enterprise AI platforms running EKS + Karpenter + KEDA to scale vLLM GPU pods up during business hours and scale document-ingestion workers to zero overnight.',
        'Multi-tenant SaaS teams deploying isolated customer RAG stacks using a single parameterized Helm chart via ArgoCD GitOps.',
      ],
      interviewQuestions: [
        {
          id: 'iq-19-2-1',
          level: 'Beginner',
          question: 'Explain the difference between `readinessProbe`, `livenessProbe`, and `startupProbe` in Kubernetes for an AI model server.',
          directAnswer:
            '`startupProbe` delays the other probes until a slow-booting model finishes loading weights. `readinessProbe` decides whether the pod should receive live traffic. `livenessProbe` restarts the container if the process deadlocks.',
          explanation:
            'If a 13B embedding/LLM container needs 60 seconds to download and load weights onto the GPU, a standard `livenessProbe` with a 30-second threshold will repeatedly kill it before it ever starts. Setting a `startupProbe` gives it up to 2–3 minutes to initialize; once it passes, `readinessProbe` gates traffic (e.g., pausing traffic if the queue is full) while `livenessProbe` checks only that the event loop is alive.',
          realWorldContext:
            'In FastAPI RAG services, `/healthz` (liveness) simply returns `200 OK`, while `/readyz` (readiness) verifies DB pool initialization and warm caches.',
          followUps: [
            'Why is it dangerous to call an external LLM API inside a `livenessProbe`?',
            'What happens to in-flight requests when a `readinessProbe` fails?',
          ],
          commonMistakes: [
            'Checking external dependencies (Postgres/Bedrock) inside `livenessProbe`, causing cascading cluster-wide pod restarts during minor upstream blips.',
          ],
        },
        {
          id: 'iq-19-2-2',
          level: 'Intermediate',
          question: 'Why does standard CPU-based HPA fail to autoscale vLLM GPU inference pods and SQS document workers, and what should you use instead?',
          directAnswer:
            'LLM inference is GPU-memory-bandwidth and KV-cache bound, so CPU usage stays low even when the GPU is 100% saturated; SQS workers scale with backlog depth, not just CPU. Use KEDA with Prometheus custom metrics (e.g., `vllm:num_requests_waiting`, `vllm:gpu_cache_usage_perc`) or SQS queue length.',
          explanation:
            'A vLLM pod serving 64 concurrent users may sit at 15% CPU while its KV cache is 95% full and new requests are queuing for 20 seconds. Standard HPA sees 15% CPU and refuses to scale out. KEDA queries Prometheus for `vllm:num_requests_waiting > 5` or `gpu_cache_usage_perc > 0.75` to trigger proactive scale-out before TTFT degrades.',
          realWorldContext:
            'Production vLLM deployments on EKS pair KEDA (pod scaling) with Karpenter (node provisioning) to scale GPU capacity automatically.',
          followUps: [
            'How do you avoid thrashing (rapid scale-up/scale-down) on expensive GPU nodes?',
            'What is the cold-start latency of scaling a new GPU node + vLLM pod?',
          ],
          commonMistakes: [
            'Setting a 30-second scale-down cooldown on GPU pods, causing constant scale-down/scale-up churn that wastes 2-minute cold-start windows.',
          ],
        },
        {
          id: 'iq-19-2-3',
          level: 'Advanced',
          question: 'How do you prevent non-GPU pods from accidentally landing on expensive $12/hour GPU nodes in Kubernetes?',
          directAnswer:
            'Apply a Kubernetes Taint (`nvidia.com/gpu=present:NoSchedule`) to all GPU nodes, and add a matching Toleration plus `nodeSelector` and `limits: nvidia.com/gpu: 1` exclusively to GPU workload manifests.',
          explanation:
            'A `nodeSelector` alone only constrains where GPU pods go—it does NOT stop regular CPU pods (like FastAPI or Prometheus agents) from being scheduled onto idle GPU nodes if CPU nodes are momentarily full. Taints repel all pods unless they explicitly tolerate the taint, reserving GPU nodes strictly for GPU workloads (plus essential DaemonSets like the NVIDIA device plugin and log collectors).',
          realWorldContext:
            'Karpenter NodePools for GPU instances automatically attach the `nvidia.com/gpu:NoSchedule` taint to every provisioned `g5`/`g6e`/`p5` node.',
          followUps: [
            'What is the difference between `NoSchedule` and `NoExecute` taint effects?',
            'How does NVIDIA MIG (Multi-Instance GPU) let multiple pods share a single A100/H100 safely?',
          ],
          commonMistakes: [
            'Using only `nodeSelector` without taints, then wondering why a GPU node cannot scale down because a tiny CoreDNS or FastAPI pod landed on it.',
          ],
        },
        {
          id: 'iq-19-2-4',
          level: 'Senior',
          question: 'During a rolling update of your FastAPI RAG Deployment on EKS, users report occasional `502 Bad Gateway` and mid-sentence cutoffs on SSE streams. Walk through the exact root cause and fix.',
          directAnswer:
            'Kubernetes sends `SIGTERM` to a terminating pod in parallel with asynchronously removing its IP from ALB/kube-proxy endpoints, causing new requests to hit a dead socket while active SSE streams get killed prematurely. Fix with a `preStop` sleep hook, generous `terminationGracePeriodSeconds`, and graceful Uvicorn shutdown.',
          explanation:
            'When a pod terminates, `kubelet` sends `SIGTERM` immediately, while the AWS Load Balancer Controller takes 5–10 seconds to deregister the pod IP from the ALB target group. Adding `lifecycle.preStop: sleep 10` keeps the pod accepting/draining traffic until ALB stops sending new requests. Setting `terminationGracePeriodSeconds: 75` (greater than your max SSE response duration + `preStop`) lets Uvicorn finish streaming in-flight tokens before exiting cleanly.',
          realWorldContext:
            'This asynchronous endpoint-deregistration race condition is one of the most common causes of deployment-time 502 errors in Kubernetes.',
          followUps: [
            'How does a `PodDisruptionBudget` (PDB) protect availability during EKS node upgrades?',
            'Why should `preStop` sleep time be smaller than `terminationGracePeriodSeconds`?',
          ],
          commonMistakes: [
            'Leaving `terminationGracePeriodSeconds` at the default 30s when LLM streams routinely run 45–60 seconds.',
          ],
        },
      ],
      quiz: [
        {
          id: 'q-19-2-1',
          question: 'Which Kubernetes probe prevents a slow-loading 20 GB LLM container from being killed before model weights finish loading?',
          options: ['livenessProbe', 'readinessProbe', 'startupProbe', 'preStop hook'],
          correctIndex: 2,
          explanation: 'startupProbe disables liveness and readiness probes until the container finishes its initial startup sequence.',
        },
        {
          id: 'q-19-2-2',
          question: 'What Kubernetes mechanism ensures regular CPU pods cannot be scheduled onto expensive GPU worker nodes?',
          options: ['ConfigMaps', 'Node Taints + Pod Tolerations', 'ClusterIP Services', 'Ingress Annotations'],
          correctIndex: 1,
          explanation: 'Taints on GPU nodes repel all pods unless those pods declare a matching Toleration.',
        },
        {
          id: 'q-19-2-3',
          question: 'What does `helm upgrade --atomic` do if a new release’s pods fail readiness checks before the timeout?',
          options: [
            'Deletes the entire namespace',
            'Automatically rolls back to the previous working Helm revision',
            'Forces pods to become Ready anyway',
            'Scales replicas to zero',
          ],
          correctIndex: 1,
          explanation: 'The `--atomic` flag makes Helm wait for resources to become ready and automatically roll back to the last known-good revision on failure.',
        },
      ],
      flashcards: [
        {
          id: 'fc-19-2-1',
          front: 'KEDA vs Standard Kubernetes HPA',
          back: 'HPA scales primarily on CPU/RAM. KEDA scales on external event sources (SQS queue depth, Prometheus vLLM waiting requests) and supports scale-to-zero.',
          tag: 'Autoscaling',
        },
        {
          id: 'fc-19-2-2',
          front: 'Why add a `preStop: sleep 10` hook to FastAPI Pods?',
          back: 'Eliminates 502 errors during rolling updates by giving the ALB/Ingress time to deregister the pod IP before Uvicorn stops accepting connections.',
          tag: 'Zero-Downtime',
        },
        {
          id: 'fc-19-2-3',
          front: 'Kubernetes Requests vs Limits',
          back: 'Requests reserve guaranteed capacity for scheduling. Limits cap maximum usage (CPU is throttled; exceeding memory limit triggers OOMKill).',
          tag: 'Resource Management',
        },
      ],
    },
    {
      id: 'ch-19-3',
      moduleId: 'm19',
      number: '19.3',
      title: 'CI/CD Pipelines & End-to-End FastAPI RAG Deployment',
      subtitle: 'Git workflows, GitHub Actions CI/CD with OIDC, secret management, Rolling vs Blue-Green vs Canary rollouts, and production walkthrough',
      difficulty: 'Advanced',
      estimatedMinutes: 55,
      prerequisites: ['Chapter 19.1 Docker', 'Chapter 19.2 Kubernetes & Helm', 'Git Branching'],
      topicsCovered: [
        'Git Workflows: Trunk-Based Development vs GitFlow for rapid AI iteration',
        'GitHub Actions CI/CD: Lint (ruff), Unit/RAG Eval Tests, Docker Buildx, Trivy Scan, Push to ECR, Helm Deploy',
        'Secretless Cloud Auth via GitHub OIDC (zero static AWS keys)',
        'Deployment Strategies: Rolling Update vs Blue-Green vs Canary (with prompt/model rollouts)',
        'End-to-End Deployment Walkthrough of a Production FastAPI RAG Service',
      ],
      content: `## 1. Git Workflows for AI Engineering Teams

- **Trunk-Based Development (Recommended)**: Short-lived feature branches (<2 days) merged into \`main\` via Pull Requests gated by automated CI checks (lint, unit tests, deterministic prompt/retrieval regression evals). Every merge to \`main\` auto-deploys to \`staging\`; tagged releases or manual approvals promote the *exact same immutable Docker SHA* to \`production\`.
- **GitFlow**: Long-lived \`develop\` / \`release\` branches. Adds merge-conflict overhead; only justified for versioned SDKs or heavily regulated quarterly release cycles.

---

## 2. Production Deployment Strategies Compared

In GenAI systems, a bad release isn't just a 500 error—it can be a **silent prompt regression** that doubles token spend or increases hallucinations. Choosing the right rollout strategy limits blast radius.

| Strategy | How It Works | Blast Radius | Rollback Speed | Best GenAI Use Case |
| :--- | :--- | :--- | :--- | :--- |
| **Rolling Update** | Incrementally replaces old pods with new pods (e.g., 25% at a time) | Medium (mixed versions briefly coexist) | 30–90s (\`kubectl rollout undo\`) | Routine FastAPI bug fixes, dependency patches |
| **Blue-Green** | Spins up full parallel "Green" environment; flips ALB/Service traffic 100% after smoke tests | Low (verified before cutover); 2x infra cost during switch | Instant (<5s traffic flip back to Blue) | Major schema/vector-index migrations or framework upgrades |
| **Canary** | Routes 5% → 25% → 100% traffic to new version while monitoring error rate, TTFT, cost/req, and eval scores | **Lowest (1–5%)** | Instant (shift weight to 0%) | **New LLM versions, prompt rewrites, reranker/chunking changes** |

\`\`\`mermaid
flowchart LR
    PR["Pull Request"] --> CI["CI: Ruff Lint + Pytest\n+ Golden RAG Eval"]
    CI -->|"Merge to main"| Build["Docker Buildx + Trivy CVE Scan\nPush SHA to AWS ECR"]
    Build --> Stage["Deploy Staging (Helm)\nSmoke & Load Tests"]
    Stage -->|"Manual Approval / Auto-Gate"| Canary["Canary Prod (5% Traffic)\nMonitor P95 TTFT, 5xx, Faithfulness"]
    Canary -->|"Metrics Healthy"| Full["100% Production Traffic"]
    Canary -->|"Regression Detected"| Rollback["Instant Rollback to Previous SHA"]
\`\`\`

---

## 3. Complete GitHub Actions CI/CD Pipeline (OIDC + ECR + Helm)

Notice three production best practices:
1. **OIDC Federation (\`role-to-assume\`)**: Zero long-lived \`AWS_ACCESS_KEY_ID\` stored in GitHub Secrets.
2. **Build Once, Deploy Everywhere**: The exact immutable \`sha-<commit>\` image tested in staging is promoted to production.
3. **Security Gate**: Trivy fails the pipeline on \`CRITICAL\` OS/Python CVEs before the image ever reaches production.

\`\`\`yaml
name: CI/CD FastAPI RAG Service

on:
  pull_request:
    branches: [main]
  push:
    branches: [main]

permissions:
  id-token: write # Required for AWS OIDC federation
  contents: read

env:
  AWS_REGION: us-east-1
  ECR_REPO: genai-rag-api

jobs:
  lint-and-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: astral-sh/setup-uv@v4
      - name: Install dependencies
        run: uv sync --frozen
      - name: Lint & Typecheck
        run: |
          uv run ruff check src tests
          uv run mypy src
      - name: Unit Tests & Offline RAG Retrieval Eval
        run: uv run pytest tests/ -q --cov=src

  build-scan-push:
    needs: lint-and-test
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    outputs:
      image_tag: \${{ steps.meta.outputs.tag }}
    steps:
      - uses: actions/checkout@v4
      - name: Configure AWS Credentials via OIDC
        uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::123456789012:role/github-actions-deploy
          aws-region: \${{ env.AWS_REGION }}

      - name: Login to Amazon ECR
        id: login-ecr
        uses: aws-actions/amazon-ecr-login@v2

      - name: Set Immutable SHA Tag
        id: meta
        run: echo "tag=sha-\${GITHUB_SHA::8}" >> "\$GITHUB_OUTPUT"

      - name: Build & Push Docker Image (Buildx Cache)
        uses: docker/build-push-action@v6
        with:
          context: .
          push: true
          tags: \${{ steps.login-ecr.outputs.registry }}/\${{ env.ECR_REPO }}:\${{ steps.meta.outputs.tag }}
          cache-from: type=gha
          cache-to: type=gha,mode=max

      - name: Trivy Container Vulnerability Scan
        uses: aquasecurity/trivy-action@0.28.0
        with:
          image-ref: \${{ steps.login-ecr.outputs.registry }}/\${{ env.ECR_REPO }}:\${{ steps.meta.outputs.tag }}
          severity: CRITICAL
          exit-code: "1"

  deploy-prod:
    needs: build-scan-push
    runs-on: ubuntu-latest
    environment: production # Requires manual reviewer approval in GitHub
    steps:
      - uses: actions/checkout@v4
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::123456789012:role/github-actions-eks-deploy
          aws-region: \${{ env.AWS_REGION }}

      - name: Update kubeconfig & Atomic Helm Deploy
        run: |
          aws eks update-kubeconfig --region \${{ env.AWS_REGION }} --name genai-prod-eks
          helm upgrade --install rag-api ./charts/rag-api \\
            --namespace genai-prod \\
            -f ./charts/rag-api/values-prod.yaml \\
            --set image.tag=\${{ needs.build-scan-push.outputs.image_tag }} \\
            --atomic --timeout 5m
\`\`\`

---

## 4. End-to-End Walkthrough: FastAPI RAG from Local Commit to Production

1. **Local Dev**: Engineer modifies chunking overlap and prompt template, runs \`docker compose up -d\`, and validates retrieval recall locally against Postgres \`pgvector\` + Redis.
2. **Pull Request CI**: GitHub Actions runs \`ruff\`, \`mypy\`, unit tests, and an automated **Golden Dataset RAG Eval** (checking Recall@5 >= 0.85 and Faithfulness >= 0.90).
3. **Artifact Build**: On merge to \`main\`, GitHub Actions builds the multi-stage Docker image, scans it with Trivy, and pushes \`ecr/.../rag-api:sha-9f8e7d6\`.
4. **Staging Verification**: Helm deploys \`sha-9f8e7d6\` to \`genai-staging\`, runs automated smoke tests against \`/v1/chat/stream\` and \`/readyz\`.
5. **Production Canary & Promotion**: After reviewer approval, Argo Rollouts / ALB weighted target groups shift 5% of prod traffic to \`sha-9f8e7d6\`. Once CloudWatch/Langfuse confirm P95 TTFT < 1.5s, 5xx < 0.1%, and token cost within +10% baseline, traffic promotes to 100%.
`,
      keyConcepts: [
        'Use Trunk-Based Development with PR-gated CI checks including both code tests and automated RAG evaluation gates',
        'Authenticate GitHub Actions to AWS using short-lived OIDC tokens instead of static IAM access keys',
        'Follow Build Once, Deploy Everywhere: promote the exact same immutable Git SHA container tag from staging to production',
        'Use Canary rollouts (5% -> 25% -> 100%) for prompt/model/retrieval changes to catch silent quality or cost regressions safely',
        'Scan container images for CRITICAL CVEs with Trivy before deployment and use `helm upgrade --atomic` for auto-rollback',
      ],
      quickRevision: [
        'OIDC eliminates static AWS credentials in GitHub Secrets—tokens expire in minutes and are scoped to specific repos/branches.',
        'Rolling = lowest infra cost; Blue-Green = instant cutover & 2x temporary infra; Canary = lowest blast radius for AI quality/cost validation.',
        'Always separate GitHub `staging` and `production` Environments with required reviewers and branch protection rules.',
        'Never rebuild a Docker image separately for staging and production—rebuilding can pull different transitive Python packages!',
      ],
      commonMistakes: [
        'Storing root or long-lived IAM user keys (`AWS_ACCESS_KEY_ID`) in GitHub Secrets instead of using OIDC.',
        'Running live, non-deterministic frontier LLM API calls in every PR unit test without mocking or budget caps, making CI flaky and expensive.',
        'Rebuilding the Docker image again during the production deploy job instead of promoting the exact SHA artifact verified in staging.',
      ],
      realWorldApplications: [
        'SaaS AI teams using GitHub Actions + Argo Rollouts to automatically abort a Canary prompt rollout if Langfuse faithfulness drops or token cost/request spikes >20%.',
        'Fintech engineering orgs enforcing OIDC + Trivy CVE gates + signed container images (Cosign) for SOC 2 Type II compliance.',
      ],
      interviewQuestions: [
        {
          id: 'iq-19-3-1',
          level: 'Beginner',
          question: 'Why should a CI/CD pipeline promote the exact same Docker image SHA from staging to production instead of rebuilding the image for production?',
          directAnswer:
            'Rebuilding the image can silently pull newer OS patches or transitive Python packages, meaning the binary deployed to production is no longer the exact artifact you tested in staging.',
          explanation:
            'The "Build Once, Deploy Everywhere" principle guarantees binary parity. Environment-specific settings (DB URLs, Redis hosts, Bedrock model IDs, log levels) are injected at runtime via ConfigMaps and Secrets—never baked into the image.',
          realWorldContext:
            'Teams pass the immutable `sha-<8chars>` tag from the build job output directly into both staging and production Helm deploy jobs.',
          followUps: [
            'How do you handle frontend environment variables vs backend environment variables under this rule?',
            'What is the difference between a Docker tag and a SHA-256 image digest (`@sha256:...`)?',
          ],
          commonMistakes: [
            'Baking `ENVIRONMENT=staging` or `.env.prod` into separate Dockerfiles.',
          ],
        },
        {
          id: 'iq-19-3-2',
          level: 'Intermediate',
          question: 'Compare Rolling Updates, Blue-Green, and Canary deployments. Which is best when upgrading your RAG system from Claude 3.5 to a new model version?',
          directAnswer:
            'Canary deployment is best for model or prompt upgrades because it exposes only 1–5% of live users to the new model while you compare latency (TTFT), token cost, tool-call validity, and user thumbs-up/down rates before full rollout.',
          explanation:
            'Rolling updates quickly expose a large fraction of users to silent quality regressions (e.g., broken JSON tool calls or verbose outputs that double costs) because HTTP status codes still return `200 OK`. Blue-Green is great for instant 100% cutover on infra migrations, but Canary gives controlled real-traffic A/B telemetry with automated rollback if AI quality metrics regress.',
          realWorldContext:
            'Argo Rollouts on EKS or ALB weighted target groups on ECS make 5% -> 25% -> 100% Canary progressions straightforward.',
          followUps: [
            'What metrics would you monitor during a 30-minute Canary bake window for an LLM service?',
            'How do you ensure a single user’s multi-turn conversation stays pinned to the same Canary version?',
          ],
          commonMistakes: [
            'Judging a GenAI Canary solely by HTTP 5xx error rates—hallucinations and 3x cost spikes return HTTP 200!',
          ],
        },
        {
          id: 'iq-19-3-3',
          level: 'Advanced',
          question: 'How does GitHub Actions OIDC authentication to AWS work, and why is it strictly better than storing AWS access keys in GitHub Secrets?',
          directAnswer:
            'GitHub generates a short-lived signed JWT containing the repo, branch, and environment claims; AWS STS validates that JWT against an IAM OIDC Identity Provider and issues temporary credentials scoped to a specific IAM Role—eliminating static keys that can leak or go unrotated.',
          explanation:
            'With OIDC, you configure the IAM Role Trust Policy to accept tokens *only* from `repo:my-org/rag-api:environment:production`. Even if a contributor opens a malicious PR from a fork, AWS STS rejects the token because the `sub` claim does not match the protected `production` environment.',
          realWorldContext:
            'Security teams now flag static IAM keys in CI as high-severity audit findings; OIDC is the standard for AWS, GCP Workload Identity Federation, and Azure Federated Credentials.',
          followUps: [
            'What happens if you misconfigure the IAM trust policy `sub` condition to `repo:my-org/*`?',
            'Why does the workflow YAML require `permissions: id-token: write`?',
          ],
          commonMistakes: [
            'Using overly broad wildcard `sub` claims in the AWS IAM trust policy, allowing any feature branch to assume the production deploy role.',
          ],
        },
        {
          id: 'iq-19-3-4',
          level: 'Senior',
          question: 'Design a CI/CD evaluation gate for a RAG service that catches prompt and retrieval regressions on Pull Requests without making CI slow or costing $50 per commit.',
          directAnswer:
            'Use a tiered evaluation pyramid: fast deterministic unit tests + mocked LLM calls on every commit (<30s), a small curated 30–50 query golden retrieval/eval set using a cheap judge model on PRs touching prompts/retrieval (~2 min, <$0.20), and full 500-query nightly + pre-prod evals.',
          explanation:
            'Running a 1,000-question LLM-as-a-judge suite on every typo fix breaks developer velocity and burns budget. Trigger the PR eval job via GitHub Actions `paths:` filters (`prompts/**`, `retrieval/**`), cache embeddings for the static test corpus, measure deterministic retrieval metrics (Recall@5, MRR) first, and run LLM-as-a-judge faithfulness/relevance on a stratified 50-case golden set with a statistical threshold to avoid flaky single-sample failures.',
          realWorldContext:
            'Teams integrate DeepEval, Ragas, or Promptfoo directly into GitHub Actions, posting a Markdown diff table of score/cost/latency deltas right onto the Pull Request.',
          followUps: [
            'How do you prevent non-deterministic LLM judge variance from causing flaky CI failures?',
            'How do you version your golden evaluation dataset alongside code?',
          ],
          commonMistakes: [
            'Failing PRs on a 0.5% drop on a 10-question test set where LLM non-determinism alone creates +/-5% noise.',
          ],
        },
      ],
      quiz: [
        {
          id: 'q-19-3-1',
          question: 'Which deployment strategy is best suited for rolling out a major prompt or LLM model upgrade while limiting user blast radius and measuring quality/cost deltas?',
          options: ['Recreate (downtime)', 'Canary Deployment', 'Manual SSH copy', 'Force-pushing :latest'],
          correctIndex: 1,
          explanation: 'Canary deployments route a small percentage (e.g., 5%) of live traffic to the new model/prompt while comparing latency, cost, and quality metrics before full rollout.',
        },
        {
          id: 'q-19-3-2',
          question: 'Why is `permissions: id-token: write` required in a GitHub Actions workflow deploying to AWS via OIDC?',
          options: [
            'To allow GitHub to commit code back to main',
            'To allow the workflow runner to request a short-lived OIDC JWT to exchange with AWS STS',
            'To bypass Trivy vulnerability scanning',
            'To unlock GPU runners',
          ],
          correctIndex: 1,
          explanation: 'GitHub Actions requires `id-token: write` to mint the signed OIDC JWT that AWS STS exchanges for temporary IAM role credentials.',
        },
        {
          id: 'q-19-3-3',
          question: 'What is the primary danger of evaluating a GenAI Canary deployment ONLY on HTTP 5xx error rates?',
          options: [
            'HTTP 5xx metrics do not exist in Kubernetes',
            'Hallucinations, broken JSON formatting, and 3x token cost spikes still return HTTP 200 OK',
            'Canary deployments cannot emit HTTP status codes',
            'ALB blocks 5xx metrics on SSE streams',
          ],
          correctIndex: 1,
          explanation: 'AI regressions are frequently semantic or economic—models return HTTP 200 while hallucinating, ignoring instructions, or generating runaway tokens.',
        },
      ],
      flashcards: [
        {
          id: 'fc-19-3-1',
          front: 'Build Once, Deploy Everywhere',
          back: 'Build a single immutable Docker image tagged by Git SHA, verify it in staging, and promote that exact artifact to production—injecting environment config at runtime.',
          tag: 'CI/CD',
        },
        {
          id: 'fc-19-3-2',
          front: 'GitHub Actions OIDC vs Static AWS Keys',
          back: 'OIDC exchanges a short-lived signed JWT for temporary AWS STS credentials scoped to a specific repo/environment—eliminating leaked static IAM keys.',
          tag: 'CI/CD Security',
        },
        {
          id: 'fc-19-3-3',
          front: 'Blue-Green vs Canary Rollout',
          back: 'Blue-Green switches 100% traffic instantly to a full parallel stack (2x temp cost). Canary shifts 5% -> 25% -> 100% incrementally to minimize blast radius.',
          tag: 'Deployments',
        },
      ],
    },
  ],
};
