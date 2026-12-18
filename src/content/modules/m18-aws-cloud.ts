import type { Module } from '../../types/curriculum';

export const module18AwsCloud: Module = {
  id: 'm18',
  number: 18,
  slug: 'aws-cloud-ai-infrastructure',
  title: 'AWS Cloud & AI Infrastructure',
  shortTitle: 'AWS & Cloud AI',
  description:
    'Design resilient, secure, and cost-efficient cloud infrastructure for Generative AI workloads across AWS, Azure, and Google Cloud.',
  phase: 'Agentic & Production AI',
  difficulty: 'Intermediate',
  estimatedHours: 6,
  prerequisites: ['Python & FastAPI Backend Engineering', 'RAG Systems & Vector Databases'],
  chapters: [
    {
      id: 'ch-18-1',
      moduleId: 'm18',
      number: '18.1',
      title: 'Cloud Computing Fundamentals & Distributed Reliability',
      subtitle: 'Service models, global fault-isolation domains, scaling patterns, and L4/L7 load balancing for AI services',
      difficulty: 'Intermediate',
      estimatedMinutes: 45,
      prerequisites: ['Networking Basics (HTTP/TCP/DNS)', 'Backend API Design'],
      topicsCovered: [
        'IaaS, PaaS, and SaaS responsibility boundaries',
        'Public, Private, and Hybrid cloud deployment models',
        'Regions, Availability Zones (AZs), and Edge Locations',
        'Vertical vs Horizontal scalability and Elasticity',
        'High Availability (HA) vs Fault Tolerance (FT) and SLA math',
        'Application Load Balancer (ALB) vs Network Load Balancer (NLB) for streaming LLMs',
      ],
      content: `## 1. Cloud Service Models: IaaS, PaaS, and SaaS

Production GenAI systems rarely live in a single abstraction tier. Understanding the **Shared Responsibility Model** across IaaS, PaaS, and SaaS determines how much operational burden your team carries versus how much control you retain over GPU kernels, network topology, and data residency.

| Model | What You Manage | What Provider Manages | GenAI Examples | Trade-off |
| :--- | :--- | :--- | :--- | :--- |
| **IaaS** (Infrastructure) | OS, CUDA drivers, Docker/K8s, vLLM/TGI, model weights, scaling | Physical servers, hypervisor, networking, datacenter power | AWS EC2 (\`g5.12xlarge\`, \`p5.48xlarge\`), GCP Compute Engine | Max control & lowest per-token cost at high utilization; highest ops overhead |
| **PaaS** (Platform) | App code, prompts, RAG logic, env config, scaling policies | OS patching, runtime, container orchestration, load balancing | AWS ECS Fargate, SageMaker Endpoints, AWS Bedrock, Vertex AI | Faster time-to-production; less low-level kernel/driver tuning |
| **SaaS** (Software) | Users, workspace settings, API keys, data governance | Entire application stack, model hosting, uptime | ChatGPT Enterprise, Claude for Work, Pinecone Serverless | Zero infra ops; vendor lock-in & stricter compliance review |

### Deployment Models: Public, Private, and Hybrid
- **Public Cloud**: Multi-tenant physical hardware logically isolated via hypervisors (AWS Nitro) and Virtual Private Clouds (VPCs). Ideal for bursty AI workloads and instant access to H100/A100 clusters.
- **Private Cloud**: Dedicated single-tenant infrastructure (on-premises datacenter or AWS Outposts). Chosen by defense, healthcare, or quantitative finance teams with strict data-sovereignty or fixed-cost GPU cluster requirements.
- **Hybrid Cloud**: Sensitive PII/PHI embeddings or document stores remain on-premises, connected via **AWS Direct Connect** or encrypted IPSec VPN to cloud GPU inference clusters or AWS Bedrock via **PrivateLink** (traffic never traverses the public internet).

---

## 2. Global Infrastructure: Regions, Availability Zones, and Edge Locations

Cloud providers isolate failure domains hierarchically so a power outage or fiber cut in one datacenter does not take down an entire geographic region.

\`\`\`mermaid
flowchart TB
    User["Global Users"] --> Edge["CloudFront / Route 53 Edge Location"]
    Edge --> ALB["Multi-AZ Application Load Balancer (us-east-1)"]
    subgraph Region["AWS Region: us-east-1 (N. Virginia)"]
        subgraph AZ1["Availability Zone 1 (us-east-1a)"]
            API1["FastAPI RAG Pod"]
            DB1[("Aurora Primary + pgvector")]
        end
        subgraph AZ2["Availability Zone 2 (us-east-1b)"]
            API2["FastAPI RAG Pod"]
            DB2[("Aurora Read Replica")]
        end
        subgraph AZ3["Availability Zone 3 (us-east-1c)"]
            API3["FastAPI RAG Pod"]
            Cache[("ElastiCache Redis Multi-AZ")]
        end
    end
    ALB --> API1
    ALB --> API2
    ALB --> API3
    API1 --> DB1
    API2 --> DB2
    DB1 -.->|"Sync / Low-Latency Replication (<2ms)"| DB2
\`\`\`

- **Region**: A physical geographical area (e.g., \`us-east-1\`, \`eu-central-1\`) containing at least 3 isolated Availability Zones. Data stays inside the region unless you explicitly replicate it (critical for GDPR/HIPAA).
- **Availability Zone (AZ)**: One or more discrete datacenters with redundant power, cooling, and networking, spaced kilometers apart (far enough to avoid local disasters, close enough for <2ms synchronous database replication).
- **Edge Locations (PoPs)**: Hundreds of global caching points (CloudFront, Route 53) that terminate TLS close to the user, cutting initial handshake latency before routing to your origin region.

---

## 3. Scalability, Elasticity, High Availability, and Fault Tolerance

These four terms are frequently conflated in architecture interviews—distinguishing them precisely is a senior-level signal:

1. **Vertical Scalability (Scale Up)**: Increasing capacity of a single node (e.g., moving from \`g5.xlarge\` with 1x A10G 24GB VRAM to \`g5.12xlarge\` with 4x A10G 96GB VRAM). Necessary when a single 70B parameter model cannot fit in one GPU's VRAM and requires tensor parallelism across GPUs on the same NVLink/PCIe bus. Hits a hard hardware ceiling and requires downtime to resize.
2. **Horizontal Scalability (Scale Out)**: Adding more stateless replicas behind a load balancer (e.g., scaling from 2 to 20 FastAPI RAG pods or vLLM replicas). Virtually unbounded capacity and zero-downtime upgrades.
3. **Elasticity**: The *automated* ability to scale out during traffic spikes (e.g., Monday 9 AM enterprise chat surge) and **scale back in** when demand drops, minimizing GPU idle burn.
4. **High Availability (HA)**: Designing systems so downtime is minimized (e.g., 99.95% SLA = ~4.38 hours/year max downtime). Brief failover interruption (seconds) is acceptable (e.g., RDS Multi-AZ promoting a standby).
5. **Fault Tolerance (FT)**: Designing systems to operate with **zero service interruption** even when a component fails mid-request (e.g., Active-Active multi-AZ stateless gateways + LLM provider fallback from Bedrock Claude to Azure OpenAI on HTTP 429/503).

### Composite Availability Math
When components are in **series** (all must work), availabilities multiply:
$$A_{\\text{series}} = A_1 \\times A_2 \\times A_3$$
If your API Gateway (99.95%), Vector DB (99.9%), and LLM Provider (99.9%) are chained without fallbacks: $0.9995 \\times 0.999 \\times 0.999 = 99.75\\%$ (~22 hours downtime/year).

When redundant components are in **parallel** (either can serve), failure probabilities multiply:
$$A_{\\text{parallel}} = 1 - (1 - A_1)(1 - A_2)$$
Two independent LLM inference providers each at 99.9% availability in an active-fallback router yield $1 - (0.001 \\times 0.001) = 99.9999\\%$ (~31 seconds/year).

---

## 4. Load Balancing for GenAI: ALB vs NLB

LLM responses often stream over **Server-Sent Events (SSE)** or **WebSockets** for 10–90 seconds. Choosing the right load balancer and tuning timeouts prevents dropped streams.

| Feature | Application Load Balancer (ALB) | Network Load Balancer (NLB) |
| :--- | :--- | :--- |
| **OSI Layer** | Layer 7 (HTTP/HTTPS, HTTP/2, gRPC, WebSockets) | Layer 4 (TCP, UDP, TLS passthrough) |
| **Routing Intelligence** | Path-based (\`/v1/chat\`, \`/v1/embed\`), header-based, host-based | IP/Port only |
| **Latency & Throughput** | Sub-millisecond overhead; handles typical REST/SSE | Ultra-low microsecond latency; millions of req/sec |
| **Static IP / PrivateLink** | Dynamic IPs (DNS-based) | Static Elastic IP per AZ; required for AWS PrivateLink |
| **GenAI Sweet Spot** | FastAPI RAG gateways, SSE streaming (raise idle timeout from 60s to 300s), JWT/OIDC auth | Internal gRPC traffic to vLLM/Triton clusters, high-throughput vector DB proxies |

### Production Configuration Example: Terraform ALB for Streaming FastAPI RAG
\`\`\`hcl
resource "aws_lb" "rag_alb" {
  name               = "genai-rag-alb"
  internal           = false
  load_balancer_type = "application"
  security_groups    = [aws_security_group.alb_sg.id]
  subnets            = var.public_subnet_ids

  # Critical for long-running LLM SSE / agentic streaming responses
  idle_timeout               = 300
  enable_deletion_protection = true
}

resource "aws_lb_target_group" "rag_api_tg" {
  name        = "genai-rag-api-tg"
  port        = 8000
  protocol    = "HTTP"
  vpc_id      = var.vpc_id
  target_type = "ip" # Required for ECS Fargate & EKS awsvpc mode

  health_check {
    path                = "/healthz"
    interval            = 15
    timeout             = 5
    healthy_threshold   = 2
    unhealthy_threshold = 3
    matcher             = "200"
  }

  # Drain in-flight SSE streams cleanly during deployments
  deregistration_delay = 60
}
\`\`\`
`,
      keyConcepts: [
        'IaaS vs PaaS vs SaaS controls the trade-off between GPU customization and operational overhead',
        'Regions provide geographic data residency; Availability Zones provide isolated fault domains with <2ms latency',
        'Vertical scaling solves single-model VRAM limits; horizontal scaling solves concurrent request throughput',
        'High Availability tolerates brief failover; Fault Tolerance eliminates user-visible interruption',
        'ALB (L7) handles HTTP/SSE routing and must have idle_timeout raised above default 60s for streaming LLMs',
      ],
      quickRevision: [
        'Series availability multiplies (weakens SLA); parallel redundancy multiplies failure rates (strengthens SLA).',
        'Use ALB for path/header routing, WAF integration, and SSE streaming; use NLB for ultra-low-latency TCP/gRPC and AWS PrivateLink.',
        'Set ALB deregistration_delay >= max expected streaming duration so rolling deploys do not cut off mid-generation tokens.',
        'Always span stateless APIs and managed databases across at least 2–3 Availability Zones.',
      ],
      commonMistakes: [
        'Leaving ALB idle_timeout at the default 60 seconds, causing 504 Gateway Timeout errors on slow reasoning models (e.g., o1/R1/extended thinking) before the first token arrives.',
        'Confusing Multi-AZ (High Availability within a region) with Multi-Region (Disaster Recovery & global latency reduction).',
        'Assuming horizontal scaling fixes a model that OOMs on a single GPU—VRAM capacity requires vertical scaling or tensor parallelism.',
      ],
      realWorldApplications: [
        'Enterprise AI gateways deploying multi-AZ ALBs with active-passive failover across AWS Bedrock regions to guarantee 99.99% uptime.',
        'Healthcare RAG platforms using Hybrid Cloud (Direct Connect + PrivateLink) so patient records never touch the public internet.',
      ],
      interviewQuestions: [
        {
          id: 'iq-18-1-1',
          level: 'Beginner',
          question: 'What is the difference between an AWS Region and an Availability Zone, and why should an AI API span multiple AZs?',
          directAnswer:
            'A Region is a geographical area (like us-east-1) containing multiple isolated Availability Zones (discrete datacenters with independent power and networking). Deploying across multiple AZs ensures your AI API stays online if an entire datacenter loses power or connectivity.',
          explanation:
            'AZs within a Region are connected by high-bandwidth, low-latency (<2ms) private fiber, allowing synchronous database replication and seamless load balancing across zones. If you deploy all FastAPI pods and your vector database in a single AZ, a local hardware or power failure causes complete downtime.',
          realWorldContext:
            'Production RAG architectures run ECS/EKS tasks across 2–3 AZs behind an ALB, paired with Multi-AZ RDS Aurora so failover happens automatically in under 30 seconds.',
          followUps: [
            'When would you deploy Multi-Region instead of Multi-AZ?',
            'Does cross-AZ data transfer incur extra AWS charges?',
          ],
          commonMistakes: [
            'Thinking an Availability Zone is just a single server rack rather than one or more isolated datacenters.',
            'Forgetting cross-AZ data transfer fees (~$0.01/GB each way) when chattily querying vector databases across zones.',
          ],
        },
        {
          id: 'iq-18-1-2',
          level: 'Intermediate',
          question: 'When should you choose vertical scaling vs horizontal scaling for a self-hosted LLM inference service?',
          directAnswer:
            'Use vertical scaling (larger GPU or multi-GPU node) when a model’s weights + KV cache do not fit in a single GPU’s VRAM. Use horizontal scaling (more identical GPU replicas) to increase concurrent user throughput and achieve high availability.',
          explanation:
            'A 70B parameter model in FP16 requires ~140 GB of VRAM just for weights, which cannot fit on a single 24 GB A10G GPU no matter how many replicas you add—you must vertically scale to a multi-GPU node (e.g., 4x or 8x A100/H100) using tensor parallelism. Once a single replica runs smoothly, you scale horizontally behind a load balancer to handle higher QPS and survive node failures.',
          realWorldContext:
            'Serving Llama-3-70B via vLLM typically uses vertical scaling to 4x A100-80GB per replica (TP=4), then horizontal autoscaling from 2 to 10 replicas based on KV-cache utilization.',
          followUps: [
            'How does quantization (AWQ/FP8) change your vertical scaling requirement?',
            'What metric should trigger horizontal scaling for LLM pods instead of CPU utilization?',
          ],
          commonMistakes: [
            'Scaling GPU pods horizontally using CPU utilization, which stays near 15% even when the GPU is 100% saturated.',
            'Trying to split a single model across separate network-connected EC2 instances instead of intra-node NVLink GPUs, destroying token latency.',
          ],
        },
        {
          id: 'iq-18-1-3',
          level: 'Advanced',
          question: 'Why do streaming LLM APIs frequently fail with 504 Gateway Timeout behind an AWS ALB, and how do you fix it?',
          directAnswer:
            'ALBs default to a 60-second idle timeout and close connections if no bytes are transmitted during that window—common with long-context prompts or reasoning models that think before emitting the first token. Fix this by raising ALB idle_timeout, emitting SSE keep-alive comments, and configuring deregistration_delay.',
          explanation:
            'During prefill of a 100k-token prompt or multi-step agentic tool calls, the backend may not send HTTP body bytes for >60 seconds. Raising the ALB idle timeout to 300s helps, but sending periodic Server-Sent Event comment frames (`: keep-alive\\n\\n`) every 15 seconds keeps both the ALB and intermediate corporate proxies alive indefinitely.',
          codeExample: `import asyncio
from fastapi.responses import StreamingResponse

async def sse_with_heartbeat(token_stream):
    queue = asyncio.Queue()
    async def producer():
        async for chunk in token_stream:
            await queue.put(f"data: {chunk}\\n\\n")
        await queue.put(None)

    task = asyncio.create_task(producer())
    try:
        while True:
            try:
                item = await asyncio.wait_for(queue.get(), timeout=15.0)
                if item is None:
                    break
                yield item
            except asyncio.TimeoutError:
                yield ": keep-alive\\n\\n"  # Prevents ALB/proxy idle timeout
    finally:
        task.cancel()`,
          codeLanguage: 'python',
          realWorldContext:
            'Reasoning models and deep-research agents often spend 30–120 seconds executing tool calls before streaming the final answer.',
          followUps: [
            'How do you prevent rolling deployments from cutting off active 2-minute SSE streams?',
            'When would you switch from SSE to WebSockets or async polling (SQS + WebSocket)?',
          ],
          commonMistakes: [
            'Only increasing the FastAPI/Uvicorn timeout while forgetting the ALB, Nginx ingress, or CloudFront origin read timeout.',
            'Returning buffered responses in Nginx/CloudFront by forgetting `X-Accel-Buffering: no` and `Cache-Control: no-cache`.',
          ],
        },
        {
          id: 'iq-18-1-4',
          level: 'Senior',
          question: 'Design a 99.99% available GenAI architecture when your upstream LLM API only guarantees a 99.9% SLA.',
          directAnswer:
            'Eliminate single points of failure by introducing parallel redundancy: an AI Gateway with circuit breakers that fails over across multiple regions and/or secondary LLM providers, backed by semantic caching and graceful degradation.',
          explanation:
            'Because series availability cannot exceed the weakest link (99.9% = 8.76h downtime/year), achieving 99.99% (52.6m/year) requires parallelizing the LLM dependency. Route primary traffic to Region A (e.g., Bedrock us-east-1), automatically fail over on 429/5xx or elevated P99 latency to Region B (us-west-2) or a secondary provider (Azure OpenAI / Vertex AI) with prompt-compatible fallback models. Add a Redis semantic cache to serve frequent queries even during total upstream outages.',
          realWorldContext:
            'Customer-facing support copilots use LiteLLM or custom Envoy/FastAPI gateways with exponential backoff, jitter, and multi-region Bedrock Cross-Region Inference profiles.',
          followUps: [
            'How do you handle prompt-format and quality differences when failing over from Claude to GPT-4o?',
            'How do you avoid retry storms amplifying an upstream outage?',
          ],
          commonMistakes: [
            'Implementing naive synchronous retries without circuit breakers or jitter, causing thread/connection pool exhaustion during provider outages.',
            'Failing to test failover paths regularly, discovering during an outage that the secondary region lacks quota (TPM/RPM) for production load.',
          ],
        },
      ],
      quiz: [
        {
          id: 'q-18-1-1',
          question: 'Which cloud model gives you direct control over CUDA drivers, vLLM versions, and OS-level kernel tuning?',
          options: ['SaaS', 'PaaS', 'IaaS', 'FaaS'],
          correctIndex: 2,
          explanation: 'IaaS (e.g., EC2 GPU instances) gives you root access to the OS, drivers, and runtime stack, whereas PaaS and SaaS abstract those layers away.',
        },
        {
          id: 'q-18-1-2',
          question: 'Two independent LLM providers each have 99.9% availability. If your gateway fails over cleanly between them in parallel, what is the theoretical combined availability?',
          options: ['99.8%', '99.9%', '99.99%', '99.9999%'],
          correctIndex: 3,
          explanation: 'Parallel availability is 1 - (1 - 0.999) * (1 - 0.999) = 1 - 0.000001 = 99.9999%.',
        },
        {
          id: 'q-18-1-3',
          question: 'Which AWS load balancer operates at Layer 7 and supports HTTP path-based routing and WAF integration for a FastAPI RAG service?',
          options: ['Network Load Balancer (NLB)', 'Application Load Balancer (ALB)', 'Gateway Load Balancer (GWLB)', 'NAT Gateway'],
          correctIndex: 1,
          explanation: 'ALB operates at Layer 7 (HTTP/HTTPS/gRPC/WebSockets), enabling path/header routing and AWS WAF attachment.',
        },
      ],
      flashcards: [
        {
          id: 'fc-18-1-1',
          front: 'High Availability (HA) vs Fault Tolerance (FT)',
          back: 'HA minimizes downtime with fast automated failover (seconds of brief disruption acceptable). FT eliminates user-visible disruption entirely via active-active redundancy.',
          tag: 'Reliability',
        },
        {
          id: 'fc-18-1-2',
          front: 'Vertical vs Horizontal Scaling for LLMs',
          back: 'Vertical scaling adds VRAM/GPUs to one node so large models fit in memory. Horizontal scaling adds more replicas behind a load balancer to handle more concurrent requests.',
          tag: 'Scalability',
        },
        {
          id: 'fc-18-1-3',
          front: 'Why raise ALB idle_timeout for GenAI?',
          back: 'Default ALB idle_timeout is 60s. Reasoning models and large-context prefill can pause >60s before sending bytes, causing 504 errors unless timeout is raised and SSE keep-alives are emitted.',
          tag: 'Load Balancing',
        },
      ],
    },
    {
      id: 'ch-18-2',
      moduleId: 'm18',
      number: '18.2',
      title: 'Core AWS Services for AI Applications',
      subtitle: 'Compute, networking, storage, databases, messaging, security, and observability mapped to production GenAI workloads',
      difficulty: 'Intermediate',
      estimatedMinutes: 60,
      prerequisites: ['Chapter 18.1 Cloud Fundamentals', 'Basic AWS Console/CLI Familiarity'],
      topicsCovered: [
        'Compute: EC2 GPU instances, Lambda, ECS Fargate, EKS, and ECR',
        'Networking & Edge: VPC, Public/Private Subnets, NAT Gateway, VPC Endpoints, Route 53, ALB',
        'Storage & Databases: S3, RDS/Aurora with pgvector, DynamoDB, ElastiCache Redis',
        'Async Orchestration: SQS, SNS, and AWS Step Functions for ingestion pipelines',
        'Security & Observability: IAM Least Privilege, Secrets Manager, CloudWatch, CloudTrail',
      ],
      content: `## 1. End-to-End AWS Architecture for a Production GenAI Platform

A production GenAI application is never "just an LLM call." It combines a synchronous serving path (low-latency chat/RAG) with an asynchronous document ingestion pipeline, secure private networking, and full auditability.

\`\`\`mermaid
flowchart LR
    User["Client / Web App"] --> R53["Route 53 DNS"] --> ALB["Application Load Balancer"]
    subgraph VPC["Production VPC (10.0.0.0/16)"]
        subgraph Pub["Public Subnets"]
            ALB
            NAT["NAT Gateway"]
        end
        subgraph Priv["Private Subnets (No Public IPs)"]
            ECS["ECS Fargate / EKS\n(FastAPI RAG API)"]
            Redis[("ElastiCache Redis\n(Semantic Cache & Rate Limits)")]
            Aurora[("Aurora PostgreSQL\n(pgvector + Metadata)")]
            DDB[("DynamoDB\n(Chat History & Sessions)")]
            Worker["Lambda / ECS Workers\n(Chunking & Embedding)"]
        end
        VPCE["VPC PrivateLink Endpoints\n(S3, Bedrock, Secrets Mgr)"]
    end
    ALB --> ECS
    ECS --> Redis
    ECS --> Aurora
    ECS --> DDB
    ECS --> VPCE
    VPCE --> Bedrock["AWS Bedrock / SageMaker"]
    S3[("S3 Bucket\n(Raw PDFs & Artifacts)")] -->|"ObjectCreated Event"| SQS["SQS Queue + DLQ"]
    SQS --> Worker
    Worker --> Aurora
    Worker --> VPCE
    ECS -.->|"Metrics & Logs"| CW["CloudWatch"]
\`\`\`

---

## 2. Compute & Container Services

| AWS Service | What It Does | Best GenAI Use Case | Key Constraint / Tip |
| :--- | :--- | :--- | :--- |
| **EC2** | Virtual machines (CPU & GPU: \`g5\`, \`g6\`, \`p4d\`, \`p5\`) | Self-hosting vLLM, TGI, Whisper, or fine-tuning with LoRA/FSDP | Use Spot instances for batch embeddings/training; Reserved/Savings Plans for 24/7 inference |
| **Lambda** | Serverless functions (up to 15 min timeout, 10 GB RAM, no GPU) | Event-driven PDF text extraction, webhook handlers, lightweight guardrails | Watch cold starts on heavy Python packages (use Lambda Container Images up to 10 GB) |
| **API Gateway** | Managed HTTP/REST/WebSocket API front door | Serverless APIs, per-tenant API key throttling, usage plans | REST API has a hard 29-second timeout (use ALB or Lambda Response Streaming for LLMs) |
| **ECS + Fargate** | Serverless container orchestration (no EC2 node management) | FastAPI RAG backends, LangGraph agent orchestrators, Celery/SQS workers | Best operational simplicity-to-control ratio for most teams |
| **EKS** | Managed Kubernetes control plane | Multi-team AI platforms, GPU inference clusters with Karpenter & KEDA | Higher operational complexity; justified when running custom GPU scheduling or multi-cloud K8s |
| **ECR** | Managed private Docker container registry | Storing versioned FastAPI, worker, and vLLM container images | Enable immutable image tags and automated CVE vulnerability scanning on push |

---

## 3. Storage & Database Selection for GenAI

Choosing the wrong database creates latency bottlenecks or runaway costs at scale:

- **Amazon S3 (Object Storage)**: Durable (11 nines: 99.999999999%) storage for raw PDFs, audio/video files, training datasets (Parquet/JSONL), LoRA adapters, and evaluation logs. Use **S3 Intelligent-Tiering** and **Lifecycle Rules** to archive old raw uploads to Glacier.
- **RDS / Aurora PostgreSQL with \`pgvector\`**: Ideal unified store when your corpus is under ~10M–50M vectors and you need strict **ACID transactions + relational RBAC filtering** (e.g., \`WHERE tenant_id = $1 AND role_access @> $2 ORDER BY embedding <=> $3 LIMIT 10\`). Supports HNSW and IVFFlat indexes.
- **Amazon DynamoDB**: Serverless single-digit millisecond NoSQL key-value/document store. Perfect for **chat session histories**, agent checkpoints, and user feedback records keyed by \`PK: USER#<id>\`, \`SK: CONV#<timestamp>\`.
- **Amazon ElastiCache (Redis / Valkey)**: Sub-millisecond in-memory store for **semantic caching** (skipping expensive LLM calls for near-duplicate queries), distributed token-bucket **rate limiting** (TPM/RPM per tenant), and short-lived agent working memory.

---

## 4. Networking, Security, and Governance

### VPC & Private Subnets
Never place databases, Redis, or internal model endpoints in public subnets.
- **Public Subnets**: Only host ALBs and NAT Gateways (have a route to an Internet Gateway).
- **Private Subnets**: Host ECS/EKS containers, Aurora, Redis, and SageMaker endpoints. Outbound internet access (e.g., calling OpenAI/Anthropic) routes through a **NAT Gateway**.
- **VPC Endpoints (Gateway & Interface / PrivateLink)**: Route traffic to S3, DynamoDB, Bedrock, Secrets Manager, and ECR *privately inside the AWS backbone*, avoiding NAT Gateway data-processing fees ($0.045/GB) and keeping sensitive prompts off the public internet.

### IAM Least Privilege & Secrets Manager
- **Never hardcode API keys or use long-lived IAM User access keys** in containers. Attach an **IAM Task Role** (ECS) or **IRSA / Pod Identity** (EKS) scoped strictly to the exact S3 prefixes, Bedrock model ARNs, and Secrets Manager ARNs needed.
- **AWS Secrets Manager**: Stores third-party API keys (OpenAI, Pinecone, Langfuse) and DB credentials with automatic rotation and KMS encryption.
- **CloudWatch**: Collects structured JSON application logs, custom LLM metrics (TTFT, token usage, error rates), and alarms.
- **CloudTrail**: Immutable audit log of *every AWS API call* (who invoked \`bedrock:InvokeModel\`, who read a secret, who modified an IAM policy)—mandatory for SOC 2 and HIPAA compliance.

### Least-Privilege IAM Policy for a RAG Service
\`\`\`json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowSpecificBedrockModelsOnly",
      "Effect": "Allow",
      "Action": ["bedrock:InvokeModel", "bedrock:InvokeModelWithResponseStream"],
      "Resource": [
        "arn:aws:bedrock:us-east-1::foundation-model/anthropic.claude-3-5-sonnet-20241022-v2:0",
        "arn:aws:bedrock:us-east-1::foundation-model/amazon.titan-embed-text-v2:0"
      ]
    },
    {
      "Sid": "ReadOnlyRawDocsBucket",
      "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:ListBucket"],
      "Resource": [
        "arn:aws:s3:::acme-genai-docs-prod",
        "arn:aws:s3:::acme-genai-docs-prod/*"
      ]
    },
    {
      "Sid": "ReadAppSecrets",
      "Effect": "Allow",
      "Action": ["secretsmanager:GetSecretValue"],
      "Resource": "arn:aws:secretsmanager:us-east-1:123456789012:secret:genai-rag/prod-*"
    }
  ]
}
\`\`\`

---

## 5. Asynchronous Pipelines: SQS, SNS, and Step Functions

Document ingestion (OCR, chunking, embedding, indexing) should never block an HTTP upload request:
- **SQS (Simple Queue Service)**: Decouples uploaders from embedding workers. Absorbs bursty uploads (e.g., 10,000 PDFs dropped at once) and pairs with a **Dead-Letter Queue (DLQ)** to isolate poisoned/corrupted PDFs after 3 failed retries.
- **SNS (Simple Notification Service)**: Pub/Sub fan-out. When a document finishes indexing, SNS notifies multiple subscribers simultaneously (e.g., an audit Lambda, a Slack alert, and a search cache invalidator).
- **Step Functions**: Visual state machine for multi-step ingestion or long-running agent workflows (Extract PDF → Check PII → Parallel Chunk & Embed → Upsert Vector DB → Update Postgres Status) with built-in retries, catch blocks, and execution history.
`,
      keyConcepts: [
        'ECS Fargate minimizes ops for stateless GenAI APIs; EKS is preferred for custom GPU clusters and multi-team platforms',
        'Aurora pgvector unifies vector search with relational RBAC; DynamoDB excels at chat history; ElastiCache handles semantic caching & rate limits',
        'Place compute and data stores in Private Subnets and use VPC Endpoints (PrivateLink) for S3 and Bedrock to avoid NAT costs and public internet exposure',
        'Decouple heavy document ingestion with S3 -> SQS (+ DLQ) -> Workers or Step Functions',
        'Enforce IAM Least Privilege with short-lived task roles, Secrets Manager, CloudWatch telemetry, and CloudTrail auditing',
      ],
      quickRevision: [
        'API Gateway REST has a 29s timeout—use ALB or Lambda Response Streaming for slow LLM generations.',
        'S3 Gateway Endpoint is FREE and prevents paying $0.045/GB NAT Gateway fees when downloading model weights or datasets.',
        'Always configure a Dead-Letter Queue (DLQ) on SQS queues so a single malformed PDF does not infinitely loop and burn embedding API budget.',
        'CloudWatch = operational logs/metrics; CloudTrail = security & API audit trail.',
      ],
      commonMistakes: [
        'Putting RDS/Aurora or ElastiCache in public subnets with 0.0.0.0/0 security groups.',
        'Using wildcard IAM permissions (`bedrock:*`, `s3:*`, `Resource: "*"`) in production task roles.',
        'Downloading 50 GB of model weights or embeddings from S3 through a NAT Gateway instead of a free S3 Gateway VPC Endpoint.',
        'Storing multi-turn chat histories in relational tables with heavy joins instead of DynamoDB or partitioned JSONB.',
      ],
      realWorldApplications: [
        'Legal tech RAG platforms ingesting millions of contracts via S3 -> SQS -> ECS Fargate workers -> Aurora pgvector with tenant-level IAM isolation.',
        'Enterprise chatbots using ElastiCache Redis to cut Bedrock token spend by 25–40% via semantic caching of repetitive HR/IT queries.',
      ],
      interviewQuestions: [
        {
          id: 'iq-18-2-1',
          level: 'Beginner',
          question: 'When would you use Amazon SQS vs Amazon SNS in a GenAI document ingestion pipeline?',
          directAnswer:
            'Use SQS (point-to-point queue) to buffer and reliably distribute document processing jobs to a pool of workers with backpressure and DLQ retry handling. Use SNS (pub/sub) when one event needs to fan out to multiple independent consumers simultaneously.',
          explanation:
            'In a typical RAG pipeline, an S3 upload triggers an SQS message so embedding workers pull jobs at their own pace without overwhelming the embedding API rate limits. If you also need to notify a billing service, an analytics pipeline, and a user webhook when ingestion completes, publish that completion event to SNS (or fan out SNS -> multiple SQS queues).',
          realWorldContext:
            'Combining S3 -> SNS -> SQS (Fan-out pattern) allows one uploaded PDF to trigger both a text-RAG indexer and an image-extraction pipeline independently.',
          followUps: [
            'Why is a Dead-Letter Queue (DLQ) critical on an SQS embedding queue?',
            'When would you choose SQS FIFO over SQS Standard?',
          ],
          commonMistakes: [
            'Using SNS directly to invoke Lambdas without an SQS buffer during bulk uploads, causing downstream throttling and dropped documents.',
          ],
        },
        {
          id: 'iq-18-2-2',
          level: 'Intermediate',
          question: 'How do you keep a FastAPI RAG service in a private subnet able to call AWS Bedrock and S3 without traversing the public internet?',
          directAnswer:
            'Configure an S3 Gateway VPC Endpoint and a Bedrock Runtime Interface VPC Endpoint (AWS PrivateLink) inside your VPC, and attach restrictive Endpoint Policies and Security Groups.',
          explanation:
            'Private subnets have no route to an Internet Gateway. Without VPC endpoints, calls to S3 or Bedrock must route through a NAT Gateway and the public internet, adding latency, NAT data-processing fees ($0.045/GB), and compliance exposure. Gateway Endpoints (free, for S3/DynamoDB) update route tables directly, while Interface Endpoints (PrivateLink) place an Elastic Network Interface (ENI) with a private IP inside your subnet for Bedrock and Secrets Manager.',
          realWorldContext:
            'Regulated banking and healthcare teams mandate PrivateLink for Bedrock and S3 so prompts containing PII never leave the AWS private backbone.',
          followUps: [
            'What is the cost difference between Gateway Endpoints and Interface Endpoints?',
            'How does DNS resolution automatically route `bedrock-runtime.us-east-1.amazonaws.com` to the private ENI?',
          ],
          commonMistakes: [
            'Forgetting to enable Private DNS on the Interface VPC Endpoint, causing SDK calls to still attempt public resolution.',
          ],
        },
        {
          id: 'iq-18-2-3',
          level: 'Advanced',
          question: 'Compare ECS Fargate vs EKS vs Lambda for hosting a production RAG API and its ingestion workers.',
          directAnswer:
            'Use ECS Fargate for most FastAPI RAG APIs (serverless containers, no timeout limits, low ops). Use Lambda for lightweight, bursty event-driven tasks (<15 min). Use EKS when you need GPU node autoscaling (Karpenter), complex service meshes, or standardized multi-cloud Kubernetes.',
          explanation:
            'Lambda struggles with long-running SSE streams behind REST API Gateway (29s cap) and large ML dependencies, though Lambda Response Streaming + Function URLs helps for simple proxies. ECS Fargate eliminates EC2 patching while supporting ALB streaming and autoscaling cleanly. EKS shines once you self-host vLLM/Triton on GPU nodes where Kubernetes device plugins, MIG slicing, and KEDA custom-metric scaling shine.',
          realWorldContext:
            'Many startups start on ECS Fargate for FastAPI + Bedrock, then adopt EKS only when they migrate to self-hosted fine-tuned models on GPU clusters.',
          followUps: [
            'Can ECS Fargate run GPU workloads?',
            'How do you minimize container cold-start scale-out latency on Fargate?',
          ],
          commonMistakes: [
            'Choosing EKS on day one for a 2-engineer team running only Bedrock API calls, spending months managing cluster upgrades instead of shipping product.',
            'Assuming Fargate supports GPUs (GPU tasks on ECS require the EC2 launch type, not Fargate).',
          ],
        },
        {
          id: 'iq-18-2-4',
          level: 'Senior',
          question: 'Your RAG pipeline ingests 50,000 PDFs nightly using S3 -> SQS -> ECS Workers -> Aurora pgvector. Workers are timing out, Aurora CPU hits 100%, and duplicate chunks appear. How do you diagnose and redesign this?',
          directAnswer:
            'Fix duplicate chunks via idempotent deterministic chunk IDs + `ON CONFLICT DO UPDATE`, tune SQS visibility timeout to exceed max processing time, batch embeddings and bulk-upsert with `COPY`/executemany, and decouple HNSW index pressure using connection pooling (RDS Proxy) and concurrency caps.',
          explanation:
            'When a worker takes longer than the SQS visibility timeout, SQS redelivers the message to another worker, causing duplicate embeddings and wasted spend. Meanwhile, per-chunk `INSERT` statements from dozens of workers exhaust Aurora connections and thrash HNSW index writes. Fix by: (1) setting visibility timeout >= 6x p99 worker runtime + heartbeat extensions, (2) generating deterministic SHA-256 IDs (`doc_id + chunk_index + content_hash`) for idempotent upserts, (3) placing RDS Proxy in front of Aurora and capping worker concurrency, and (4) batching 100–500 vectors per transaction.',
          realWorldContext:
            'High-volume enterprise knowledge bases run into this exact failure mode during full re-indexing migrations.',
          followUps: [
            'When would you drop and rebuild an HNSW index vs incrementally inserting?',
            'How would you use Step Functions Distributed Map for a 1-million-document backfill?',
          ],
          commonMistakes: [
            'Increasing worker count to "speed up" ingestion when the database is already CPU-bound, making lock contention worse.',
          ],
        },
      ],
      quiz: [
        {
          id: 'q-18-2-1',
          question: 'Which AWS service provides an immutable security audit trail of who called AWS APIs (such as Bedrock InvokeModel or Secrets Manager)?',
          options: ['Amazon CloudWatch', 'AWS CloudTrail', 'AWS X-Ray', 'Amazon EventBridge'],
          correctIndex: 1,
          explanation: 'CloudTrail records AWS API activity for governance and compliance auditing, whereas CloudWatch focuses on operational metrics and application logs.',
        },
        {
          id: 'q-18-2-2',
          question: 'Why should you add an S3 Gateway VPC Endpoint in a private subnet that frequently downloads large datasets from S3?',
          options: [
            'S3 does not work over NAT Gateways',
            'It eliminates NAT Gateway data-processing charges and keeps traffic on the private AWS network',
            'It automatically indexes S3 files into pgvector',
            'It increases the S3 object size limit beyond 5 TB',
          ],
          correctIndex: 1,
          explanation: 'S3 Gateway Endpoints are free and route S3 traffic directly over AWS internal networking instead of paying $0.045/GB through a NAT Gateway.',
        },
        {
          id: 'q-18-2-3',
          question: 'Which database pairing is best for a RAG system needing relational RBAC vector search plus sub-millisecond semantic caching?',
          options: [
            'S3 + Glacier',
            'Aurora PostgreSQL (pgvector) + ElastiCache Redis',
            'DynamoDB + CloudTrail',
            'ECR + Route 53',
          ],
          correctIndex: 1,
          explanation: 'Aurora pgvector combines ACID relational filtering with vector similarity search, while ElastiCache Redis provides sub-millisecond semantic caching and rate limiting.',
        },
      ],
      flashcards: [
        {
          id: 'fc-18-2-1',
          front: 'CloudWatch vs CloudTrail',
          back: 'CloudWatch monitors operational performance (logs, metrics, alarms). CloudTrail audits security & API governance (who called which AWS API and when).',
          tag: 'Observability',
        },
        {
          id: 'fc-18-2-2',
          front: 'Why use an SQS Dead-Letter Queue (DLQ) in RAG ingestion?',
          back: 'Prevents corrupted or unparseable documents from retrying infinitely, isolating poison messages for inspection without burning embedding API credits.',
          tag: 'Messaging',
        },
        {
          id: 'fc-18-2-3',
          front: 'IAM Task Role vs Hardcoded Access Keys',
          back: 'IAM Task Roles issue short-lived, auto-rotated temporary credentials via STS metadata—eliminating leaked static key risks in containers.',
          tag: 'Security',
        },
      ],
    },
    {
      id: 'ch-18-3',
      moduleId: 'm18',
      number: '18.3',
      title: 'Generative AI on AWS & Multi-Cloud Comparison',
      subtitle: 'AWS Bedrock, SageMaker endpoints, GPU instance selection (g5/p4d/p5), cloud security, cost optimization, and AWS vs Azure vs GCP',
      difficulty: 'Advanced',
      estimatedMinutes: 55,
      prerequisites: ['Chapter 18.2 Core AWS Services', 'LLM Inference & Quantization Basics'],
      topicsCovered: [
        'Amazon Bedrock: Foundation Models, Knowledge Bases, Guardrails, and Provisioned Throughput',
        'Amazon SageMaker: Real-Time, Serverless, and Async Inference Endpoints',
        'GPU Instance Selection: g5, g6, p4d, p5, and Trainium/Inferentia',
        'Cloud Security & Data Privacy for GenAI (KMS, Zero-Data-Retention, Guardrails)',
        'FinOps & Cost Optimization for LLM Workloads',
        'Multi-Cloud Comparison: AWS Bedrock vs Azure AI Foundry / OpenAI vs Google Cloud Vertex AI',
      ],
      content: `## 1. Amazon Bedrock: Serverless Managed Generative AI

**Amazon Bedrock** is AWS's fully managed PaaS for foundation models (Anthropic Claude, Meta Llama, Amazon Nova/Titan, Mistral, Cohere). Crucially, AWS guarantees that **your prompts and completions are never used to train base models** and stay within your chosen region.

### Core Bedrock Building Blocks
1. **Converse API**: A unified schema across all Bedrock models (Claude, Llama, Nova) so switching models requires changing only the \`modelId\`, not rewriting tool-calling or message parsing code.
2. **Bedrock Knowledge Bases**: Managed end-to-end RAG—points at an S3 bucket, automatically chunks documents, embeds them into OpenSearch Serverless / Aurora pgvector / Pinecone, and returns grounded citations.
3. **Bedrock Guardrails**: Model-agnostic safety layer enforcing topic denials, PII redaction, prompt-injection filters, and **contextual grounding checks** (hallucination detection against retrieved chunks).
4. **Pricing Modes**:
   - **On-Demand**: Pay per input/output token. Best for variable traffic.
   - **Batch Inference**: 50% discount for async S3-to-S3 jobs (evals, nightly classification).
   - **Provisioned Throughput**: Dedicated Model Units (MUs) with guaranteed TPM/RPM for predictable high-volume latency SLAs.
   - **Prompt Caching**: Up to 90% cost reduction and 85% latency drop on repeated long system prompts / document prefixes.

### Production Python Example: Bedrock Converse API with Streaming & Guardrails
\`\`\`python
import boto3
from botocore.config import Config

bedrock = boto3.client(
    "bedrock-runtime",
    region_name="us-east-1",
    config=Config(retries={"max_attempts": 3, "mode": "adaptive"}, read_timeout=120),
)

def stream_grounded_answer(context: str, question: str):
    response = bedrock.converse_stream(
        modelId="us.anthropic.claude-3-5-sonnet-20241022-v2:0",  # Cross-region inference profile
        system=[{"text": f"Answer strictly from this context:\\n{context}"}],
        messages=[{"role": "user", "content": [{"text": question}]}],
        inferenceConfig={"maxTokens": 1024, "temperature": 0.1},
        guardrailConfig={
            "guardrailIdentifier": "abc123guardrail",
            "guardrailVersion": "1",
            "streamProcessingMode": "sync",
        },
    )
    for event in response["stream"]:
        if "contentBlockDelta" in event:
            yield event["contentBlockDelta"]["delta"].get("text", "")
\`\`\`

---

## 2. Amazon SageMaker: Custom Models & Self-Hosted Inference

Use **SageMaker** (instead of Bedrock) when you need **custom fine-tuned weights**, open-source models not on Bedrock (e.g., specialized vision/medical models, custom LoRA adapters), or custom vLLM/TensorRT-LLM serving engines.

| SageMaker Endpoint Type | Max Payload | Max Timeout | Best Use Case |
| :--- | :--- | :--- | :--- |
| **Real-Time Endpoint** | 25 MB | 60s (streaming supported) | Low-latency chat, custom fine-tuned LLMs, rerankers, embeddings |
| **Async Inference** | 1 GB | 1 hour | Long audio transcription (Whisper), large PDF OCR, batch video analysis; scales to **0 instances** when idle |
| **Batch Transform** | Unlimited (S3) | Hours | Offline nightly dataset labeling or bulk embedding generation |

---

## 3. GPU Instance Selection Guide on AWS

Over-provisioning GPUs is the fastest way to burn cloud budgets; under-provisioning VRAM causes instant \`CUDA OutOfMemoryError\`.

| Instance Family | GPU Hardware | VRAM per GPU | Max GPUs / Node | Interconnect | Ideal Workload |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **\`g5\`** | NVIDIA A10G | 24 GB | 8 (192 GB) | PCIe | Cost-effective 7B–14B inference (AWQ/FP8), embedding/reranker models, LoRA fine-tuning |
| **\`g6\` / \`g6e\`** | NVIDIA L4 / L40S | 24 GB / 48 GB | 8 (384 GB) | PCIe | High price-performance inference, multimodal/vision models, 70B quantized (4x L40S) |
| **\`p4d\` / \`p4de\`** | NVIDIA A100 | 40 GB / 80 GB | 8 (640 GB) | NVLink (600 GB/s) | Production 70B+ LLM serving, multi-GPU full fine-tuning |
| **\`p5\`** | NVIDIA H100 | 80 GB | 8 (640 GB) | NVLink (900 GB/s) + EFA | Frontier pre-training, FP8 high-throughput serving of 70B–405B models |
| **\`inf2\` / \`trn1\`** | AWS Inferentia2 / Trainium | 32 GB HBM | 12–16 | NeuronLink | Lowest cost/token on AWS if your model compiles cleanly via AWS Neuron SDK |

### Quick VRAM Sizing Rule of Thumb
$$\\text{VRAM (GB)} \\approx \\text{Params (B)} \\times \\text{Bytes/Param} \\times 1.25$$
- **FP16/BF16** (2 bytes/param): 8B model needs $\\approx 8 \\times 2 \\times 1.25 = 20\\text{ GB}$ → fits on 1x \`g5.xlarge\` (24 GB).
- **INT4/AWQ** (0.5 bytes/param): 70B model needs $\\approx 70 \\times 0.5 \\times 1.25 \\approx 44\\text{ GB}$ → fits on 1x \`g6e.2xlarge\` (48 GB L40S) or 2x A10G.

---

## 4. FinOps: Cloud Cost Optimization for GenAI

1. **Model Routing (Cascading)**: Route 80% of simple classification/extraction/FAQ queries to small fast models (Claude Haiku / Nova Micro / GPT-4o-mini) and escalate only complex reasoning to frontier models—cuts token bills by **60–80%**.
2. **Prompt Caching + Semantic Caching**: Cache static system prompts/few-shot examples at the provider layer (Bedrock Prompt Caching) and cache frequent user queries in ElastiCache Redis.
3. **Batch APIs for Offline Work**: Use Bedrock Batch Inference (50% off) for evals, summarization backfills, and entity extraction.
4. **Right-Sizing & Scale-to-Zero**: Use SageMaker Async Inference or Karpenter Spot GPU nodes for dev/staging and batch embedding pipelines so GPUs are not billing $4–$98/hour overnight.

---

## 5. Multi-Cloud GenAI Comparison: AWS vs Azure vs Google Cloud

| Capability | AWS (Bedrock & SageMaker) | Microsoft Azure (Azure AI Foundry / Azure OpenAI) | Google Cloud (Vertex AI) |
| :--- | :--- | :--- | :--- |
| **Flagship Exclusive / First-Party Models** | Anthropic Claude (strongest parity), Amazon Nova, Llama, Mistral | OpenAI GPT-4o / o1 / o3 series (exclusive cloud enterprise hosting), Phi, Llama | Gemini 2.5 Pro/Flash (native 1M–2M context, native audio/video), Gemma, Claude |
| **Enterprise Strength** | Broadest infra ecosystem, PrivateLink, Bedrock Guardrails, strong startups-to-enterprise adoption | Seamless M365, Entra ID (Azure AD), and existing Microsoft EA enterprise contracts | Best native multimodal & long-context models, BigQuery ML integration, TPU v5p/v6e |
| **Managed RAG** | Bedrock Knowledge Bases | Azure AI Search (best-in-class hybrid BM25 + semantic ranker) | Vertex AI RAG Engine & Grounding with Google Search |
| **Custom Silicon** | Trainium / Inferentia2 | Maia 100 | Cloud TPUs (most mature non-NVIDIA ecosystem) |
| **When to Choose** | Already on AWS; want Claude + best multi-model choice + mature IAM/VPC | Enterprise standardized on Microsoft/OpenAI with Entra ID governance | Heavy multimodal/long-context workloads, BigQuery data warehouse, or TPU training |
`,
      keyConcepts: [
        'AWS Bedrock provides serverless, private access to multi-vendor foundation models with unified Converse API and Guardrails',
        'Use SageMaker when hosting custom fine-tuned weights or custom engines (vLLM/TGI); use Async Inference for scale-to-zero long jobs',
        'Match GPU instances to VRAM & interconnect needs: g5/g6e for cost-efficient inference, p4d/p5 (NVLink) for 70B+ serving and training',
        'Model routing, prompt caching, semantic caching, and batch inference routinely reduce GenAI cloud spend by 50–80%',
        'AWS leads on multi-model breadth (Claude/Nova), Azure on OpenAI + Microsoft enterprise integration, GCP Vertex AI on Gemini multimodal/long-context + TPUs',
      ],
      quickRevision: [
        'VRAM rule of thumb: Params(B) * Bytes/Param * 1.25 (leaves headroom for KV cache & activations).',
        'Bedrock Cross-Region Inference profiles (`us.anthropic...`) automatically route across regions to absorb traffic bursts and prevent 429 throttling.',
        'Never run 24/7 on-demand GPU instances for dev/staging—use scale-to-zero Async endpoints or scheduled shutdowns.',
        'Bedrock Batch Inference gives a 50% discount for non-real-time workloads.',
      ],
      commonMistakes: [
        'Provisioning an 8x H100 (`p5.48xlarge` at ~$98/hr) to serve a quantized 8B model that runs effortlessly on a single `g5.xlarge` (~$1/hr).',
        'Building a custom SageMaker cluster from scratch before validating product-market fit on serverless Bedrock APIs.',
        'Ignoring input/output token ratios—output tokens typically cost 3x–5x more than input tokens, making verbosity control a major cost lever.',
      ],
      realWorldApplications: [
        'SaaS companies running multi-cloud gateways: Bedrock Claude for coding/writing, Azure OpenAI for Microsoft-mandated enterprise tenants, and Vertex AI Gemini for 1-hour video analysis.',
        'E-commerce platforms cutting Bedrock spend by 70% using a Haiku-first intent router plus Bedrock Prompt Caching on a 15k-token product policy manual.',
      ],
      interviewQuestions: [
        {
          id: 'iq-18-3-1',
          level: 'Beginner',
          question: 'When should a team choose Amazon Bedrock vs Amazon SageMaker for deploying an LLM?',
          directAnswer:
            'Choose Amazon Bedrock for serverless, pay-per-token access to leading proprietary and open foundation models with zero GPU management. Choose SageMaker when you need to deploy custom fine-tuned weights, niche open-source models, or custom inference engines like vLLM with full hardware control.',
          explanation:
            'Bedrock removes capacity planning, CUDA/driver patching, and idle GPU costs—making it the default starting point for 80%+ of GenAI apps. SageMaker becomes superior when you train custom LoRA/full fine-tunes, need specialized non-Bedrock models (e.g., domain-specific Whisper/OCR/rerankers), or operate at massive steady utilization where self-hosted GPUs beat per-token API pricing.',
          realWorldContext:
            'Most mature AI teams use both: Bedrock for frontier reasoning models (Claude) and SageMaker/EKS for cheap, ultra-low-latency custom embedding and reranker models.',
          followUps: [
            'At what monthly token volume does self-hosting on GPUs become cheaper than Bedrock On-Demand?',
            'Does Bedrock support importing custom fine-tuned weights?',
          ],
          commonMistakes: [
            'Self-hosting an open model on a 24/7 GPU endpoint for low traffic (e.g., 500 requests/day), paying $1,000+/mo when Bedrock On-Demand would cost $15/mo.',
          ],
        },
        {
          id: 'iq-18-3-2',
          level: 'Intermediate',
          question: 'You need to self-host a 70B parameter LLM in FP8 (1 byte/param) for low-latency production chat. Which AWS GPU instance would you pick and why?',
          directAnswer:
            'Pick `g6e.12xlarge` (4x L40S, 192 GB VRAM total) or `p4de.24xlarge` / `p5.48xlarge` (A100/H100 with NVLink). A 70B FP8 model needs ~70 GB for weights plus 30–60+ GB for KV cache under concurrent load, ruling out single-GPU nodes.',
          explanation:
            'Weights alone take ~70 GB in FP8. Under high concurrency with 8k–32k context windows, the KV cache easily adds 40–100 GB of VRAM. On `g6e.12xlarge` (4x 48 GB L40S = 192 GB), TP=4 gives ample KV-cache headroom at a fraction of H100 cost. If ultra-low TPOT (Time Per Output Token) and massive batch throughput are required, H100s on `p5` offer native FP8 Tensor Cores and 900 GB/s NVLink.',
          realWorldContext:
            'Teams benchmark vLLM TTFT and TPOT across `g6e` vs `p5` using synthetic production traffic before committing to 1-year Savings Plans.',
          followUps: [
            'Why does NVLink matter more for Tensor Parallelism than for Data Parallelism?',
            'How does PagedAttention in vLLM reduce VRAM waste?',
          ],
          commonMistakes: [
            'Sizing GPU VRAM strictly for model weights (70 GB) and forgetting KV cache and CUDA graph activation memory, causing OOMs as soon as 5 concurrent users connect.',
          ],
        },
        {
          id: 'iq-18-3-3',
          level: 'Advanced',
          question: 'Your company’s Bedrock bill jumped from $8,000/month to $65,000/month after launching a RAG assistant. Walk through a systematic FinOps plan to cut costs by >60% without degrading answer quality.',
          directAnswer:
            'Profile token breakdown (system prompt vs retrieved chunks vs output), then apply: (1) Bedrock Prompt Caching on static prefixes, (2) model routing (small model for simple queries/rewriting, frontier model only for synthesis), (3) top-k chunk pruning/reranking to trim context bloat, (4) Redis semantic caching, and (5) Batch Inference for offline evals.',
          explanation:
            'In RAG systems, 70–85% of input tokens are typically bloated retrieved chunks or repeated long system instructions. Cutting top-k from 20 noisy chunks to 5 reranked chunks improves *both* accuracy (less "lost in the middle") and cost. Adding prompt caching saves up to 90% on shared prefixes, while routing classification/query-rewriting to a lightweight model (e.g., Haiku/Nova Micro) avoids paying frontier prices for trivial steps.',
          realWorldContext:
            'Production FinOps teams attach per-tenant and per-feature cost attribution tags (`feature=rag_rerank`, `tenant=acme`) to every LLM call to spot runaway prompts immediately.',
          followUps: [
            'How do you measure whether routing to a smaller model degraded user satisfaction?',
            'When does Bedrock Provisioned Throughput save money vs On-Demand?',
          ],
          commonMistakes: [
            'Blindly switching the main answer generator to a weaker model without an eval suite, causing hallucination spikes and user churn.',
          ],
        },
        {
          id: 'iq-18-3-4',
          level: 'Senior',
          question: 'An enterprise CTO asks whether to standardize their GenAI platform on AWS Bedrock, Azure AI Foundry, or Google Cloud Vertex AI. How do you structure the architectural recommendation?',
          directAnswer:
            'Anchor the decision on data gravity, identity/compliance posture, and primary model requirements—while isolating application code behind a cloud-agnostic AI gateway so you avoid permanent vendor lock-in.',
          explanation:
            'Evaluate four axes: (1) **Data Gravity & Network**: Keep inference co-located with your data lake (S3 -> AWS, BigQuery -> GCP, Fabric/ADLS -> Azure) to avoid egress costs and PrivateLink complexity. (2) **Model Capabilities**: AWS offers the strongest Claude + multi-model catalog; Azure offers exclusive enterprise OpenAI hosting; GCP offers Gemini’s 1M+ native multimodal context and TPUs. (3) **Enterprise Governance**: Microsoft-heavy orgs get turnkey Entra ID and EA commit burn-down on Azure. (4) **Portability**: Abstract model calls behind an OpenAI-compatible gateway (e.g., LiteLLM) so prompts, evals, and RAG pipelines remain portable.',
          realWorldContext:
            'Large enterprises frequently adopt a primary cloud for 90% of workloads (data gravity) and maintain a secondary cloud endpoint strictly for specific model capabilities or DR failover.',
          followUps: [
            'What features cause the deepest cloud lock-in (e.g., Bedrock Agents vs raw model APIs)?',
            'How do cloud commit discounts (EDP/MACC) affect build-vs-buy decisions?',
          ],
          commonMistakes: [
            'Comparing clouds solely on per-token list price while ignoring data egress, enterprise commit discounts, and PrivateLink security review timelines.',
          ],
        },
      ],
      quiz: [
        {
          id: 'q-18-3-1',
          question: 'Approximately how much GPU VRAM is needed to serve an 8B parameter LLM in FP16 (2 bytes/param) including KV cache headroom?',
          options: ['~6 GB', '~10 GB', '~20 GB', '~80 GB'],
          correctIndex: 2,
          explanation: 'Using the rule of thumb: 8B * 2 bytes * 1.25 headroom = ~20 GB VRAM, which fits comfortably on a single 24 GB A10G (`g5.xlarge`).',
        },
        {
          id: 'q-18-3-2',
          question: 'Which SageMaker inference option supports up to 1 GB payloads, 1-hour processing times, and scales down to zero instances when idle?',
          options: ['Real-Time Endpoints', 'Asynchronous Inference', 'Provisioned Throughput', 'Bedrock Converse'],
          correctIndex: 1,
          explanation: 'SageMaker Asynchronous Inference queues large requests in S3, supports up to 1-hour runtimes, and scales to zero instances during idle periods.',
        },
        {
          id: 'q-18-3-3',
          question: 'Which cloud platform is uniquely positioned for native 1M–2M token multimodal video/audio context and Cloud TPU training?',
          options: ['AWS Bedrock', 'Azure OpenAI Service', 'Google Cloud Vertex AI', 'Oracle Cloud'],
          correctIndex: 2,
          explanation: 'Google Cloud Vertex AI hosts Gemini (native long-context multimodal models) alongside Google’s Cloud TPU ecosystem.',
        },
      ],
      flashcards: [
        {
          id: 'fc-18-3-1',
          front: 'AWS Bedrock Converse API',
          back: 'Unified Bedrock API schema that lets you swap between Claude, Llama, Nova, and Mistral by changing only the modelId, keeping tool-calling and message code identical.',
          tag: 'AWS Bedrock',
        },
        {
          id: 'fc-18-3-2',
          front: 'AWS GPU Instances: g5/g6e vs p4d/p5',
          back: 'g5 (A10G) and g6e (L40S) are PCIe instances for cost-effective inference. p4d (A100) and p5 (H100) provide high-bandwidth NVLink for 70B+ serving and distributed training.',
          tag: 'GPU Compute',
        },
        {
          id: 'fc-18-3-3',
          front: 'Top 3 FinOps levers for LLM APIs',
          back: '1) Model routing/cascading (small model first), 2) Prompt & semantic caching, 3) Context pruning via reranking + Batch API (50% off) for offline jobs.',
          tag: 'FinOps',
        },
      ],
    },
  ],
};
