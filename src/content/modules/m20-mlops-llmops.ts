import type { Module } from '../../types/curriculum';

export const module20MlopsLlmops: Module = {
  id: 'm20',
  number: 20,
  slug: 'mlops-llmops-monitoring',
  title: 'MLOps, LLMOps & Production Observability',
  shortTitle: 'MLOps & LLMOps',
  description:
    'Master end-to-end ML lifecycle automation, drift detection, prompt versioning, distributed LLM tracing, cost/latency telemetry, and continuous human feedback loops.',
  phase: 'Agentic & Production AI',
  difficulty: 'Advanced',
  estimatedHours: 6,
  prerequisites: ['Docker, Kubernetes & CI/CD (Module 19)', 'LLM Evaluation & RAG Systems'],
  chapters: [
    {
      id: 'ch-20-1',
      moduleId: 'm20',
      number: '20.1',
      title: 'MLOps Foundations: Lifecycle, Versioning & Drift',
      subtitle: 'Reproducible data/model versioning (DVC, MLflow, W&B), CI/CD/CT pipelines, and detecting data drift vs concept drift',
      difficulty: 'Intermediate',
      estimatedMinutes: 50,
      prerequisites: ['Machine Learning Fundamentals', 'Git & CI/CD Pipelines'],
      topicsCovered: [
        'What is MLOps and why ML systems differ from traditional software (Code + Data + Weights)',
        'Data Versioning with DVC (Data Version Control) and LakeFS',
        'Experiment Tracking & Model Registry with MLflow and Weights & Biases (W&B)',
        'Pipeline Automation & CI/CD/CT (Continuous Integration, Delivery, and Continuous Training)',
        'Data Drift vs Concept Drift vs Model Degradation (PSI, KS-test, Embedding Drift)',
      ],
      content: `## 1. What is MLOps?

Traditional DevOps versions **Code**. **MLOps** (Machine Learning Operations) versions the triad of **Code + Data + Model Artifacts** so every prediction in production is reproducible, auditable, and automatically refreshed as the real world changes.

\`\`\`mermaid
flowchart LR
    Data["Raw Data / S3\n(DVC Versioned)"] --> Prep["Feature / Dataset Pipeline\n(Validation & Split)"]
    Prep --> Train["Training & Fine-Tuning\n(Tracked in W&B / MLflow)"]
    Train --> Eval{"Offline Eval Gate\nBeats Production Baseline?"}
    Eval -->|"No"| Reject["Archive Experiment"]
    Eval -->|"Yes"| Reg["Model Registry\n(Staging -> Production Alias)"]
    Reg --> Deploy["CD Pipeline\n(Canary / Shadow Endpoint)"]
    Deploy --> Monitor["Drift & Degradation Monitor\n(PSI / Embedding Shift / F1)"]
    Monitor -->|"Drift Detected"| CT["CT: Trigger Retraining Pipeline"]
    CT --> Prep
\`\`\`

---

## 2. Versioning Triad: Data (DVC), Experiments (W&B), Models (MLflow)

| Layer | Recommended Tools | What It Tracks | Why Git Alone Fails |
| :--- | :--- | :--- | :--- |
| **Data Versioning** | **DVC**, LakeFS, Delta Lake | Dataset snapshots, Parquet/JSONL hashes, S3 pointers (\`.dvc\` files in Git) | Git slows to a crawl on multi-GB datasets and binary files |
| **Experiment Tracking** | **Weights & Biases (W&B)**, MLflow Tracking | Hyperparameters, loss curves, GPU utilization, eval metrics, confusion matrices | Prevents "which learning rate produced that 0.92 F1 checkpoint last Tuesday?" |
| **Model Registry** | **MLflow Model Registry**, W&B Registry, SageMaker Registry | Versioned model binaries, lineage (Git SHA + Data hash), lifecycle aliases (\`@champion\`, \`@challenger\`) | Decouples training from serving and provides instant rollback lineage |

### Reproducible Training & Registry Registration (MLflow + Python)
\`\`\`python
import mlflow
from sklearn.metrics import f1_score

mlflow.set_tracking_uri("https://mlflow.internal.acme.ai")
mlflow.set_experiment("intent-classifier-v2")

with mlflow.start_run(run_name="deberta-v3-lora-lr2e-5") as run:
    mlflow.log_params({
        "base_model": "microsoft/deberta-v3-small",
        "learning_rate": 2e-5,
        "dataset_dvc_hash": "a3f91c2b",  # Exact data snapshot lineage
        "git_sha": "9f8e7d6",
    })

    # ... train model & compute validation metrics ...
    val_f1 = f1_score(y_true, y_pred, average="macro")
    mlflow.log_metric("val_macro_f1", val_f1)

    model_info = mlflow.pyfunc.log_model(
        artifact_path="model",
        python_model=IntentClassifierWrapper(model),
        registered_model_name="prod-intent-classifier",
    )

    # Promote via alias if it beats the current champion threshold
    if val_f1 >= 0.91:
        client = mlflow.MlflowClient()
        client.set_registered_model_alias(
            name="prod-intent-classifier",
            alias="challenger",
            version=model_info.registered_model_version,
        )
\`\`\`

---

## 3. CI/CD/CT: Continuous Training & Pipeline Automation

Standard software uses **CI/CD**. ML systems add **CT (Continuous Training)**:
- **CI (Continuous Integration)**: Tests not only Python code, but also **data schemas** (Great Expectations / Pandera), feature distributions, and model serialization.
- **CD (Continuous Delivery)**: Deploys the entire **training pipeline** (Airflow, Kubeflow, Dagster, SageMaker Pipelines) and promotes validated model packages to serving endpoints.
- **CT (Continuous Training)**: Automatically retrains or fine-tunes models on fresh labeled data—triggered on a schedule (weekly), by data volume (10k new labels), or by **drift alerts**.

---

## 4. Data Drift vs Concept Drift vs Model Degradation

A model can silently fail in production with **zero software exceptions** when the real-world statistical distribution shifts.

| Phenomenon | Mathematical Definition | Concrete Example | Detection Method |
| :--- | :--- | :--- | :--- |
| **Data Drift (Covariate Shift)** | Input distribution $P(X)$ changes, while $P(Y \\mid X)$ stays the same | Users start asking RAG questions in Spanish or pasting raw SQL tables instead of English prose | **PSI** (Population Stability Index > 0.2), KS-test, **Embedding Centroid Cosine Distance** / MMD |
| **Concept Drift** | Relationship $P(Y \\mid X)$ changes even if $P(X)$ looks similar | Company changes refund policy from 30 days to 14 days; same user question now has a different ground-truth answer | Ground-truth label accuracy / F1 drop, human feedback thumbs-down spike |
| **Upstream Data Quality / Pipeline Bugs** | Feature corruption (nulls, timezone shift, broken tokenizer) | PDF parser update starts stripping tables, sending empty chunks to the embedder | Schema & null-rate assertions before inference/indexing |

### Interpreting Population Stability Index (PSI)
$$\\text{PSI} = \\sum_{i} (\\text{Actual}_i - \\text{Expected}_i) \\times \\ln\\left(\\frac{\\text{Actual}_i}{\\text{Expected}_i}\\right)$$
- **PSI < 0.10**: Negligible shift (healthy).
- **0.10 <= PSI < 0.25**: Moderate shift (investigate).
- **PSI >= 0.25**: Significant drift (alert & evaluate retraining).
`,
      keyConcepts: [
        'MLOps manages the reproducible triad of Code + Data + Model Artifacts across training and serving',
        'DVC tracks large dataset hashes in Git while storing heavy payloads in S3/GCS; MLflow/W&B track experiments and model lineage',
        'CI/CD/CT extends standard software delivery with automated data validation and Continuous Training triggers',
        'Data Drift shifts P(X) (inputs); Concept Drift shifts P(Y|X) (meaning/labels); both degrade production accuracy silently',
        'Use model aliases (@champion, @challenger) in a Model Registry for safe shadow/canary promotion and instant rollbacks',
      ],
      quickRevision: [
        'Data Drift = input distribution P(X) changed (detectable without labels via PSI, KS-test, or embedding drift).',
        'Concept Drift = input-to-output mapping P(Y|X) changed (requires delayed ground-truth labels or online evals/human feedback).',
        'Training-Serving Skew occurs when feature preprocessing differs between offline training scripts and online serving code—solve with shared libraries or a Feature Store.',
        'Always log the exact Git SHA + DVC data hash inside every MLflow/W&B run.',
      ],
      commonMistakes: [
        'Triggering blind automatic retraining (CT) on drift alerts without validating the new data—potentially training on corrupted/poisoned data and overwriting a healthy champion model.',
        'Confusing data drift with concept drift: a shift in input distribution does not always hurt accuracy if the model generalizes well, whereas concept drift always hurts accuracy.',
        'Deploying pickled models directly from a data scientist’s Jupyter notebook without registry lineage or schema validation.',
      ],
      realWorldApplications: [
        'Fraud detection and intent-routing classifiers using MLflow `@champion`/`@challenger` shadow deployments with automated PSI drift monitoring in Evidently AI.',
        'Fine-tuned domain embedding models retrained monthly via Airflow + DVC + W&B whenever enterprise terminology and product catalogs evolve.',
      ],
      interviewQuestions: [
        {
          id: 'iq-20-1-1',
          level: 'Beginner',
          question: 'What is the difference between Data Drift and Concept Drift? Give an AI product example of each.',
          directAnswer:
            'Data Drift (covariate shift) happens when the distribution of input features $P(X)$ changes, while Concept Drift happens when the true relationship between inputs and outputs $P(Y|X)$ changes.',
          explanation:
            'Example of **Data Drift**: your support ticket classifier was trained on desktop web emails, but after launching a mobile app, inputs become short slang messages with emojis ($P(X)$ shifted). Example of **Concept Drift**: during a new regulatory change or pricing update, the exact same customer query ("Can I cancel after 20 days?") flips from "Eligible" to "Ineligible" ($P(Y|X)$ shifted).',
          realWorldContext:
            'Data drift can be monitored immediately without labels (PSI, embedding distance), whereas concept drift requires ground-truth labels, LLM-as-a-judge checks, or user feedback.',
          followUps: [
            'How do you detect data drift on unstructured text inputs in a RAG or NLP system?',
            'Can data drift happen without model accuracy dropping?',
          ],
          commonMistakes: [
            'Claiming you can detect concept drift purely by monitoring input feature histograms without any outcome/label feedback.',
          ],
        },
        {
          id: 'iq-20-1-2',
          level: 'Intermediate',
          question: 'Why do teams use DVC alongside Git instead of committing datasets directly to Git or Git LFS?',
          directAnswer:
            'DVC keeps lightweight deterministic metadata pointers (`.dvc` files with MD5/SHA hashes) inside Git while storing the actual gigabyte/terabyte datasets in your existing cloud object storage (S3/GCS/Azure Blob), avoiding Git repo bloat and Git LFS bandwidth fees.',
          explanation:
            'With DVC, running `git checkout v1.2 && dvc pull` restores both the exact training code AND the exact multi-GB Parquet dataset used for that release. Teams maintain full S3 IAM access control and pay standard S3 storage rates rather than expensive GitHub LFS storage packs.',
          realWorldContext:
            'DVC pipelines (`dvc.yaml`) also cache intermediate preprocessing stages so unchanged data-cleaning steps are skipped automatically.',
          followUps: [
            'When would you choose LakeFS or Apache Iceberg over DVC?',
            'How do you tie a DVC dataset hash to an MLflow model version?',
          ],
          commonMistakes: [
            'Forgetting to add the raw data folder to `.gitignore`, accidentally pushing a 2 GB CSV into Git history anyway.',
          ],
        },
        {
          id: 'iq-20-1-3',
          level: 'Advanced',
          question: 'Explain Training-Serving Skew and how you prevent it in a hybrid ML + GenAI pipeline.',
          directAnswer:
            'Training-Serving Skew occurs when the data transformations, tokenization, or feature values computed during offline training differ subtly from those computed during live online inference—silently degrading accuracy.',
          explanation:
            'Common causes include training in pandas/Spark while serving in custom FastAPI code (e.g., different Unicode normalization, regex text cleaning, null handling, or embedding model versions). Prevent it by: (1) packaging preprocessing logic into a shared versioned Python wheel or ONNX/MLflow PyFunc artifact used by *both* training and serving, (2) using a Feature Store (Feast/Tecton) for online/offline parity, and (3) logging live inference feature vectors to verify distribution parity against training data.',
          realWorldContext:
            'In RAG systems, an analogous skew is "Indexing-Querying Skew"—embedding documents with `text-embedding-3-large` (normalized) while accidentally querying with a different model or missing instruction prefix (e.g., BGE/E5 `query: ` prefix).',
          followUps: [
            'How do you detect silent Training-Serving Skew in production?',
            'How does MLflow `pyfunc` help eliminate preprocessing drift?',
          ],
          commonMistakes: [
            'Re-implementing text normalization or chunking logic separately in the ingestion repo and the query API repo.',
          ],
        },
        {
          id: 'iq-20-1-4',
          level: 'Senior',
          question: 'Design a safe Continuous Training (CT) architecture for a fine-tuned classification/routing model that automatically retrains on fresh production data without risking bad model promotions.',
          directAnswer:
            'Implement an automated gated pipeline: Data Ingestion -> Schema & Poisoning Validation -> Stratified Retraining -> Challenger vs Champion Offline Eval on a fixed Golden Set + Recent Slice -> Shadow Traffic Deployment -> Automated Canary Promotion with Rollback.',
          explanation:
            'Blind CT is dangerous because a subtle upstream bug or adversarial spam wave can poison the training set. Gate every stage: (1) validate null rates, class balance, and PII scrubbing before training; (2) evaluate the new `@challenger` against the live `@champion` on *both* a static golden regression suite (preventing catastrophic forgetting) and the most recent 14-day slice (verifying adaptation to drift); (3) require statistically significant lift before registering; (4) run in **Shadow Mode** (receiving mirrored prod traffic without affecting users) to verify latency and prediction distribution before Canary cutover.',
          realWorldContext:
            'High-volume enterprise AI routers run weekly CT pipelines via Airflow/Kubeflow + MLflow, catching silent regressions in Shadow Mode before any user sees the new weights.',
          followUps: [
            'What is the difference between Shadow Deployment and Canary Deployment?',
            'How do you handle delayed ground-truth labels (e.g., chargebacks arriving 30 days later)?',
          ],
          commonMistakes: [
            'Evaluating only on random splits of the newest data without a fixed golden regression set, allowing gradual quality erosion over months.',
          ],
        },
      ],
      quiz: [
        {
          id: 'q-20-1-1',
          question: 'A customer support RAG assistant’s accuracy drops after the company changes its return policy from 30 days to 14 days, even though users ask the exact same questions. What type of shift is this?',
          options: ['Covariate / Data Drift', 'Concept Drift', 'Hardware Degradation', 'Tokenization Skew'],
          correctIndex: 1,
          explanation: 'The input distribution P(X) stayed the same, but the ground-truth mapping P(Y|X) changed—the definition of Concept Drift.',
        },
        {
          id: 'q-20-1-2',
          question: 'Which metric threshold in Population Stability Index (PSI) typically signals significant data drift requiring investigation?',
          options: ['PSI < 0.01', 'PSI = 0.05', 'PSI >= 0.25', 'PSI = -1.0'],
          correctIndex: 2,
          explanation: 'Standard PSI thresholds are <0.10 (no significant shift), 0.10–0.25 (moderate shift), and >=0.25 (significant drift).',
        },
        {
          id: 'q-20-1-3',
          question: 'What does the "CT" in CI/CD/CT for MLOps stand for?',
          options: ['Container Testing', 'Continuous Training', 'Cloud Telemetry', 'Context Truncation'],
          correctIndex: 1,
          explanation: 'CI/CD/CT stands for Continuous Integration, Continuous Delivery, and Continuous Training—automatically retraining and validating models on fresh data.',
        },
      ],
      flashcards: [
        {
          id: 'fc-20-1-1',
          front: 'Data Drift vs Concept Drift',
          back: 'Data Drift: input distribution P(X) changes (detectable without labels). Concept Drift: input-output relationship P(Y|X) changes (requires labels or feedback).',
          tag: 'Drift Detection',
        },
        {
          id: 'fc-20-1-2',
          front: 'Training-Serving Skew',
          back: 'Subtle mismatch between feature/text preprocessing in offline training vs online serving. Prevent via shared versioned libraries, MLflow pyfunc, or a Feature Store.',
          tag: 'MLOps Reliability',
        },
        {
          id: 'fc-20-1-3',
          front: 'Shadow Deployment vs Canary Deployment',
          back: 'Shadow mirrors live traffic to the challenger model asynchronously (0% user impact) to check latency/outputs. Canary serves real responses to a small % of users.',
          tag: 'Model Rollout',
        },
      ],
    },
    {
      id: 'ch-20-2',
      moduleId: 'm20',
      number: '20.2',
      title: 'LLMOps, Tracing, Cost/Latency Observability & Feedback Loops',
      subtitle: 'Prompt versioning & A/B testing, OpenTelemetry tracing, TTFT/TPOT/token cost instrumentation, online evals, and LangSmith vs Langfuse vs Prometheus/Grafana',
      difficulty: 'Advanced',
      estimatedMinutes: 60,
      prerequisites: ['Chapter 20.1 MLOps Foundations', 'FastAPI Async Programming', 'RAG & Agent Architectures'],
      topicsCovered: [
        'What is LLMOps and how it diverges from classical MLOps',
        'Prompt Versioning, Prompt Registries, and Production A/B Testing',
        'Distributed Trace Logging with OpenTelemetry (OTel) GenAI Semantic Conventions',
        'Core LLM Telemetry: TTFT, TPOT, End-to-End Latency, Token Usage, and Cost Attribution',
        'Online Evaluation Monitoring, Guardrail/Error Tracking, and Human Feedback Loops (Data Flywheel)',
        'Tooling Comparison: LangSmith vs Langfuse vs Prometheus + Grafana',
      ],
      content: `## 1. MLOps vs LLMOps: Why Classical Monitoring Isn't Enough

In classical ML, you own the model weights and evaluate structured numerical accuracy. In **LLMOps**, you often call external foundation models, orchestrate multi-step RAG + tool-calling agents, and debug **unstructured, non-deterministic text**.

| Dimension | Classical MLOps | LLMOps |
| :--- | :--- | :--- |
| **Primary Artifact** | Trained weights (\`.pt\`, \`.pkl\`, \`.onnx\`) | **Prompts**, retrieval configs, chunking logic, tool schemas, model routing rules |
| **Primary Failure Modes** | Accuracy drop, feature nulls, OOM | **Hallucinations**, prompt injection, JSON tool-call failures, infinite agent loops, token cost spikes |
| **Latency Metrics** | Single P50/P95 request duration | **TTFT** (Time to First Token), **TPOT** (Time Per Output Token), retrieval vs generation split |
| **Observability Unit** | Single prediction log | **Hierarchical Trace** (User Query → Query Rewrite → Vector Search → Rerank → Tool Call → LLM Synthesis) |

---

## 2. Prompt Versioning & A/B Testing

Never hardcode production system prompts as inline Python f-strings that require a full Docker rebuild and deploy just to fix an edge-case instruction.
- **Prompt Registry** (Langfuse Prompt Management, LangSmith Hub, or versioned YAML/DB): Stores immutable prompt versions (\`rag-qa:v12\`, \`rag-qa:v13\`) with labels (\`production\`, \`staging\`, \`canary\`), cached in-memory in FastAPI with a short TTL (60s) so latency overhead is **zero** and outages in the prompt server never break inference.
- **Deterministic A/B Testing**: Hash \`user_id\` or \`session_id\` modulo 100 to consistently assign users to Prompt A vs Prompt B, tagging every trace with \`prompt_version\` so you can statistically compare **cost/query, P95 TTFT, faithfulness, and thumbs-up rate**.

---

## 3. Core LLM Latency, Token & Cost Metrics

Every production LLM request MUST record these five metrics:
1. **TTFT (Time to First Token)**: Time from request receipt to first streamed token. Dominates *perceived* responsiveness (target: < 1.0–1.5s for chat).
2. **TPOT (Time Per Output Token)**: Average inter-token latency during streaming (target: < 30–50ms, i.e., >20–30 tokens/sec, faster than human reading speed).
3. **Total Latency**: $\\text{TTFT} + (\\text{TPOT} \\times \\text{Output Tokens}) + \\text{Retrieval/Tool Time}$.
4. **Token Breakdown**: \`prompt_tokens\`, \`cached_prompt_tokens\`, \`completion_tokens\`, \`reasoning_tokens\`.
5. **Cost Attribution**: Computed per span and tagged by \`tenant_id\`, \`feature\`, \`model\`, and \`prompt_version\`.

---

## 4. Production Instrumentation: OpenTelemetry + Prometheus + Langfuse

Best-practice teams emit **two complementary telemetry streams** from the same FastAPI service:
1. **Metrics (Prometheus → Grafana)**: Low-cardinality aggregated counters/histograms for infrastructure alerting (P95 TTFT, 429 rate, $/hour burn rate).
2. **Traces (OpenTelemetry / Langfuse / LangSmith)**: High-cardinality hierarchical spans storing exact prompts, retrieved chunks, tool arguments, and LLM outputs (with PII redacted).

\`\`\`python
import time
from opentelemetry import trace
from prometheus_client import Counter, Histogram

tracer = trace.get_tracer("genai.rag.service")

# Low-cardinality Prometheus metrics for Grafana & PagerDuty alerts
LLM_TTFT = Histogram(
    "llm_ttft_seconds", "Time to First Token",
    labelnames=["model", "feature"],
    buckets=[0.2, 0.5, 1.0, 1.5, 2.5, 5.0, 10.0],
)
LLM_TOKENS = Counter(
    "llm_tokens_total", "Total tokens consumed",
    labelnames=["model", "token_type", "tenant_tier"],
)
LLM_COST_USD = Counter(
    "llm_cost_usd_total", "Estimated LLM spend in USD",
    labelnames=["model", "feature"],
)

PRICING_PER_1M = {
    "claude-3-5-sonnet": {"input": 3.00, "output": 15.00},
    "claude-3-5-haiku": {"input": 0.80, "output": 4.00},
}

async def traced_rag_stream(query: str, chunks: list[str], model: str, tenant_tier: str):
    start = time.perf_counter()
    first_token_at = None
    in_tokens, out_tokens = 0, 0

    with tracer.start_as_current_span("rag.generate") as span:
        span.set_attribute("gen_ai.request.model", model)
        span.set_attribute("rag.retrieved_chunks_count", len(chunks))
        span.set_attribute("app.prompt_version", "rag-qa:v14")

        async for event in call_llm_stream(query, chunks, model):
            if event.text:
                if first_token_at is None:
                    first_token_at = time.perf_counter()
                    ttft = first_token_at - start
                    LLM_TTFT.labels(model=model, feature="rag_chat").observe(ttft)
                    span.set_attribute("gen_ai.latency.ttft_ms", round(ttft * 1000, 1))
                yield event.text
            if event.usage:
                in_tokens = event.usage.input_tokens
                out_tokens = event.usage.output_tokens

        total_sec = time.perf_counter() - start
        tpot_ms = ((total_sec - (first_token_at - start)) / max(out_tokens - 1, 1)) * 1000 if first_token_at else 0

        cost = (
            (in_tokens / 1e6) * PRICING_PER_1M[model]["input"]
            + (out_tokens / 1e6) * PRICING_PER_1M[model]["output"]
        )
        LLM_TOKENS.labels(model=model, token_type="input", tenant_tier=tenant_tier).inc(in_tokens)
        LLM_TOKENS.labels(model=model, token_type="output", tenant_tier=tenant_tier).inc(out_tokens)
        LLM_COST_USD.labels(model=model, feature="rag_chat").inc(cost)

        span.set_attribute("gen_ai.usage.input_tokens", in_tokens)
        span.set_attribute("gen_ai.usage.output_tokens", out_tokens)
        span.set_attribute("gen_ai.usage.cost_usd", round(cost, 6))
        span.set_attribute("gen_ai.latency.tpot_ms", round(tpot_ms, 2))
\`\`\`

---

## 5. Online Evaluation Monitoring & The Human Feedback Flywheel

Offline golden datasets go stale quickly. Production LLMOps closes the loop:

\`\`\`mermaid
flowchart LR
    Prod["Live Production Traces"] --> Sample["Async 5–10% Sampler"]
    Sample --> Judge["Online LLM-as-a-Judge\n(Faithfulness, Relevance, Toxicity)"]
    Prod --> Feedback["Explicit & Implicit User Signals\n(Thumbs Down, Copy, Regenerate, Abandon)"]
    Judge -->|"Low Score (<0.7)"| Queue["Human Annotation Queue"]
    Feedback -->|"Negative Signal"| Queue
    Queue --> Dataset["Curated Golden Eval & Fine-Tuning Dataset"]
    Dataset --> Improve["Prompt / Retrieval / LoRA Iteration"]
    Improve --> Prod
\`\`\`

- **Online Evaluation**: Asynchronously sample 5–10% of production traces (never blocking the user response!) and score them with a fast judge model for **Faithfulness** (grounded in retrieved chunks?), **Answer Relevance**, and **PII/Policy compliance**. Alert when 24h rolling faithfulness drops below SLA.
- **Implicit + Explicit Feedback**: Explicit thumbs-up/down is sparse (<3% of users click). Combine it with **implicit signals**—user clicked "Copy", accepted code diff, immediately rephrased the same query, or hit "Regenerate"—linked directly to the exact \`trace_id\`.

---

## 6. LLMOps Observability Stack Comparison

| Tool | Category | Open Source / Self-Hostable? | Strengths | Limitations |
| :--- | :--- | :--- | :--- | :--- |
| **LangSmith** | LLM Observability & Eval | Commercial SaaS (Enterprise self-host) | Deepest LangChain/LangGraph trace visualization, annotation queues, prompt playground | Proprietary pricing; tightest UX when using LangChain ecosystem |
| **Langfuse** | LLM Observability & Prompt Mgmt | **Yes (MIT Open Source)** + Cloud | Framework-agnostic (OTel native), built-in prompt registry, cost tracking, easy VPC self-hosting (ClickHouse + Postgres) | Requires self-ops if hosting at massive scale (millions of traces/day) |
| **Prometheus + Grafana** | Infra & Metrics Monitoring | **Yes (CNCF Standard)** | Best-in-class time-series alerting (P95 TTFT, GPU VRAM, KV cache, $/hr burn, HTTP 429s) | **Cannot store full text prompts/traces** (high cardinality blows up TSDB memory) |

**Production Rule**: Use **Prometheus + Grafana** for real-time infrastructure/SLA alerting + **Langfuse or LangSmith** (fed via OpenTelemetry) for deep prompt/retrieval trace debugging and online evaluations.
`,
      keyConcepts: [
        'LLMOps shifts focus from static model weights to versioned prompts, retrieval pipelines, agent traces, and semantic quality',
        'Track TTFT (perceived speed), TPOT (streaming fluidity), token breakdown, and per-tenant/per-feature USD cost on every LLM call',
        'Pair Prometheus + Grafana (low-cardinality SLA & cost alerting) with Langfuse/LangSmith via OpenTelemetry (high-cardinality prompt/chunk trace debugging)',
        'Run online LLM-as-a-judge evaluations asynchronously on a 5–10% sample so monitoring never adds latency to user requests',
        'Close the data flywheel by funneling negative user feedback (explicit + implicit) and low-scoring online evals into curated golden regression datasets',
      ],
      quickRevision: [
        'Never put high-cardinality fields (`user_id`, `trace_id`, `prompt_text`) as Prometheus metric labels—it will OOM Prometheus!',
        'Cache fetched prompts from your Prompt Registry in memory with a TTL + fallback default so a Langfuse/LangSmith outage never breaks prod.',
        'TTFT = latency to first streamed token; TPOT = average ms per subsequent output token.',
        'Always scrub PII (emails, SSNs, API keys) before exporting trace payloads to external observability SaaS tools.',
      ],
      commonMistakes: [
        'Running synchronous LLM-as-a-judge evaluations inline before returning the response to the user, doubling latency and LLM cost.',
        'Logging raw unredacted customer prompts and documents to third-party SaaS tracing platforms in violation of GDPR/HIPAA.',
        'Using `user_id` or `query` as a Prometheus label, causing cardinality explosion and crashing the monitoring stack.',
      ],
      realWorldApplications: [
        'Enterprise copilots self-hosting Langfuse in their private AWS VPC (ECS + Aurora + ClickHouse) so zero PII leaves the corporate boundary while engineers debug multi-step agent traces.',
        'AI SaaS platforms using Prometheus + Grafana dashboards to track real-time gross margin (revenue per tenant vs live LLM token cost per tenant).',
      ],
      interviewQuestions: [
        {
          id: 'iq-20-2-1',
          level: 'Beginner',
          question: 'What are TTFT and TPOT in LLM observability, and why do both matter more than just total response latency?',
          directAnswer:
            'TTFT (Time to First Token) measures how long the user waits before streaming starts, while TPOT (Time Per Output Token) measures the speed of subsequent tokens. For streaming chat UIs, a low TTFT (<1.5s) makes a 10-second answer feel instant, whereas a 6-second TTFT feels broken.',
          explanation:
            'Total latency varies wildly with output length (a 50-token answer vs an 800-token essay), making it noisy for SLA alerting. Separating TTFT isolates retrieval + prompt prefill bottlenecks, while TPOT isolates decode/GPU memory-bandwidth bottlenecks.',
          realWorldContext:
            'If TTFT spikes while TPOT stays flat, engineers immediately look at vector DB retrieval latency or oversized prompt prefill; if TPOT spikes, they inspect GPU batch congestion or provider throttling.',
          followUps: [
            'How does prompt caching affect TTFT vs TPOT?',
            'What TPOT corresponds to comfortable human reading speed?',
          ],
          commonMistakes: [
            'Tracking only end-to-end HTTP duration on streaming endpoints, which mixes short and long generations into an uninterpretable P95 metric.',
          ],
        },
        {
          id: 'iq-20-2-2',
          level: 'Intermediate',
          question: 'Why do production AI teams run BOTH Prometheus/Grafana AND a dedicated LLM tracing tool like Langfuse or LangSmith?',
          directAnswer:
            'Prometheus/Grafana excel at low-cardinality numeric time-series alerting (P95 TTFT, 429 error spikes, GPU KV-cache, $/hr burn) at minimal cost, while Langfuse/LangSmith store high-cardinality hierarchical text traces (exact prompts, retrieved chunks, tool calls, eval scores) needed to debug hallucinations.',
          explanation:
            'Prometheus is a time-series database designed for numeric metrics with bounded label sets—attempting to attach raw prompts or `trace_id` labels causes instant cardinality explosion. Conversely, LLM tracing tools are built for inspecting nested spans, replaying prompts in a playground, and attaching human/LLM evaluation scores.',
          realWorldContext:
            'An on-call engineer gets paged by Grafana when P95 TTFT breaches 2.5s or faithfulness drops, then jumps into Langfuse filtered by `prompt_version=v14` to inspect the failing retrieval spans.',
          followUps: [
            'How does OpenTelemetry (OTel) help avoid vendor lock-in across observability tools?',
            'When would you self-host Langfuse instead of using LangSmith Cloud?',
          ],
          commonMistakes: [
            'Adding `tenant_id` or `request_id` to Prometheus labels on a multi-million-user app, causing Prometheus RAM exhaustion.',
          ],
        },
        {
          id: 'iq-20-2-3',
          level: 'Advanced',
          question: 'How do you design a Prompt Versioning and A/B Testing system that lets engineers iterate quickly without introducing runtime latency or single points of failure?',
          directAnswer:
            'Store versioned immutable prompts in a Prompt Registry (e.g., Langfuse/Git-backed S3), cache them in-process in FastAPI with background TTL refresh and a baked-in fallback default, assign A/B cohorts deterministically by hashing `user_id`, and tag every OTel trace with `prompt_version` and `cohort`.',
          explanation:
            'Fetching prompts synchronously over HTTP on every chat request adds 50–150ms latency and makes your prompt server a hard availability dependency. With local TTL caching (e.g., 60s async refresh) + bundled fallback defaults, inference stays sub-millisecond and resilient to registry downtime. Deterministic hashing guarantees a user does not bounce between Prompt A and Prompt B mid-conversation.',
          realWorldContext:
            'Teams compare Cohort A vs Cohort B over 5,000+ conversations across four guardrails: Faithfulness, User Thumbs-Up/Copy Rate, P95 TTFT, and Average Cost per Session.',
          followUps: [
            'How do you prevent prompt edits from breaking strict Pydantic tool-calling schemas in code?',
            'How many samples do you need before declaring a prompt A/B test winner?',
          ],
          commonMistakes: [
            'Allowing non-engineers to edit live production prompts containing Jinja variables (`{{context}}`) without schema validation, crashing the API with `KeyError`.',
          ],
        },
        {
          id: 'iq-20-2-4',
          level: 'Senior',
          question: 'Your enterprise RAG agent handles 500,000 requests/day. Stakeholders complain about occasional hallucinations and rising costs, but less than 1% of users click thumbs-down. Design the observability, online eval, and feedback flywheel.',
          directAnswer:
            'Instrument full OTel traces with PII redaction, deploy stratified async online LLM-as-a-judge evaluation on 5% of traffic (plus 100% of guardrail/error/high-cost outliers), capture implicit user signals (regenerations, immediate query rewrites, abandonment), and route low-scoring traces into a weekly human-annotated golden dataset.',
          explanation:
            'At 500k req/day, running a frontier LLM judge on 100% of traffic would be prohibitively expensive. Instead: (1) sample 5% uniformly for unbiased baseline tracking (25k evals/day using a fast cheap judge like Haiku/Flash/Mini) and oversample 100% of anomalies (latency > 10s, token cost > $0.10, tool retry loops, user clicked "Regenerate"); (2) compute groundedness/faithfulness against retrieved chunks and link every trace to tenant/feature cost dashboards; (3) cluster failing traces weekly by topic/embedding to find systemic retrieval gaps (missing docs vs bad chunking) and add verified fixes to the CI golden eval suite.',
          realWorldContext:
            'This exact "Data Flywheel" turns production traffic into a compounding competitive moat—every week’s production failures become next week’s permanent CI regression tests.',
          followUps: [
            'How do you calibrate an online LLM judge against human SME ratings (Cohen’s kappa / Spearman correlation)?',
            'How do you scrub PII before storing traces for human annotation?',
          ],
          commonMistakes: [
            'Collecting millions of traces in Langfuse/LangSmith without ever reviewing clusters of failures or promoting them into the CI regression dataset ("write-only observability").',
          ],
        },
      ],
      quiz: [
        {
          id: 'q-20-2-1',
          question: 'In a streaming RAG application, P95 TTFT suddenly jumps from 0.9s to 4.2s while TPOT remains steady at 25ms/token. Where is the most likely bottleneck?',
          options: [
            'Slow token decoding speed on the GPU',
            'Retrieval latency, reranking, or oversized prompt prefill before generation starts',
            'Client-side browser rendering of Markdown',
            'Prometheus scraping interval',
          ],
          correctIndex: 1,
          explanation: 'TTFT captures everything before the first token is emitted (retrieval, reranking, prompt prefill). Steady TPOT confirms decoding speed itself is healthy.',
        },
        {
          id: 'q-20-2-2',
          question: 'Why should you NEVER add `trace_id` or raw `user_query` as a label on a Prometheus Histogram metric?',
          options: [
            'Prometheus only accepts uppercase labels',
            'Unbounded high-cardinality labels cause memory explosion and crash Prometheus',
            'Grafana cannot plot string labels',
            'OpenTelemetry blocks Prometheus labels',
          ],
          correctIndex: 1,
          explanation: 'Every unique label combination creates a new time series in Prometheus RAM. High-cardinality values belong in distributed traces (Langfuse/LangSmith), not Prometheus labels.',
        },
        {
          id: 'q-20-2-3',
          question: 'How should online LLM-as-a-judge evaluations be executed in a high-traffic production GenAI service?',
          options: [
            'Synchronously before sending the response to the user',
            'Asynchronously out-of-band on a representative sample (e.g., 5–10%) plus error/feedback outliers',
            'Only once per year during manual audits',
            'Inside the Kubernetes livenessProbe',
          ],
          correctIndex: 1,
          explanation: 'Running online evals asynchronously on a sample avoids adding latency to user requests while keeping evaluation costs bounded and catching quality regressions quickly.',
        },
      ],
      flashcards: [
        {
          id: 'fc-20-2-1',
          front: 'TTFT vs TPOT',
          back: 'TTFT (Time to First Token) = wait time before streaming begins (retrieval + prefill). TPOT (Time Per Output Token) = average ms between streamed tokens (decode speed).',
          tag: 'LLM Latency',
        },
        {
          id: 'fc-20-2-2',
          front: 'Prometheus/Grafana vs Langfuse/LangSmith',
          back: 'Prometheus/Grafana handle low-cardinality numeric SLA/cost alerting. Langfuse/LangSmith handle high-cardinality hierarchical text traces, prompt registries, and evals.',
          tag: 'Observability',
        },
        {
          id: 'fc-20-2-3',
          front: 'LLMOps Data Flywheel',
          back: 'Production traces + implicit/explicit user feedback + low online eval scores -> human annotation queue -> curated golden dataset -> CI regression gate & fine-tuning.',
          tag: 'Feedback Loops',
        },
      ],
    },
  ],
};
