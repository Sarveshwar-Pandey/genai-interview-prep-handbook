import type { ChecklistItem } from '../types/curriculum';

export const INTERVIEW_CHECKLIST: ChecklistItem[] = [
  // 1. Python & DSA (4 items)
  {
    id: 'chk-py-01',
    category: 'Python & DSA',
    title: 'Master Core Python Internals (GIL, Generators, Decorators, Asyncio)',
    description:
      'Explain CPython GIL vs `multiprocessing` vs `asyncio`, write parameterized decorators with `functools.wraps`, and stream multi-GB JSONL files lazily with generators.',
  },
  {
    id: 'chk-py-02',
    category: 'Python & DSA',
    title: 'Solve Strings, Hash Maps, Sliding Window & Heap Problems Cold',
    description:
      'Implement Two Sum, Longest Substring Without Repeating Characters, Group Anagrams, and Top-K Frequent Elements (min-heap) with optimal Big-O time/space complexity.',
  },
  {
    id: 'chk-py-03',
    category: 'Python & DSA',
    title: 'Implement Graphs, DAG Topological Sort & O(1) LRU Cache',
    description:
      'Code Kahn BFS topological sort with cycle detection (directly relevant to LangGraph DAGs) and a doubly linked list + dict LRU cache from scratch.',
  },
  {
    id: 'chk-py-04',
    category: 'Python & DSA',
    title: 'Write Production Async & Rate-Limiting Primitives',
    description:
      'Build an `asyncio.Semaphore` / `asyncio.Queue` batch LLM client with timeouts, error isolation, exponential backoff with jitter, and a Token Bucket rate limiter.',
  },

  // 2. Math, ML & DL Foundations (3 items)
  {
    id: 'chk-ml-01',
    category: 'Math, ML & DL Foundations',
    title: 'Vectorize Cosine Similarity, Softmax & K-Means in NumPy',
    description:
      'Explain cosine similarity vs dot product vs L2 distance, numerically stable log-sum-exp softmax, and implement vectorized Top-K retrieval and K-Means++ in NumPy.',
  },
  {
    id: 'chk-ml-02',
    category: 'Math, ML & DL Foundations',
    title: 'Diagnose Bias-Variance, Regularization & Imbalanced Classification Metrics',
    description:
      'Choose accurately between Precision, Recall, F1, PR-AUC, ROC-AUC, and calibration; explain L1/L2 regularization, dropout, and data leakage prevention.',
  },
  {
    id: 'chk-ml-03',
    category: 'Math, ML & DL Foundations',
    title: 'Trace Backpropagation, LayerNorm vs RMSNorm & AdamW Optimization',
    description:
      'Walk through vanishing/exploding gradients, residual skip connections, why Pre-LN / RMSNorm stabilizes deep networks, and decoupled weight decay in AdamW.',
  },

  // 3. Transformers & LLM Internals (4 items)
  {
    id: 'chk-llm-01',
    category: 'Transformers & LLM Internals',
    title: 'Derive Scaled Dot-Product Multi-Head Attention & KV Cache Math',
    description:
      'Explain why attention scales by 1/sqrt(d_k), compute KV-cache VRAM footprint (`2 * L * n_kv_heads * d_head * seq_len * bytes`), and compare MHA vs MQA vs GQA.',
  },
  {
    id: 'chk-llm-02',
    category: 'Transformers & LLM Internals',
    title: 'Explain BPE Tokenization, RoPE Positional Encodings & MoE Routing',
    description:
      'Articulate how BPE/SentencePiece impacts multilingual & code token costs, why RoPE enables context extension, and how Mixture-of-Experts balances active vs total parameters.',
  },
  {
    id: 'chk-llm-03',
    category: 'Transformers & LLM Internals',
    title: 'Control Decoding & Structured Outputs Reliably',
    description:
      'Contrast greedy decoding, temperature, top-k, top-p (nucleus), beam search, and constrained JSON-schema decoding (Pydantic Structured Outputs / Outlines).',
  },
  {
    id: 'chk-llm-04',
    category: 'Transformers & LLM Internals',
    title: 'Distinguish Pretraining, SFT, RLHF (PPO), DPO & GRPO Alignment',
    description:
      'Explain what each post-training stage optimizes, why DPO removes the separate reward model, and how verifiable rewards power reasoning models (GRPO).',
  },

  // 4. RAG & Vector Databases (4 items)
  {
    id: 'chk-rag-01',
    category: 'RAG & Vector Databases',
    title: 'Design Structure-Aware, Parent-Child & Contextual Chunking Strategies',
    description:
      'Select chunk sizes and overlap empirically, preserve document/section headers, and explain when Parent-Child or semantic chunking beats fixed-size splitting.',
  },
  {
    id: 'chk-rag-02',
    category: 'RAG & Vector Databases',
    title: 'Explain HNSW, IVF-PQ & Scalar Quantization Vector Index Trade-offs',
    description:
      'Compare recall, latency, and RAM footprint across Flat, HNSW (`M`, `efConstruction`, `efSearch`), IVF-PQ, and int8/binary quantization in Qdrant/FAISS/pgvector.',
  },
  {
    id: 'chk-rag-03',
    category: 'RAG & Vector Databases',
    title: 'Build Two-Stage Hybrid Retrieval (Dense + BM25 RRF + Cross-Encoder Rerank)',
    description:
      'Justify why hybrid search fixes lexical/acronym blind spots, write Reciprocal Rank Fusion from scratch, and explain bi-encoder vs cross-encoder latency/accuracy trade-offs.',
  },
  {
    id: 'chk-rag-04',
    category: 'RAG & Vector Databases',
    title: 'Evaluate & Debug RAG End-to-End (Recall@K, NDCG, Faithfulness, Abstention)',
    description:
      'Separate retrieval failures (Context Recall/Precision) from generation failures (Faithfulness/Hallucination) using RAGAS and golden datasets.',
  },

  // 5. Agents, LangGraph & MCP (4 items)
  {
    id: 'chk-agt-01',
    category: 'Agents, LangGraph & MCP',
    title: 'Implement a Framework-Free ReAct Tool-Calling Loop with Safety Guards',
    description:
      'Code a typed tool registry, JSON argument validation with self-correcting error observations, loop detection, and `max_steps` termination bounds.',
  },
  {
    id: 'chk-agt-02',
    category: 'Agents, LangGraph & MCP',
    title: 'Architect Stateful Multi-Agent Workflows in LangGraph',
    description:
      'Design typed state reducers, conditional routing edges, parallel `Send()` fan-out, durable Postgres checkpointing, and Human-in-the-Loop `interrupt()` approvals.',
  },
  {
    id: 'chk-agt-03',
    category: 'Agents, LangGraph & MCP',
    title: 'Build & Secure Custom Model Context Protocol (MCP) Servers',
    description:
      'Explain MCP Host/Client/Server architecture, Tools vs Resources vs Prompts, `stdio` vs Streamable HTTP transports, and OAuth/RBAC tool sandboxing.',
  },
  {
    id: 'chk-agt-04',
    category: 'Agents, LangGraph & MCP',
    title: 'Evaluate Agent Trajectories, Reliability & Cost Bounds',
    description:
      'Measure tool-selection accuracy, argument validity, step efficiency, and task pass@k; justify when a deterministic workflow beats an autonomous agent.',
  },

  // 6. Fine-Tuning & Inference Optimization (3 items)
  {
    id: 'chk-ft-01',
    category: 'Fine-Tuning & Inference Optimization',
    title: 'Decide Rigorously Between Prompting, RAG & Fine-Tuning (LoRA / QLoRA)',
    description:
      'Articulate when fine-tuning wins (style, narrow structured format, latency/cost distillation) vs RAG (dynamic factual knowledge), and explain LoRA rank `r`, `alpha`, and 4-bit NF4 QLoRA.',
  },
  {
    id: 'chk-ft-02',
    category: 'Fine-Tuning & Inference Optimization',
    title: 'Explain vLLM PagedAttention, Continuous Batching & Prefill vs Decode',
    description:
      'Distinguish compute-bound prefill (TTFT) from memory-bandwidth-bound decode (TPOT/ITL), and explain how PagedAttention and prefix caching eliminate KV-cache fragmentation.',
  },
  {
    id: 'chk-ft-03',
    category: 'Fine-Tuning & Inference Optimization',
    title: 'Apply Quantization (FP8, AWQ, GPTQ) & Speculative Decoding',
    description:
      'Estimate GPU VRAM needs for 7B/70B models across FP16/FP8/INT4, and explain how draft-model speculative decoding accelerates decode without changing output distribution.',
  },

  // 7. Backend, Cloud & LLMOps (3 items)
  {
    id: 'chk-ops-01',
    category: 'Backend, Cloud & LLMOps',
    title: 'Ship Production FastAPI LLM Services (SSE, Redis Cache, Circuit Breakers)',
    description:
      'Implement non-blocking SSE streaming with disconnect cancellation, canonical/semantic Redis caching, distributed Lua rate limits, and multi-provider fallback routing.',
  },
  {
    id: 'chk-ops-02',
    category: 'Backend, Cloud & LLMOps',
    title: 'Operate Prompt Registries, OpenTelemetry Tracing & CI Evaluation Gates',
    description:
      'Version prompts immutably, trace full retrieval+generation waterfalls in Langfuse/OTel, calibrate LLM-as-a-Judge against human labels, and block regressions in CI.',
  },
  {
    id: 'chk-ops-03',
    category: 'Backend, Cloud & LLMOps',
    title: 'Optimize Unit Economics (Model Routing, Prompt Caching & Spend Guardrails)',
    description:
      'Calculate per-query token economics, route easy queries to small models, leverage provider prompt caching, and enforce per-tenant daily USD caps.',
  },

  // 8. AI System Design & Security (3 items)
  {
    id: 'chk-sys-01',
    category: 'AI System Design & Security',
    title: 'Lead a 45-Minute GenAI System Design Interview End-to-End',
    description:
      'Structure requirements, QPS/token/storage back-of-the-envelope math, retrieval/agent architecture, latency budgets, failure modes, and offline/online evaluation.',
  },
  {
    id: 'chk-sys-02',
    category: 'AI System Design & Security',
    title: 'Enforce Multi-Tenant Isolation, RBAC ACL Filtering & PII Redaction',
    description:
      'Derive `tenant_id` and ACL groups strictly from verified JWTs, apply filters before reranking/caching, and scrub PII with Presidio before external API calls or logging.',
  },
  {
    id: 'chk-sys-03',
    category: 'AI System Design & Security',
    title: 'Defend Against Prompt Injection, Indirect Tool Hijacking & Data Exfiltration',
    description:
      'Apply OWASP LLM Top 10 mitigations: least-privilege tool schemas, untrusted-data isolation, deterministic SQL/path guards, output validators, and HITL confirmation for destructive actions.',
  },
];
