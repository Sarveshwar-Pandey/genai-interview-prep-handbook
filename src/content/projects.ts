import type { ProjectSpec } from '../types/curriculum';

export const ALL_PROJECTS: ProjectSpec[] = [
  {
    id: 'proj-01-streaming-chatbot',
    title: 'Streaming Multi-Turn LLM Chatbot with Token Budgeting',
    difficulty: 'Beginner',
    estimatedHours: 8,
    summary:
      'Build a low-latency, multi-turn conversational assistant with Server-Sent Events (SSE) token streaming, deterministic `tiktoken` sliding-window memory budgeting, and persistent SQLite conversation storage.',
    problemStatement:
      'Naive LLM chatbots wait for the full completion before rendering (high perceived latency) and silently crash with HTTP 400 context-length errors once conversations grow long. Production assistants must stream tokens within <500ms TTFT while keeping every prompt strictly inside a configurable token budget.',
    requirements: [
      'Stream assistant tokens live over HTTP SSE with <500ms Time-to-First-Token (TTFT).',
      'Enforce a strict token budget (e.g., 6,000 input tokens) preserving the system prompt and most recent turns, summarizing or trimming older turns.',
      'Persist conversation threads in SQLite with session IDs and per-turn token/cost telemetry.',
      'Handle client disconnects cleanly so upstream LLM streams are cancelled instead of wasting tokens.',
    ],
    architectureMermaid: `flowchart LR
  UI["Web / CLI Client"] -->|POST /chat/stream| API["FastAPI SSE Endpoint"]
  API --> Budget["Token Budget Manager (tiktoken)"]
  Budget --> DB[("SQLite Session Store")]
  Budget -->|Trimmed Messages| LLM["OpenAI / Anthropic Streaming API"]
  LLM -->|Token Deltas| API
  API -->|SSE data: chunks| UI`,
    techStack: [
      {
        name: 'FastAPI + Uvicorn',
        role: 'Async HTTP & SSE Server',
        justification: 'Native `StreamingResponse` and `asyncio` support make concurrent token streaming lightweight and simple.',
      },
      {
        name: 'tiktoken',
        role: 'Token Counter',
        justification: 'Fast Rust-backed BPE tokenizer for exact prompt token accounting before calling the LLM.',
      },
      {
        name: 'SQLite + aiosqlite',
        role: 'Session Persistence',
        justification: 'Zero-ops embedded relational storage for chat threads, turn metadata, and token cost logs.',
      },
      {
        name: 'OpenAI Python SDK (AsyncOpenAI)',
        role: 'LLM Client',
        justification: 'Async streaming interface compatible with OpenAI, Azure OpenAI, vLLM, and LiteLLM proxies.',
      },
    ],
    folderStructure: `streaming-chatbot/
├── app/
│   ├── main.py          # FastAPI routes & SSE streaming
│   ├── budget.py        # tiktoken sliding-window trimmer
│   ├── store.py         # Async SQLite persistence
│   └── config.py        # Pydantic Settings
├── tests/
│   └── test_budget.py   # Deterministic token-trimming tests
├── Dockerfile
└── requirements.txt`,
    implementationSteps: [
      {
        title: '1. Implement Exact Token Budget Trimming',
        description:
          'Keep the system prompt pinned at index 0 and walk backward from the newest message, adding turns only while the running token count stays below `max_input_tokens`.',
        language: 'python',
        code: `import tiktoken


def trim_messages_to_budget(
    messages: list[dict[str, str]],
    max_input_tokens: int = 6000,
    model: str = "gpt-4o-mini",
) -> list[dict[str, str]]:
    enc = tiktoken.encoding_for_model(model)

    def count_msg(msg: dict[str, str]) -> int:
        # 4 tokens framing overhead per chat message
        return 4 + len(enc.encode(msg["role"])) + len(enc.encode(msg["content"]))

    system_msgs = [m for m in messages if m["role"] == "system"]
    chat_msgs = [m for m in messages if m["role"] != "system"]

    used = sum(count_msg(m) for m in system_msgs) + 2
    kept_reversed: list[dict[str, str]] = []

    for msg in reversed(chat_msgs):
        cost = count_msg(msg)
        if used + cost > max_input_tokens:
            break
        kept_reversed.append(msg)
        used += cost

    return system_msgs + list(reversed(kept_reversed))`,
      },
      {
        title: '2. Create Async SQLite Session Store',
        description:
          'Persist user and assistant turns asynchronously along with prompt/completion token counts for cost tracking.',
        language: 'python',
        code: `import aiosqlite

SCHEMA = """
CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_session ON messages(session_id, id);
"""


async def init_db(db_path: str = "chat.db") -> None:
    async with aiosqlite.connect(db_path) as db:
        await db.executescript(SCHEMA)
        await db.commit()


async def save_message(db_path: str, session_id: str, role: str, content: str) -> None:
    async with aiosqlite.connect(db_path) as db:
        await db.execute(
            "INSERT INTO messages (session_id, role, content) VALUES (?, ?, ?)",
            (session_id, role, content),
        )
        await db.commit()`,
      },
      {
        title: '3. Build FastAPI SSE Streaming Endpoint with Disconnect Handling',
        description:
          'Stream token deltas as `data: {"delta": "..."}` events and cancel generation immediately if `await request.is_disconnected()` becomes true.',
        language: 'python',
        code: `import json
from fastapi import FastAPI, Request
from fastapi.responses import StreamingResponse
from openai import AsyncOpenAI

app = FastAPI()
client = AsyncOpenAI()


@app.post("/chat/stream")
async def chat_stream(session_id: str, user_text: str, request: Request):
    history = [{"role": "system", "content": "You are a concise AI assistant."}]
    history.append({"role": "user", "content": user_text})
    trimmed = trim_messages_to_budget(history, max_input_tokens=6000)

    async def event_generator():
        full_reply: list[str] = []
        stream = await client.chat.completions.create(
            model="gpt-4o-mini",
            messages=trimmed,
            stream=True,
        )
        async for chunk in stream:
            if await request.is_disconnected():
                await stream.close()
                break
            delta = chunk.choices[0].delta.content or ""
            if delta:
                full_reply.append(delta)
                yield f"data: {json.dumps({'delta': delta})}\\n\\n"
        yield "data: [DONE]\\n\\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")`,
      },
      {
        title: '4. Containerize with a Minimal Dockerfile',
        description:
          'Package the FastAPI app for deterministic local or cloud runs with health checks.',
        language: 'dockerfile',
        code: `FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app ./app
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]`,
      },
    ],
    testingStrategy:
      'Unit-test `trim_messages_to_budget` with boundary cases (oversized single message, pinned system prompt, exact budget equality). Use `pytest-asyncio` and `httpx.AsyncClient` with a mocked async generator for `AsyncOpenAI` to verify SSE framing and client-disconnect cleanup.',
    deploymentStrategy:
      'Deploy as a stateless container on Cloud Run, Fly.io, or ECS with a mounted volume (or swap SQLite for managed Postgres when scaling past 1 replica). Disable proxy buffering (`X-Accel-Buffering: no`) on Nginx/load balancers so SSE chunks flush immediately.',
    monitoringStrategy:
      'Log structured JSON per turn with `session_id`, `ttft_ms`, `total_latency_ms`, `input_tokens`, `output_tokens`, and `estimated_cost_usd`. Alert when p95 TTFT exceeds 1.5s or upstream 429 rate exceeds 2%.',
    improvements: [
      'Replace hard truncation with rolling conversation summarization so older context is compressed rather than dropped.',
      'Add prompt caching headers for long static system prompts to cut input token costs by 50–90%.',
    ],
    challenges: [
      'Reverse proxies (Nginx/Cloudflare) buffer SSE streams by default unless `X-Accel-Buffering: no` is set.',
      'Client disconnects mid-stream can silently leak open upstream LLM connections if not checked explicitly.',
    ],
  },
  {
    id: 'proj-02-doc-qa-summarizer',
    title: 'Document Q&A & Structured Summarizer',
    difficulty: 'Beginner',
    estimatedHours: 10,
    summary:
      'Create a reliable document ingestion and structured extraction pipeline that parses PDF/Markdown/DOCX files and emits schema-validated JSON summaries, key risks, action items, and grounded Q&A using Pydantic Structured Outputs.',
    problemStatement:
      'Analysts waste hours reading 50-page contracts, RFCs, and earnings reports, while naive "summarize this" prompts produce unformatted prose that cannot be stored in databases or verified against source pages.',
    requirements: [
      'Extract clean text with page numbers from PDF, Markdown, and plain-text files.',
      'Enforce strict JSON output matching a Pydantic v2 schema (`ExecutiveSummary`, `RiskItem`, `ActionItem`).',
      'Support map-reduce summarization for documents exceeding the single-call context window.',
      'Include verbatim page citations for every extracted risk and Q&A answer.',
    ],
    architectureMermaid: `flowchart LR
  Doc["PDF / MD / TXT"] --> Parser["PyMuPDF Page Extractor"]
  Parser --> Router{"Fits Context?"}
  Router -->|Yes| Single["Single-Pass Structured LLM"]
  Router -->|No| MapReduce["Map Chunks -> Reduce Merge"]
  Single --> Validator["Pydantic v2 Schema Validator"]
  MapReduce --> Validator
  Validator --> Output["Typed JSON + Citations"]`,
    techStack: [
      {
        name: 'PyMuPDF (fitz)',
        role: 'PDF Text Extraction',
        justification: '10x faster than pypdf with accurate page-level layout extraction and table preservation.',
      },
      {
        name: 'Pydantic v2',
        role: 'Structured Output Contracts',
        justification: 'Generates JSON Schemas directly for LLM constrained decoding and validates returned payloads.',
      },
      {
        name: 'OpenAI Structured Outputs / Instructor',
        role: 'Guaranteed JSON Extraction',
        justification: 'Eliminates fragile regex JSON parsing and auto-retries on schema validation errors.',
      },
      {
        name: 'Typer + Rich',
        role: 'CLI & Inspection UX',
        justification: 'Clean command-line workflow for batch-processing folders of documents.',
      },
    ],
    folderStructure: `doc-summarizer/
├── src/
│   ├── schemas.py       # Pydantic v2 output models
│   ├── loader.py        # PDF/MD page-preserving loader
│   ├── pipeline.py      # Single-pass & map-reduce summarizer
│   └── cli.py           # Typer entrypoint
├── sample_docs/
└── tests/
    └── test_schemas.py`,
    implementationSteps: [
      {
        title: '1. Define Strict Pydantic v2 Output Schemas',
        description:
          'Model the exact business artifact so downstream systems can ingest summaries directly into Postgres or Slack.',
        language: 'python',
        code: `from typing import Literal
from pydantic import BaseModel, Field


class CitedPoint(BaseModel):
    statement: str = Field(..., description="Concise factual claim")
    page_numbers: list[int] = Field(..., min_length=1)
    quote: str = Field(..., description="Short verbatim quote supporting the claim")


class DocumentSummary(BaseModel):
    title: str
    tldr: str = Field(..., max_length=600)
    key_findings: list[CitedPoint] = Field(..., min_length=1, max_length=7)
    risks: list[CitedPoint] = Field(default_factory=list)
    confidence: Literal["high", "medium", "low"]`,
      },
      {
        title: '2. Extract Page-Numbered Text with PyMuPDF',
        description:
          'Tag every page with explicit `[Page N]` markers so the LLM can cite exact pages reliably.',
        language: 'python',
        code: `from pathlib import Path
import fitz  # PyMuPDF


def load_pdf_pages(path: Path) -> list[tuple[int, str]]:
    pages: list[tuple[int, str]] = []
    with fitz.open(path) as doc:
        for idx, page in enumerate(doc, start=1):
            text = page.get_text("text").strip()
            if text:
                pages.append((idx, text))
    return pages


def format_pages_for_prompt(pages: list[tuple[int, str]]) -> str:
    return "\\n\\n".join(f"[Page {num}]\\n{text}" for num, text in pages)`,
      },
      {
        title: '3. Run Schema-Enforced Extraction with Map-Reduce Fallback',
        description:
          'Use `client.beta.chat.completions.parse` for constrained decoding; when input exceeds token limits, summarize page batches concurrently and reduce into one final `DocumentSummary`.',
        language: 'python',
        code: `import asyncio
from openai import AsyncOpenAI

client = AsyncOpenAI()


async def summarize_segment(segment_text: str) -> DocumentSummary:
    resp = await client.beta.chat.completions.parse(
        model="gpt-4o-mini",
        temperature=0.0,
        messages=[
            {
                "role": "system",
                "content": (
                    "Extract a grounded summary strictly from the provided pages. "
                    "Every claim MUST include exact [Page N] numbers and a verbatim quote."
                ),
            },
            {"role": "user", "content": segment_text},
        ],
        response_format=DocumentSummary,
    )
    parsed = resp.choices[0].message.parsed
    assert parsed is not None
    return parsed


async def map_reduce_summarize(pages: list[tuple[int, str]], pages_per_batch: int = 12) -> DocumentSummary:
    batches = [
        format_pages_for_prompt(pages[i : i + pages_per_batch])
        for i in range(0, len(pages), pages_per_batch)
    ]
    if len(batches) == 1:
        return await summarize_segment(batches[0])

    partials = await asyncio.gather(*(summarize_segment(b) for b in batches))
    combined = "\\n\\n".join(p.model_dump_json() for p in partials)
    return await summarize_segment(f"Merge these partial section summaries:\\n{combined}")`,
      },
      {
        title: '4. Verify Verbatim Quotes Programmatically',
        description:
          'Post-verify every returned quote against the source page text to flag hallucinated citations before returning results to users.',
        language: 'python',
        code: `def verify_citations(summary: DocumentSummary, pages: dict[int, str]) -> list[str]:
    warnings: list[str] = []
    for point in summary.key_findings + summary.risks:
        matched = any(
            point.quote.lower() in pages.get(p, "").lower()
            for p in point.page_numbers
        )
        if not matched:
            warnings.append(f"Unverified quote on pages {point.page_numbers}: {point.quote[:60]}")
    return warnings`,
      },
    ],
    testingStrategy:
      'Maintain a golden test set of 10 diverse PDFs (scanned/clean, 2-page/80-page, tables) and assert schema validity, zero unverified citations, and map-reduce batch merging.',
    deploymentStrategy:
      'Expose as both a CLI tool and a FastAPI background worker (Celery/ARQ) that writes structured JSON artifacts to S3/Postgres upon upload.',
    monitoringStrategy:
      'Track citation verification pass rate (target >98%), schema validation retry rate, and cost per 100 pages processed.',
    improvements: [
      'Add OCR fallback (Mistral OCR / Docling / Unstructured) for scanned image-only PDFs.',
      'Cache parsed page text by SHA-256 file hash so re-running Q&A does not re-parse PDFs.',
    ],
    challenges: [
      'Multi-column PDFs often interleave left/right columns if extracted naively; use PyMuPDF `sort=True` or layout-aware parsers like Docling.',
      'Map-reduce can lose cross-section contradictions unless the reduce prompt explicitly asks to reconcile discrepancies.',
    ],
  },
  {
    id: 'proj-03-pdf-rag-citations',
    title: 'PDF-Based RAG Application with Citation Verification',
    difficulty: 'Intermediate',
    estimatedHours: 16,
    summary:
      'Build an end-to-end Retrieval-Augmented Generation system over technical PDFs with structure-aware chunking, metadata filtering, inline `[doc:page]` citations, and automated faithfulness verification.',
    problemStatement:
      'Basic RAG prototypes frequently retrieve fragmented paragraphs, answer out-of-domain questions by hallucinating from pretraining weights, and fabricate citations that do not match the retrieved chunks.',
    requirements: [
      'Ingest PDFs with deterministic chunk IDs (`sha256(doc_id + page + chunk_idx)`) for idempotent re-indexing.',
      'Attach rich metadata (`doc_id`, `filename`, `page`, `section_title`) to every vector.',
      'Generate answers with inline `[1]`, `[2]` citations mapped strictly to retrieved chunks, and abstain ("I do not have enough evidence") when retrieval scores fall below a threshold.',
      'Evaluate retrieval Recall@5 and answer Faithfulness on a 30-question golden dataset.',
    ],
    architectureMermaid: `flowchart LR
  PDF["PDF Corpus"] --> Ingest["PyMuPDF + Recursive Chunker"]
  Ingest --> Embed["Embedding Model (text-embedding-3-small)"]
  Embed --> VDB[("Qdrant Vector DB")]
  Q["User Query"] --> Embed
  VDB -->|Top-K Chunks + Metadata| Guard{"Score >= Threshold?"}
  Guard -->|No| Abstain["Safe Abstention Response"]
  Guard -->|Yes| Gen["LLM with Inline Citation Prompt"]
  Gen --> CiteCheck["Citation & Faithfulness Verifier"]`,
    techStack: [
      {
        name: 'Qdrant',
        role: 'Vector Database',
        justification: 'Fast Rust HNSW index with native payload filtering, local Docker mode, and production cloud parity.',
      },
      {
        name: 'FastAPI',
        role: 'RAG API Service',
        justification: 'Clean typed endpoints for `/ingest` and `/query` with automatic OpenAPI docs.',
      },
      {
        name: 'OpenAI Embeddings + GPT-4o-mini',
        role: 'Embeddings & Generation',
        justification: 'Strong cost/quality balance with predictable JSON/citation adherence.',
      },
      {
        name: 'RAGAS / DeepEval',
        role: 'Automated RAG Evaluation',
        justification: 'Quantifies Context Precision, Context Recall, and Faithfulness across chunking experiments.',
      },
    ],
    folderStructure: `pdf-rag-citations/
├── rag/
│   ├── ingest.py        # PDF parsing, chunking, idempotent Qdrant upsert
│   ├── retriever.py     # Filtered dense retrieval + score thresholding
│   ├── generator.py     # Cited answer synthesis + abstention
│   └── api.py           # FastAPI endpoints
├── eval/
│   ├── golden_qa.jsonl  # 30 curated Q&A pairs with ground-truth pages
│   └── run_eval.py      # Recall@K + Faithfulness scorer
└── docker-compose.yml   # Qdrant + API`,
    implementationSteps: [
      {
        title: '1. Idempotent PDF Chunking & Qdrant Indexing',
        description:
          'Generate deterministic UUIDv5 point IDs so re-uploading the same PDF updates existing points instead of creating duplicate chunks.',
        language: 'python',
        code: `import uuid
from qdrant_client import QdrantClient
from qdrant_client.models import Distance, PointStruct, VectorParams

COLLECTION = "pdf_chunks"


def ensure_collection(client: QdrantClient, dim: int = 1536) -> None:
    existing = {c.name for c in client.get_collections().collections}
    if COLLECTION not in existing:
        client.create_collection(
            collection_name=COLLECTION,
            vectors_config=VectorParams(size=dim, distance=Distance.COSINE),
        )


def make_chunk_id(doc_id: str, page: int, chunk_idx: int) -> str:
    return str(uuid.uuid5(uuid.NAMESPACE_URL, f"{doc_id}:p{page}:c{chunk_idx}"))


def upsert_chunks(client: QdrantClient, chunks: list[dict], vectors: list[list[float]]) -> None:
    points = [
        PointStruct(
            id=make_chunk_id(c["doc_id"], c["page"], c["chunk_idx"]),
            vector=vec,
            payload=c,
        )
        for c, vec in zip(chunks, vectors)
    ]
    client.upsert(collection_name=COLLECTION, points=points, wait=True)`,
      },
      {
        title: '2. Filtered Retrieval with Score Thresholding',
        description:
          'Apply optional document-level metadata filters and reject low-similarity matches to trigger safe abstention.',
        language: 'python',
        code: `from qdrant_client.models import FieldCondition, Filter, MatchValue


def retrieve_chunks(
    client: QdrantClient,
    query_vector: list[float],
    top_k: int = 5,
    min_score: float = 0.35,
    doc_id: str | None = None,
) -> list[dict]:
    query_filter = None
    if doc_id:
        query_filter = Filter(
            must=[FieldCondition(key="doc_id", match=MatchValue(value=doc_id))]
        )

    hits = client.query_points(
        collection_name=COLLECTION,
        query=query_vector,
        query_filter=query_filter,
        limit=top_k,
        score_threshold=min_score,
    ).points

    return [
        {
            "rank": idx,
            "score": hit.score,
            "text": hit.payload["text"],
            "doc_id": hit.payload["doc_id"],
            "page": hit.payload["page"],
        }
        for idx, hit in enumerate(hits, start=1)
    ]`,
      },
      {
        title: '3. Grounded Citation Prompting & Post-Check',
        description:
          'Format numbered source blocks `[1]`, `[2]` and verify that every citation number emitted by the model exists in the retrieved set.',
        language: 'python',
        code: `import re
from openai import OpenAI

openai_client = OpenAI()


def answer_with_citations(query: str, chunks: list[dict]) -> dict:
    if not chunks:
        return {
            "answer": "I could not find relevant evidence in the indexed documents.",
            "citations": [],
            "abstained": True,
        }

    context = "\\n\\n".join(
        f"[{c['rank']}] (doc={c['doc_id']}, page={c['page']})\\n{c['text']}"
        for c in chunks
    )
    resp = openai_client.chat.completions.create(
        model="gpt-4o-mini",
        temperature=0.0,
        messages=[
            {
                "role": "system",
                "content": (
                    "Answer ONLY using the numbered sources below. Cite every factual claim "
                    "inline as [1], [2]. If sources are insufficient, say so explicitly."
                ),
            },
            {"role": "user", "content": f"Sources:\\n{context}\\n\\nQuestion: {query}"},
        ],
    )
    answer = resp.choices[0].message.content or ""
    cited_nums = {int(n) for n in re.findall(r"\\[(\\d+)\\]", answer)}
    valid_ranks = {c["rank"] for c in chunks}
    invalid = cited_nums - valid_ranks
    return {
        "answer": answer,
        "citations": [c for c in chunks if c["rank"] in cited_nums],
        "invalid_citations": sorted(invalid),
        "abstained": False,
    }`,
      },
      {
        title: '4. Local Stack with Docker Compose',
        description:
          'Spin up Qdrant with persistent storage alongside the FastAPI RAG server.',
        language: 'yaml',
        code: `services:
  qdrant:
    image: qdrant/qdrant:v1.12.1
    ports:
      - "6333:6333"
    volumes:
      - qdrant_data:/qdrant/storage
  rag-api:
    build: .
    ports:
      - "8000:8000"
    environment:
      - QDRANT_URL=http://qdrant:6333
      - OPENAI_API_KEY=\${OPENAI_API_KEY}
    depends_on:
      - qdrant
volumes:
  qdrant_data:`,
      },
    ],
    testingStrategy:
      'Run automated offline evaluation on `eval/golden_qa.jsonl`: measure Recall@5 (does the ground-truth `(doc_id, page)` appear in top-5?), invalid-citation rate (must be 0%), and abstention accuracy on 10 unanswerable adversarial questions.',
    deploymentStrategy:
      'Deploy Qdrant on managed Qdrant Cloud (or StatefulSet on Kubernetes with SSD PVCs) and run stateless FastAPI pods behind an ALB.',
    monitoringStrategy:
      'Log retrieval top-1 score distribution, abstention rate, invalid citation count, and end-to-end latency breakdown (embed vs vector search vs LLM generation).',
    improvements: [
      'Upgrade to Hybrid Search (BM25 + Dense) for exact SKU/error-code/acronym queries.',
      'Add Parent-Child retrieval: embed small 250-token child chunks for precision, but feed their 1,000-token parent section to the LLM.',
    ],
    challenges: [
      'Cosine similarity thresholds vary significantly across embedding models—always calibrate `min_score` empirically on your validation set.',
      'PDF tables and headers/footers pollute chunk embeddings unless stripped during preprocessing.',
    ],
  },
  {
    id: 'proj-04-hybrid-semantic-search',
    title: 'Semantic Search Engine with Hybrid BM25 + Qdrant',
    difficulty: 'Intermediate',
    estimatedHours: 18,
    summary:
      'Build a high-recall search engine combining dense vector embeddings with sparse BM25/SPLADE lexical search fused via Reciprocal Rank Fusion (RRF), faceted metadata filtering, and latency benchmarking.',
    problemStatement:
      'Pure dense embeddings fail on exact identifiers (part numbers like `ERR-4092`, rare acronyms, function names), while pure BM25 misses conceptual synonyms ("latency spike" vs "slow p99 response"). Production search engines require both.',
    requirements: [
      'Index 50,000+ documents with both dense embeddings and sparse lexical vectors in Qdrant.',
      'Combine dense and sparse candidates using Reciprocal Rank Fusion (RRF) with tunable weights.',
      'Support sub-50ms p95 search latency with payload facet filters (`category`, `updated_after`, `lang`).',
      'Benchmark Dense-only vs BM25-only vs Hybrid RRF using MRR@10 and NDCG@10.',
    ],
    architectureMermaid: `flowchart LR
  Query["Search Query"] --> DenseEnc["Dense Encoder (BGE / OpenAI)"]
  Query --> SparseEnc["Sparse Encoder (BM25 / FastEmbed)"]
  DenseEnc --> Qdrant["Qdrant Multi-Vector Collection"]
  SparseEnc --> Qdrant
  Qdrant -->|Prefetch Top-50 Dense + Top-50 Sparse| RRF["Reciprocal Rank Fusion (RRF)"]
  RRF --> Results["Ranked Top-10 + Facet Counts"]`,
    techStack: [
      {
        name: 'Qdrant (Named Dense + Sparse Vectors)',
        role: 'Unified Hybrid Index',
        justification: 'Stores both dense HNSW and inverted sparse indexes in a single collection with native server-side RRF prefetch.',
      },
      {
        name: 'FastEmbed (Qdrant)',
        role: 'Local ONNX Dense + BM25/SPLADE Encoders',
        justification: 'Zero-API-cost, CPU-friendly ONNX inference for both `BAAI/bge-small-en-v1.5` and `Qdrant/bm25`.',
      },
      {
        name: 'FastAPI',
        role: 'Search REST API',
        justification: 'Low-overhead async API exposing `/search`, `/facets`, and `/metrics`.',
      },
      {
        name: 'Locust / pytest-benchmark',
        role: 'Load & Relevance Benchmarking',
        justification: 'Verifies p95 latency under concurrent load and tracks NDCG@10 regressions.',
      },
    ],
    folderStructure: `hybrid-search-engine/
├── search/
│   ├── indexer.py       # Dual dense+sparse batch ingestion
│   ├── engine.py        # Qdrant Prefetch + RRF query engine
│   └── api.py           # FastAPI search & facet endpoints
├── benchmarks/
│   ├── eval_ndcg.py     # Dense vs BM25 vs Hybrid MRR/NDCG@10
│   └── load_test.py     # Locust p95 latency script
└── docker-compose.yml`,
    implementationSteps: [
      {
        title: '1. Configure Qdrant Collection with Both Dense & Sparse Vectors',
        description:
          'Define named vector spaces (`dense` + `bm25`) and create payload indexes on filterable fields for fast filtered HNSW search.',
        language: 'python',
        code: `from qdrant_client import QdrantClient
from qdrant_client.models import (
    Distance,
    Modifier,
    PayloadSchemaType,
    SparseIndexParams,
    SparseVectorParams,
    VectorParams,
)

COLLECTION = "docs_hybrid"


def create_hybrid_collection(client: QdrantClient, dense_dim: int = 384) -> None:
    client.recreate_collection(
        collection_name=COLLECTION,
        vectors_config={
            "dense": VectorParams(size=dense_dim, distance=Distance.COSINE),
        },
        sparse_vectors_config={
            "bm25": SparseVectorParams(
                index=SparseIndexParams(on_disk=False),
                modifier=Modifier.IDF,
            )
        },
    )
    client.create_payload_index(COLLECTION, "category", PayloadSchemaType.KEYWORD)`,
      },
      {
        title: '2. Batch-Encode Dense & Sparse Vectors with FastEmbed',
        description:
          'Stream documents in batches of 128 to keep memory flat while generating both dense and BM25 sparse representations.',
        language: 'python',
        code: `from fastembed import SparseTextEmbedding, TextEmbedding
from qdrant_client.models import PointStruct, SparseVector

dense_model = TextEmbedding("BAAI/bge-small-en-v1.5")
sparse_model = SparseTextEmbedding("Qdrant/bm25")


def index_documents(client: QdrantClient, docs: list[dict]) -> None:
    texts = [d["text"] for d in docs]
    dense_vecs = list(dense_model.embed(texts))
    sparse_vecs = list(sparse_model.embed(texts))

    points = [
        PointStruct(
            id=d["id"],
            vector={
                "dense": d_vec.tolist(),
                "bm25": SparseVector(
                    indices=s_vec.indices.tolist(),
                    values=s_vec.values.tolist(),
                ),
            },
            payload={"title": d["title"], "category": d["category"], "text": d["text"]},
        )
        for d, d_vec, s_vec in zip(docs, dense_vecs, sparse_vecs)
    ]
    client.upsert(collection_name=COLLECTION, points=points, wait=True)`,
      },
      {
        title: '3. Execute Server-Side Hybrid Prefetch + RRF Query',
        description:
          'Use Qdrant Query API `prefetch` to retrieve top-50 dense and top-50 BM25 candidates and fuse them server-side via RRF.',
        language: 'python',
        code: `from qdrant_client.models import FieldCondition, Filter, Fusion, FusionQuery, MatchValue, Prefetch


def hybrid_search(
    client: QdrantClient,
    query: str,
    top_k: int = 10,
    category: str | None = None,
) -> list[dict]:
    dense_q = next(dense_model.query_embed(query)).tolist()
    sparse_raw = next(sparse_model.query_embed(query))
    sparse_q = SparseVector(
        indices=sparse_raw.indices.tolist(),
        values=sparse_raw.values.tolist(),
    )

    q_filter = (
        Filter(must=[FieldCondition(key="category", match=MatchValue(value=category))])
        if category
        else None
    )

    res = client.query_points(
        collection_name=COLLECTION,
        prefetch=[
            Prefetch(query=dense_q, using="dense", filter=q_filter, limit=50),
            Prefetch(query=sparse_q, using="bm25", filter=q_filter, limit=50),
        ],
        query=FusionQuery(fusion=Fusion.RRF),
        limit=top_k,
    )
    return [{"id": p.id, "score": p.score, **p.payload} for p in res.points]`,
      },
      {
        title: '4. Compute NDCG@10 & MRR@10 Comparison Benchmark',
        description:
          'Quantify retrieval gains of Hybrid RRF over Dense-only and BM25-only on your query relevance judgments.',
        language: 'python',
        code: `import math


def ndcg_at_k(retrieved_ids: list[str], relevant_ids: set[str], k: int = 10) -> float:
    dcg = sum(
        1.0 / math.log2(rank + 1)
        for rank, doc_id in enumerate(retrieved_ids[:k], start=1)
        if doc_id in relevant_ids
    )
    ideal_hits = min(len(relevant_ids), k)
    idcg = sum(1.0 / math.log2(rank + 1) for rank in range(1, ideal_hits + 1))
    return dcg / idcg if idcg > 0 else 0.0`,
      },
    ],
    testingStrategy:
      'Run `eval_ndcg.py` on a 100-query mix (50 conceptual queries + 50 exact code/acronym queries) and verify Hybrid RRF beats both single-modality baselines on overall NDCG@10. Load-test at 50 RPS with Locust.',
    deploymentStrategy:
      'Enable Qdrant scalar quantization (`int8`) for 4x RAM reduction with <1% recall drop, and deploy behind FastAPI with warmed ONNX encoder singletons at startup.',
    monitoringStrategy:
      'Export Prometheus metrics for query latency p50/p95/p99, zero-result query rate, and filter selectivity.',
    improvements: [
      'Add a lightweight cross-encoder reranker (e.g., `bge-reranker-v2-m3`) over the top 20 RRF hits.',
      'Implement query expansion / typo tolerance for short 1–2 word queries.',
    ],
    challenges: [
      'Highly selective metadata filters can break HNSW graph connectivity unless payload indexes are created (Qdrant automatically switches to filterable HNSW once indexed).',
      'BM25 IDF statistics drift as the corpus grows unless updated incrementally.',
    ],
  },
  {
    id: 'proj-05-fastapi-llm-redis-sse',
    title: 'FastAPI Production LLM Service with Redis Caching & SSE Streaming',
    difficulty: 'Intermediate',
    estimatedHours: 20,
    summary:
      'Engineer a hardened, production-ready LLM microservice featuring Redis response caching, distributed token-bucket rate limiting (Lua), SSE streaming, circuit-breaker provider fallback, and Prometheus observability.',
    problemStatement:
      'Calling LLM APIs directly from frontend or product microservices causes duplicate spend on repeated prompts, cascading outages during provider rate limits, and zero visibility into per-endpoint latency and token costs.',
    requirements: [
      'Serve both blocking (`/v1/complete`) and streaming (`/v1/stream`) endpoints with Pydantic validation.',
      'Cache deterministic completions (`temperature == 0`) in Redis with TTL and SHA-256 canonical keys.',
      'Enforce per-API-key RPM/TPM rate limits atomically across multiple replicas using Redis.',
      'Automatically fail over from primary model (e.g., `gpt-4o-mini`) to secondary provider (`claude-3-5-haiku`) on 5xx/timeout.',
    ],
    architectureMermaid: `flowchart LR
  Client["App Clients"] --> GW["FastAPI LLM Gateway"]
  GW --> RL["Redis Atomic Rate Limiter"]
  RL --> Cache{"Redis Prompt Cache"}
  Cache -->|HIT| Client
  Cache -->|MISS| CB["Circuit Breaker + Router"]
  CB -->|Primary| P1["OpenAI API"]
  CB -->|Fallback on 5xx| P2["Anthropic API"]
  GW --> Prom["Prometheus + Grafana"]`,
    techStack: [
      {
        name: 'FastAPI + Uvicorn/Gunicorn',
        role: 'API Gateway Layer',
        justification: 'High concurrency for I/O-bound LLM calls with strict Pydantic v2 request/response schemas.',
      },
      {
        name: 'Redis (redis.asyncio)',
        role: 'Prompt Cache & Distributed Rate Limiter',
        justification: 'Sub-millisecond lookups and atomic Lua execution shared across all API replicas.',
      },
      {
        name: 'Tenacity + PyBreaker',
        role: 'Retries & Circuit Breaking',
        justification: 'Prevents hammering a degraded LLM provider while cleanly routing traffic to fallback models.',
      },
      {
        name: 'prometheus-fastapi-instrumentator',
        role: 'Metrics Export',
        justification: 'Tracks HTTP latency, cache hit ratio, fallback counts, and token spend per tenant.',
      },
    ],
    folderStructure: `llm-gateway-service/
├── gateway/
│   ├── main.py          # Lifespan, routes, Prometheus metrics
│   ├── cache.py         # Canonical SHA-256 Redis cache
│   ├── ratelimit.py     # Atomic Redis Lua token bucket
│   ├── router.py        # Primary/fallback provider router
│   └── schemas.py       # Request/response Pydantic models
├── tests/
│   └── test_gateway.py
├── Dockerfile
└── docker-compose.yml`,
    implementationSteps: [
      {
        title: '1. Canonical Prompt Cache Keying in Redis',
        description:
          'Hash `(model, temperature, messages)` deterministically and bypass cache whenever `temperature > 0` or `no_cache=True`.',
        language: 'python',
        code: `import hashlib
import json
from redis.asyncio import Redis


def make_cache_key(model: str, messages: list[dict], temperature: float) -> str:
    payload = json.dumps(
        {"model": model, "messages": messages, "temperature": temperature},
        sort_keys=True,
        separators=(",", ":"),
    )
    digest = hashlib.sha256(payload.encode("utf-8")).hexdigest()
    return f"llm:cache:v1:{digest}"


async def get_cached(redis: Redis, key: str) -> dict | None:
    raw = await redis.get(key)
    return json.loads(raw) if raw else None


async def set_cached(redis: Redis, key: str, value: dict, ttl_s: int = 3600) -> None:
    await redis.set(key, json.dumps(value), ex=ttl_s)`,
      },
      {
        title: '2. Atomic Distributed Rate Limiting with Redis Lua',
        description:
          'Execute lazy token-bucket refill + deduction in a single atomic Lua script so concurrent FastAPI pods never race.',
        language: 'python',
        code: `import time
from redis.asyncio import Redis

TOKEN_BUCKET_LUA = """
local key = KEYS[1]
local capacity = tonumber(ARGV[1])
local rate = tonumber(ARGV[2])
local now = tonumber(ARGV[3])
local cost = tonumber(ARGV[4])

local data = redis.call("HMGET", key, "tokens", "ts")
local tokens = tonumber(data[1]) or capacity
local ts = tonumber(data[2]) or now

local elapsed = math.max(0, now - ts)
tokens = math.min(capacity, tokens + elapsed * rate)

if tokens < cost then
    return 0
end

tokens = tokens - cost
redis.call("HMSET", key, "tokens", tokens, "ts", now)
redis.call("EXPIRE", key, math.ceil(capacity / rate) * 2)
return 1
"""


async def check_rate_limit(
    redis: Redis, tenant_id: str, cost: int = 1, capacity: int = 60, rate: float = 1.0
) -> bool:
    allowed = await redis.eval(
        TOKEN_BUCKET_LUA, 1, f"rl:{tenant_id}", capacity, rate, time.time(), cost
    )
    return bool(allowed)`,
      },
      {
        title: '3. Primary-to-Fallback Provider Router with Timeouts',
        description:
          'Route requests to the primary provider with strict timeout; on transient failure, transparently fail over to the secondary model and tag the response metadata.',
        language: 'python',
        code: `import asyncio
from dataclasses import dataclass


@dataclass
class CompletionResult:
    content: str
    model_used: str
    fallback_triggered: bool
    input_tokens: int
    output_tokens: int


async def complete_with_fallback(
    messages: list[dict],
    primary_fn,
    fallback_fn,
    timeout_s: float = 15.0,
) -> CompletionResult:
    try:
        resp = await asyncio.wait_for(primary_fn(messages), timeout=timeout_s)
        return CompletionResult(
            content=resp["content"],
            model_used=resp["model"],
            fallback_triggered=False,
            input_tokens=resp["input_tokens"],
            output_tokens=resp["output_tokens"],
        )
    except Exception:
        resp = await asyncio.wait_for(fallback_fn(messages), timeout=timeout_s)
        return CompletionResult(
            content=resp["content"],
            model_used=resp["model"],
            fallback_triggered=True,
            input_tokens=resp["input_tokens"],
            output_tokens=resp["output_tokens"],
        )`,
      },
      {
        title: '4. FastAPI Lifespan & Prometheus Metrics',
        description:
          'Manage Redis connection pooling cleanly via FastAPI `lifespan` and expose custom cache-hit and token-cost counters.',
        language: 'python',
        code: `from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException, Header
from prometheus_client import Counter
from redis.asyncio import Redis

CACHE_HITS = Counter("llm_cache_hits_total", "Total Redis prompt cache hits")
CACHE_MISSES = Counter("llm_cache_misses_total", "Total Redis prompt cache misses")


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.redis = Redis.from_url("redis://redis:6379/0", decode_responses=True)
    yield
    await app.state.redis.aclose()


app = FastAPI(lifespan=lifespan)


@app.get("/health")
async def health():
    pong = await app.state.redis.ping()
    if not pong:
        raise HTTPException(status_code=503, detail="Redis unhealthy")
    return {"status": "ok"}`,
      },
    ],
    testingStrategy:
      'Use `fakeredis` / testcontainers Redis to test atomic rate limiting under 50 concurrent coroutines, verify cache hit/miss semantics, and simulate primary provider 503 failures to confirm automatic fallback.',
    deploymentStrategy:
      'Deploy stateless FastAPI pods behind Kubernetes Ingress/ALB with HPA scaling on CPU + in-flight request count, backed by managed Redis (ElastiCache / Upstash) with persistence disabled for pure cache keys.',
    monitoringStrategy:
      'Build a Grafana dashboard tracking Cache Hit Ratio (target >25%), Fallback Activation Rate, Rate-Limit Rejections (429), p95 TTFT, and hourly USD token burn by `tenant_id`.',
    improvements: [
      'Add a second-tier semantic cache (cosine similarity >= 0.96 in Redis Vector / Qdrant) for near-identical paraphrases.',
      'Implement request coalescing (singleflight) so 20 identical concurrent cache-miss requests trigger only 1 upstream LLM call.',
    ],
    challenges: [
      'Streaming responses are harder to cache than blocking responses—buffer chunks in memory during stream emission and write to Redis only after `[DONE]` succeeds.',
      'Fallback models may have subtly different JSON formatting behavior; always validate structured outputs identically across providers.',
    ],
  },
  {
    id: 'proj-06-hybrid-rerank-enterprise-rag',
    title: 'Hybrid Search + Cross-Encoder Reranking Enterprise RAG',
    difficulty: 'Advanced',
    estimatedHours: 28,
    summary:
      'Architect a two-stage Enterprise RAG pipeline combining Contextual Retrieval, Query Rewriting, Hybrid Dense + BM25 search, Cross-Encoder Reranking (`bge-reranker-v2-m3` / Cohere Rerank), and Parent-Child context expansion.',
    problemStatement:
      'In large enterprise knowledge bases (100k+ Confluence pages, PDFs, Slack threads), single-stage bi-encoder retrieval suffers from vocabulary mismatch and loses fine-grained token-level relevance, causing the LLM to receive noisy chunks and hallucinate.',
    requirements: [
      'Implement Parent-Child indexing: embed 250-token child chunks with document-level contextual headers, retrieve parent 1,000-token windows at generation time.',
      'Rewrite multi-turn follow-up queries into standalone search queries before retrieval.',
      'Retrieve Top-40 via Hybrid Dense+BM25 (RRF), then rerank to Top-5 with a Cross-Encoder model.',
      'Prove measurable gains in Context Precision, Context Recall, and Faithfulness on a 50-question benchmark.',
    ],
    architectureMermaid: `flowchart LR
  UserQ["Follow-up Query + History"] --> Rewrite["Query Rewriter LLM"]
  Rewrite --> Hybrid["Hybrid Retrieval (Top-40 Dense + BM25 RRF)"]
  Hybrid --> Rerank["Cross-Encoder Reranker (Top-40 -> Top-5)"]
  Rerank --> ParentFetch["Parent Context Store (Postgres / Redis)"]
  ParentFetch --> Synth["Grounded Answer Generator"]
  Synth --> Eval["RAGAS Faithfulness & Citation Audit"]`,
    techStack: [
      {
        name: 'Qdrant + PostgreSQL',
        role: 'Child Vector Index + Parent Document Store',
        justification: 'Keeps vector payloads lean while storing full parent sections and revision metadata in Postgres.',
      },
      {
        name: 'BAAI/bge-reranker-v2-m3 (or Cohere Rerank v3)',
        role: 'Stage-2 Cross-Encoder Reranker',
        justification: 'Jointly attends over `(query, chunk)` pairs for +15–25% NDCG@5 precision gains over bi-encoders.',
      },
      {
        name: 'OpenAI / Anthropic LLMs',
        role: 'Query Rewriting & Grounded Synthesis',
        justification: 'Fast small model (`gpt-4o-mini`) for query rewriting; frontier model (`gpt-4o` / `claude-3-5-sonnet`) for final synthesis.',
      },
      {
        name: 'Langfuse + RAGAS',
        role: 'Tracing & Offline/Online Evaluation',
        justification: 'Captures per-stage latency and scores retrieval vs generation failures independently.',
      },
    ],
    folderStructure: `enterprise-rag-rerank/
├── pipeline/
│   ├── contextual_ingest.py  # Parent-child chunking + contextual headers
│   ├── query_rewrite.py      # Conversational standalone rewriter
│   ├── hybrid_retrieve.py    # Qdrant Dense + BM25 prefetch
│   ├── reranker.py           # Cross-encoder scoring & dedup
│   └── synthesize.py         # Parent expansion + cited synthesis
├── eval/
│   ├── dataset.jsonl
│   └── compare_stages.py     # Ablation: Dense vs Hybrid vs Hybrid+Rerank
└── docker-compose.yml`,
    implementationSteps: [
      {
        title: '1. Contextual Parent-Child Chunking',
        description:
          'Prepend document title and section breadcrumb to every child chunk before embedding so pronouns and references remain self-contained.',
        language: 'python',
        code: `from dataclasses import dataclass
import uuid


@dataclass
class ChildChunk:
    chunk_id: str
    parent_id: str
    contextual_text: str
    doc_title: str
    section: str


def build_parent_child_chunks(
    doc_title: str,
    section: str,
    parent_text: str,
    child_chars: int = 800,
    overlap: int = 120,
) -> tuple[str, list[ChildChunk]]:
    parent_id = str(uuid.uuid5(uuid.NAMESPACE_URL, f"{doc_title}:{section}:{parent_text[:64]}"))
    children: list[ChildChunk] = []
    start = 0
    idx = 0
    while start < len(parent_text):
        end = min(len(parent_text), start + child_chars)
        slice_text = parent_text[start:end].strip()
        if slice_text:
            header = f"Document: {doc_title} | Section: {section}\\n"
            children.append(
                ChildChunk(
                    chunk_id=f"{parent_id}:c{idx}",
                    parent_id=parent_id,
                    contextual_text=header + slice_text,
                    doc_title=doc_title,
                    section=section,
                )
            )
            idx += 1
        if end == len(parent_text):
            break
        start = end - overlap
    return parent_id, children`,
      },
      {
        title: '2. Stage-2 Cross-Encoder Reranking & Parent Deduplication',
        description:
          'Score all Top-40 hybrid candidates with a cross-encoder, then deduplicate by `parent_id` keeping the highest-scoring parent windows.',
        language: 'python',
        code: `from sentence_transformers import CrossEncoder

reranker = CrossEncoder("BAAI/bge-reranker-v2-m3", max_length=512)


def rerank_and_select_parents(
    query: str,
    candidates: list[dict],
    top_k_parents: int = 5,
    min_rerank_score: float = 0.2,
) -> list[dict]:
    if not candidates:
        return []
    pairs = [(query, c["contextual_text"]) for c in candidates]
    scores = reranker.predict(pairs)

    best_by_parent: dict[str, dict] = {}
    for cand, score in zip(candidates, scores):
        s = float(score)
        if s < min_rerank_score:
            continue
        pid = cand["parent_id"]
        if pid not in best_by_parent or s > best_by_parent[pid]["rerank_score"]:
            best_by_parent[pid] = {**cand, "rerank_score": s}

    ranked = sorted(best_by_parent.values(), key=lambda x: -x["rerank_score"])
    return ranked[:top_k_parents]`,
      },
      {
        title: '3. Conversational Query Rewriter',
        description:
          'Resolve coreferences ("What about its rate limits?") using the last 3 conversation turns before running hybrid search.',
        language: 'python',
        code: `from openai import AsyncOpenAI

client = AsyncOpenAI()


async def rewrite_query(query: str, recent_history: list[dict[str, str]]) -> str:
    if not recent_history:
        return query
    hist_str = "\\n".join(f"{m['role']}: {m['content']}" for m in recent_history[-6:])
    resp = await client.chat.completions.create(
        model="gpt-4o-mini",
        temperature=0.0,
        messages=[
            {
                "role": "system",
                "content": (
                    "Rewrite the user's latest question into a standalone search query "
                    "using the chat history. Output ONLY the rewritten query."
                ),
            },
            {"role": "user", "content": f"History:\\n{hist_str}\\n\\nLatest question: {query}"},
        ],
    )
    return (resp.choices[0].message.content or query).strip()`,
      },
      {
        title: '4. Ablation Evaluation Harness',
        description:
          'Compare Dense-only, Hybrid RRF, and Hybrid + Cross-Encoder Rerank on identical queries to justify latency vs quality trade-offs.',
        language: 'python',
        code: `def evaluate_recall_at_k(
    retriever_fn,
    eval_rows: list[dict],
    k: int = 5,
) -> float:
    hits = 0
    for row in eval_rows:
        results = retriever_fn(row["query"], top_k=k)
        retrieved_docs = {r["doc_title"] for r in results}
        if any(gt in retrieved_docs for gt in row["expected_docs"]):
            hits += 1
    return hits / max(1, len(eval_rows))`,
      },
    ],
    testingStrategy:
      'Run automated stage-by-stage ablation tests (Dense vs Hybrid vs Hybrid+Rerank) and fail CI if Recall@5 drops below 0.88 or p95 rerank latency exceeds 250ms.',
    deploymentStrategy:
      'Host the Cross-Encoder reranker on a dedicated GPU/ONNX inference microservice (Text Embeddings Inference / Triton) so FastAPI web workers remain CPU-light and horizontally scalable.',
    monitoringStrategy:
      'Trace every query span in Langfuse (`rewrite_ms`, `hybrid_ms`, `rerank_ms`, `llm_ms`) and run sampled online Faithfulness grading on 5% of production traffic.',
    improvements: [
      'Add HyDE (Hypothetical Document Embeddings) selectively for short ambiguous queries.',
      'Implement Lost-in-the-Middle reordering (placing the #1 and #2 highest-ranked chunks at the very beginning and very end of the prompt).',
    ],
    challenges: [
      'Cross-encoders are O(K) forward passes per query—keep Stage-1 prefetch bounded (e.g., Top-30 to Top-50) and batch pairs on GPU/ONNX to stay under 150ms.',
      'Query rewriters can occasionally over-rewrite an already clear query; skip rewriting when history is empty or intent classifier says standalone.',
    ],
  },
  {
    id: 'proj-07-langgraph-multi-agent-research',
    title: 'Multi-Agent Autonomous Research System with LangGraph & Checkpointing',
    difficulty: 'Advanced',
    estimatedHours: 30,
    summary:
      'Build a stateful multi-agent research workflow using LangGraph with a Planner, parallel Web/RAG Researchers, a Critic/Fact-Checker with bounded revision loops, Postgres checkpointing, and Human-in-the-Loop approval before report publication.',
    problemStatement:
      'Single-prompt LLMs struggle with open-ended multi-source research that requires decomposing a topic into sub-questions, gathering conflicting evidence, verifying claims, and resuming cleanly after human review or transient crashes.',
    requirements: [
      'Model shared research state with typed `TypedDict` + reducers (`Annotated[list, operator.add]`) for safe parallel fan-out.',
      'Implement conditional edges: Critic routes back to Researcher when coverage gaps exist, capped at `max_revisions = 2`.',
      'Persist graph checkpoints in PostgreSQL (`PostgresSaver`) for crash recovery and time-travel debugging.',
      'Support Human-in-the-Loop (`interrupt`) before finalizing or emailing the executive report.',
    ],
    architectureMermaid: `flowchart TD
  Start["Research Brief"] --> Planner["Planner Node (Decompose Sub-Questions)"]
  Planner --> FanOut["Parallel Researcher Nodes (Send API)"]
  FanOut --> Writer["Report Synthesizer Node"]
  Writer --> Critic{"Critic Node: Grounded & Complete?"}
  Critic -->|"Gaps & rev < 2"| FanOut
  Critic -->|"Approved or max_rev"| HITL["Human-in-the-Loop Interrupt"]
  HITL --> Publish["Final Markdown Report + Citations"]`,
    techStack: [
      {
        name: 'LangGraph',
        role: 'Stateful Agent Orchestrator',
        justification: 'Explicit graph state, deterministic conditional routing, parallel `Send()` fan-out, and native checkpointing.',
      },
      {
        name: 'PostgreSQL (langgraph-checkpoint-postgres)',
        role: 'Durable Checkpointer',
        justification: 'Survives pod restarts and enables pausing hours for human approval before resuming.',
      },
      {
        name: 'Tavily / Internal RAG Tool',
        role: 'Grounded Evidence Retrieval',
        justification: 'Returns clean text snippets + URLs optimized for LLM agent consumption.',
      },
      {
        name: 'Pydantic v2 + LangSmith/Langfuse',
        role: 'Structured Plans & Trajectory Tracing',
        justification: 'Validates Planner/Critic JSON outputs and visualizes full multi-agent token/latency trees.',
      },
    ],
    folderStructure: `multi-agent-researcher/
├── agents/
│   ├── state.py         # TypedDict state + reducers
│   ├── nodes.py         # Planner, Researcher, Writer, Critic
│   ├── graph.py         # StateGraph assembly + PostgresSaver
│   └── tools.py         # Search & citation fetcher
├── api/
│   └── server.py        # FastAPI start/resume thread endpoints
└── tests/
    └── test_graph.py    # Deterministic graph routing tests`,
    implementationSteps: [
      {
        title: '1. Define Typed Graph State with Parallel-Safe Reducers',
        description:
          'Use `Annotated[list[Evidence], operator.add]` so concurrent Researcher nodes append findings without overwriting each other.',
        language: 'python',
        code: `from typing import Annotated, TypedDict
import operator


class Evidence(TypedDict):
    sub_question: str
    source_url: str
    snippet: str


class ResearchState(TypedDict):
    topic: str
    sub_questions: list[str]
    evidence: Annotated[list[Evidence], operator.add]
    draft_report: str
    critique_notes: str
    approved: bool
    revision_count: int`,
      },
      {
        title: '2. Implement Bounded Critic & Conditional Routing',
        description:
          'Enforce a hard `revision_count < 2` cap inside the routing function so the graph can never loop infinitely.',
        language: 'python',
        code: `from langgraph.graph import END


def route_after_critic(state: ResearchState) -> str:
    if state["approved"] or state["revision_count"] >= 2:
        return "human_review"
    return "research_dispatch"


def critic_node(state: ResearchState) -> dict:
    # In production, call structured-output LLM to check claim coverage vs evidence
    has_citations = "http" in state["draft_report"]
    has_min_sources = len(state["evidence"]) >= 3
    approved = has_citations and has_min_sources
    return {
        "approved": approved,
        "revision_count": state["revision_count"] + 1,
        "critique_notes": "" if approved else "Need at least 3 cited sources with URLs.",
    }`,
      },
      {
        title: '3. Assemble StateGraph with Parallel Send Fan-Out & HITL Interrupt',
        description:
          'Fan out sub-questions concurrently with `Send`, pause at `human_review` using `interrupt()`, and compile with a durable checkpointer.',
        language: 'python',
        code: `from langgraph.graph import StateGraph, START, END
from langgraph.types import Send, interrupt
from langgraph.checkpoint.memory import MemorySaver


def dispatch_researchers(state: ResearchState) -> list[Send]:
    return [
        Send("researcher", {"sub_question": q})
        for q in state["sub_questions"]
    ]


def human_review_node(state: ResearchState) -> dict:
    decision = interrupt({
        "message": "Review draft report before publishing",
        "draft_preview": state["draft_report"][:800],
    })
    return {"approved": bool(decision.get("publish", True))}


def build_research_graph(checkpointer=None):
    builder = StateGraph(ResearchState)
    builder.add_node("planner", planner_node)
    builder.add_node("researcher", researcher_node)
    builder.add_node("writer", writer_node)
    builder.add_node("critic", critic_node)
    builder.add_node("human_review", human_review_node)

    builder.add_edge(START, "planner")
    builder.add_conditional_edges("planner", dispatch_researchers, ["researcher"])
    builder.add_edge("researcher", "writer")
    builder.add_edge("writer", "critic")
    builder.add_conditional_edges(
        "critic",
        route_after_critic,
        {"research_dispatch": "planner", "human_review": "human_review"},
    )
    builder.add_edge("human_review", END)
    return builder.compile(checkpointer=checkpointer or MemorySaver())`,
      },
      {
        title: '4. Resume Checkpointed Thread via FastAPI',
        description:
          'Expose `/research/{thread_id}/approve` to resume an interrupted graph cleanly using LangGraph `Command(resume=...)`.',
        language: 'python',
        code: `from fastapi import FastAPI
from langgraph.types import Command

app = FastAPI()
graph = build_research_graph()


@app.post("/research/{thread_id}/approve")
async def approve_report(thread_id: str, publish: bool = True):
    config = {"configurable": {"thread_id": thread_id}}
    result = await graph.ainvoke(Command(resume={"publish": publish}), config=config)
    return {"thread_id": thread_id, "approved": result["approved"], "report": result["draft_report"]}`,
      },
    ],
    testingStrategy:
      'Unit-test graph routing with mocked node outputs (zero LLM calls) to verify parallel `Send` aggregation, revision cap termination, and interrupt/resume state persistence. Run weekly end-to-end LLM-as-a-Judge evals on 15 research topics.',
    deploymentStrategy:
      'Run the FastAPI + LangGraph worker behind an async task queue or long-polling SSE endpoint with PostgreSQL checkpointer and per-thread token/dollar budget limits.',
    monitoringStrategy:
      'Track graph completion rate, average revision loops, total tokens per report, tool failure rate, and time spent waiting in HITL interrupts.',
    improvements: [
      'Add a URL deduplication reducer so revision loops never re-scrape already visited sources.',
      'Stream per-node progress events (`graph.astream_events`) to the UI so users see live research steps.',
    ],
    challenges: [
      'Unbounded multi-agent loops burn $5+ per run—always set both domain caps (`max_revisions`) and LangGraph `recursion_limit`.',
      'Prompt injection embedded in scraped web pages can hijack the Writer agent; isolate untrusted snippets inside explicit XML data delimiters (`<source_data>`) and strip tool-calling privileges from the Writer node.',
    ],
  },
  {
    id: 'proj-08-mcp-engineering-assistant',
    title: 'MCP-Powered AI Engineering Assistant (Custom MCP Server + Tool Host)',
    difficulty: 'Advanced',
    estimatedHours: 24,
    summary:
      'Build a Model Context Protocol (MCP) server exposing safe, read-only & audited developer tools (Git history, Postgres schema inspector, incident runbook RAG) and a Python MCP Host agent that discovers and invokes tools dynamically over `stdio` / Streamable HTTP.',
    problemStatement:
      'Every team re-implements bespoke OpenAI/Anthropic function wrappers for Postgres, GitHub, Jira, and internal runbooks, creating duplicated auth logic, brittle schemas, and zero interoperability with IDE assistants (Claude Desktop, Cursor, Antigravity).',
    requirements: [
      'Implement a standards-compliant MCP Server using the official Python `mcp` SDK (`FastMCP`) exposing Tools, Resources, and Prompts.',
      'Enforce strict security boundaries: parameterized read-only SQL queries, path traversal prevention, and row/byte truncation.',
      'Build an MCP Client/Host in Python that dynamically discovers `list_tools()`, converts schemas for an LLM, and executes `call_tool()`.',
      'Audit-log every tool invocation (`caller`, `tool_name`, `args_hash`, `latency_ms`, `status`).',
    ],
    architectureMermaid: `flowchart LR
  User["Engineer / IDE / CLI"] --> Host["MCP Host + LLM Orchestrator"]
  Host <-->|"MCP JSON-RPC (stdio / HTTP)"| S1["Engineering MCP Server"]
  S1 --> Tool1["Read-Only SQL Inspector"]
  S1 --> Tool2["Git Blame & Diff Tool"]
  S1 --> Res1["MCP Resource: incident://runbooks"]
  S1 --> Audit[("Structured Audit Log")]`,
    techStack: [
      {
        name: 'Official MCP Python SDK (mcp / FastMCP)',
        role: 'MCP Server & Client Protocol',
        justification: 'Standardizes tool schemas, resource URIs, and JSON-RPC transports across IDEs and custom agents.',
      },
      {
        name: 'Pydantic v2',
        role: 'Strict Tool Input Validation',
        justification: 'Automatically generates JSON Schema definitions for MCP `tools/list` and rejects malformed arguments.',
      },
      {
        name: 'asyncpg (Read-Only Role)',
        role: 'Safe Database Inspection',
        justification: 'Enforces `default_transaction_read_only = on` and statement timeouts at the database layer.',
      },
      {
        name: 'Structlog',
        role: 'Security Audit Logging',
        justification: 'Emits tamper-evident JSON logs for every MCP tool call and denied access attempt.',
      },
    ],
    folderStructure: `mcp-eng-assistant/
├── server/
│   ├── eng_mcp_server.py  # FastMCP tools, resources, prompts
│   ├── guards.py          # SQL AST check + path sandbox
│   └── audit.py           # Structured audit logger
├── host/
│   └── mcp_agent_host.py  # Dynamic MCP client + LLM tool loop
├── tests/
│   └── test_guards.py     # Injection & traversal security tests
└── pyproject.toml`,
    implementationSteps: [
      {
        title: '1. Implement Security Guards (Read-Only SQL & Path Sandbox)',
        description:
          'Never rely solely on prompt instructions for safety—enforce deterministic allowlists in code before touching the filesystem or database.',
        language: 'python',
        code: `from pathlib import Path
import re

FORBIDDEN_SQL = re.compile(
    r"\\b(INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE|GRANT|REVOKE|COPY|CREATE)\\b",
    re.IGNORECASE,
)


def validate_readonly_sql(query: str) -> str:
    cleaned = query.strip().rstrip(";")
    if ";" in cleaned:
        raise ValueError("Multiple SQL statements are not allowed.")
    if not cleaned.upper().startswith(("SELECT", "EXPLAIN", "WITH")):
        raise ValueError("Only SELECT, WITH, or EXPLAIN queries are permitted.")
    if FORBIDDEN_SQL.search(cleaned):
        raise ValueError("Write or DDL keywords are forbidden.")
    return cleaned


def resolve_sandboxed_path(base_dir: Path, rel_path: str) -> Path:
    base = base_dir.resolve()
    target = (base / rel_path).resolve()
    if not target.is_relative_to(base):
        raise PermissionError(f"Path traversal blocked: {rel_path}")
    return target`,
      },
      {
        title: '2. Build the FastMCP Server with Tools & Resources',
        description:
          'Expose typed tools and read-only runbook resources over MCP using `FastMCP`.',
        language: 'python',
        code: `from pathlib import Path
from mcp.server.fastmcp import FastMCP

mcp = FastMCP("engineering-assistant")
REPO_ROOT = Path("./workspace").resolve()


@mcp.tool()
def read_repo_file(rel_path: str, max_lines: int = 120) -> str:
    """Safely read up to max_lines from a file inside the repository root."""
    path = resolve_sandboxed_path(REPO_ROOT, rel_path)
    if not path.is_file():
        return f"File not found: {rel_path}"
    lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
    preview = "\\n".join(lines[: min(max_lines, 200)])
    if len(lines) > max_lines:
        preview += f"\\n... [truncated {len(lines) - max_lines} lines]"
    return preview


@mcp.resource("runbook://incidents/{service}")
def get_incident_runbook(service: str) -> str:
    """Return the incident response runbook for a given service name."""
    safe_name = "".join(ch for ch in service if ch.isalnum() or ch in "-_")
    path = resolve_sandboxed_path(REPO_ROOT / "runbooks", f"{safe_name}.md")
    return path.read_text(encoding="utf-8") if path.is_file() else "No runbook found."


if __name__ == "__main__":
    mcp.run(transport="stdio")`,
      },
      {
        title: '3. Build a Dynamic Python MCP Host Client',
        description:
          'Connect to any MCP server over `stdio`, dynamically fetch its tool schemas, and invoke tools on behalf of the LLM.',
        language: 'python',
        code: `from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client


async def discover_and_call(tool_name: str, arguments: dict) -> str:
    server_params = StdioServerParameters(
        command="python",
        args=["server/eng_mcp_server.py"],
    )
    async with stdio_client(server_params) as (read, write):
        async with ClientSession(read, write) as session:
            await session.initialize()
            tools_resp = await session.list_tools()
            tool_names = [t.name for t in tools_resp.tools]
            if tool_name not in tool_names:
                raise ValueError(f"Tool {tool_name} not exposed by server: {tool_names}")

            result = await session.call_tool(tool_name, arguments=arguments)
            return "\\n".join(
                block.text for block in result.content if hasattr(block, "text")
            )`,
      },
      {
        title: '4. Add Automated Security Test Suite',
        description:
          'Verify that SQL injection payloads and `../../etc/passwd` path traversals are deterministically blocked.',
        language: 'python',
        code: `import pytest
from pathlib import Path


def test_blocks_sql_injection():
    with pytest.raises(ValueError):
        validate_readonly_sql("SELECT 1; DROP TABLE users;")


def test_blocks_path_traversal(tmp_path: Path):
    with pytest.raises(PermissionError):
        resolve_sandboxed_path(tmp_path, "../../etc/passwd")`,
      },
    ],
    testingStrategy:
      'Test all security guards with adversarial payloads (SQL multi-statement, symlink/path traversal, oversized output truncation). Use MCP Inspector CLI to validate protocol compliance across `tools/list`, `tools/call`, and `resources/read`.',
    deploymentStrategy:
      'Run local developer tools over `stdio` inside IDE configs, and deploy shared team MCP servers over Streamable HTTP behind OAuth 2.1 / OIDC bearer tokens with per-user RBAC.',
    monitoringStrategy:
      'Emit structured audit logs for every tool call (`user_id`, `tool`, `duration_ms`, `blocked_reason`) and alert on repeated guard violations.',
    improvements: [
      'Add OAuth 2.1 delegated authentication so the MCP server queries databases using the caller own RBAC permissions.',
      'Support MCP Progress Notifications for long-running test-suite or log-aggregation tools.',
    ],
    challenges: [
      'Tool description bloat degrades LLM tool selection accuracy when 50+ tools are exposed—group servers by domain and keep tool descriptions crisp.',
      'Never write raw `print()` to `stdout` in a `stdio` MCP server; all debug logs MUST go to `stderr` or they corrupt the JSON-RPC stream.',
    ],
  },
  {
    id: 'proj-09-multitenant-enterprise-rag',
    title: 'Production Multi-Tenant Enterprise RAG Platform (RBAC, Incremental Indexing & Eval)',
    difficulty: 'Senior',
    estimatedHours: 45,
    summary:
      'Design and implement a multi-tenant Enterprise RAG platform with zero cross-tenant data leakage (strict tenant + ACL filtering), event-driven incremental document sync, PII redaction, hybrid reranked retrieval, and CI-gated RAG evaluation.',
    problemStatement:
      'Enterprise buyers reject RAG systems that leak confidential HR/finance docs across departments, take 12 hours to re-index from scratch on every edit, or silently degrade in accuracy after prompt or model updates.',
    requirements: [
      'Enforce hard multi-tenant isolation (`tenant_id` + document-level `allowed_groups` ACLs) at the vector index filter layer BEFORE reranking or LLM synthesis.',
      'Support incremental sync (upsert changed chunks by content hash, soft-delete/tombstone removed docs) triggered via Kafka/SQS or webhook events.',
      'Redact PII (SSN, credit cards, emails) before embedding or logging traces.',
      'Gate every PR touching prompts, chunking, or models on an automated RAGAS CI suite.',
    ],
    architectureMermaid: `flowchart TD
  Sources["SharePoint / Confluence / S3"] --> CDC["Change Event Queue (SQS / Kafka)"]
  CDC --> Worker["Incremental Indexing Worker (Hash Diff + PII Redact)"]
  Worker --> VDB[("Qdrant Multi-Tenant Collection (tenant_id + ACL payload index)")]
  Worker --> MetaDB[("PostgreSQL Document Registry & Audit")]
  User["Authenticated User (JWT + Groups)"] --> Gateway["FastAPI RAG Gateway"]
  Gateway --> AuthZ["JWT Claims -> Mandatory Filter Builder"]
  AuthZ --> VDB
  VDB --> Rerank["Cross-Encoder Reranker"]
  Rerank --> LLM["LLM Router + Citation Grounding"]
  LLM --> Obs["OpenTelemetry + Langfuse + PII Scrubbed Logs"]`,
    techStack: [
      {
        name: 'Qdrant (Tenant Payload Indexing + is_tenant=True)',
        role: 'Multi-Tenant Vector Store',
        justification: 'Co-locates each tenant vectors on disk/HNSW sub-graphs for fast isolated queries without spinning up 10,000 separate collections.',
      },
      {
        name: 'PostgreSQL + Celery/Temporal',
        role: 'Document Registry & Durable Sync',
        justification: 'Tracks `(tenant_id, doc_id, content_sha256, version)` to skip unchanged docs and delete stale chunks reliably.',
      },
      {
        name: 'Microsoft Presidio',
        role: 'PII Detection & Redaction',
        justification: 'Detects and masks sensitive entities before chunks leave the VPC or hit telemetry logs.',
      },
      {
        name: 'FastAPI + OAuth2/JWT + GitHub Actions',
        role: 'AuthZ Gateway & CI Eval Gate',
        justification: 'Derives `tenant_id` and `groups` strictly from cryptographically verified JWT claims—never from request body.',
      },
    ],
    folderStructure: `enterprise-multitenant-rag/
├── platform/
│   ├── authz.py          # Verified JWT -> mandatory Qdrant ACL filter
│   ├── sync_worker.py    # Content-hash diffing + tombstone deletion
│   ├── pii_scrubber.py   # Presidio masking wrapper
│   ├── retrieval.py      # Tenant-isolated Hybrid + Rerank
│   └── api.py            # FastAPI endpoints
├── eval_ci/
│   ├── golden_tenants.jsonl
│   └── gate.py           # Fails CI if Faithfulness < 0.88 or ACL leak > 0
└── infra/
    ├── terraform/
    └── k8s/`,
    implementationSteps: [
      {
        title: '1. Construct Mandatory Tenant + Group ACL Filters from Verified JWT',
        description:
          'Never accept `tenant_id` or `groups` from user JSON payloads; extract them exclusively from verified JWT claims and enforce them on every vector query.',
        language: 'python',
        code: `from dataclasses import dataclass
from qdrant_client.models import FieldCondition, Filter, MatchAny, MatchValue


@dataclass(frozen=True)
class Principal:
    user_id: str
    tenant_id: str
    groups: tuple[str, ...]


def build_mandatory_acl_filter(principal: Principal) -> Filter:
    if not principal.tenant_id:
        raise PermissionError("Missing tenant_id in verified principal")
    return Filter(
        must=[
            FieldCondition(
                key="tenant_id",
                match=MatchValue(value=principal.tenant_id),
            ),
            FieldCondition(
                key="allowed_groups",
                match=MatchAny(any=list(principal.groups) + ["public"]),
            ),
        ]
    )`,
      },
      {
        title: '2. Incremental Content-Hash Sync with Tombstone Cleanup',
        description:
          'Compare incoming document SHA-256 against Postgres registry; skip unchanged docs, upsert new chunks, and delete obsolete chunks atomically.',
        language: 'python',
        code: `import hashlib
from qdrant_client import QdrantClient
from qdrant_client.models import FieldCondition, Filter, MatchValue


def compute_doc_hash(content: str, allowed_groups: list[str]) -> str:
    canonical = content + "|" + ",".join(sorted(allowed_groups))
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def sync_document(
    qdrant: QdrantClient,
    collection: str,
    tenant_id: str,
    doc_id: str,
    old_hash: str | None,
    new_content: str,
    allowed_groups: list[str],
    embed_and_upsert_fn,
) -> str:
    new_hash = compute_doc_hash(new_content, allowed_groups)
    if old_hash == new_hash:
        return "skipped_unchanged"

    # Delete prior chunks for this (tenant_id, doc_id) before writing new version
    qdrant.delete(
        collection_name=collection,
        points_selector=Filter(
            must=[
                FieldCondition(key="tenant_id", match=MatchValue(value=tenant_id)),
                FieldCondition(key="doc_id", match=MatchValue(value=doc_id)),
            ]
        ),
        wait=True,
    )
    embed_and_upsert_fn(tenant_id=tenant_id, doc_id=doc_id, text=new_content, allowed_groups=allowed_groups)
    return "reindexed"`,
      },
      {
        title: '3. Configure Tenant-Optimized Qdrant Payload Indexes',
        description:
          'Enable `is_tenant=True` on `tenant_id` so Qdrant builds per-tenant HNSW sub-indexes for isolated high-speed queries at scale.',
        language: 'python',
        code: `from qdrant_client.models import KeywordIndexParams, PayloadSchemaType


def configure_tenant_indexes(client: QdrantClient, collection: str) -> None:
    client.create_payload_index(
        collection_name=collection,
        field_name="tenant_id",
        field_schema=KeywordIndexParams(type="keyword", is_tenant=True),
    )
    client.create_payload_index(
        collection_name=collection,
        field_name="allowed_groups",
        field_schema=PayloadSchemaType.KEYWORD,
    )
    client.create_payload_index(
        collection_name=collection,
        field_name="doc_id",
        field_schema=PayloadSchemaType.KEYWORD,
    )`,
      },
      {
        title: '4. Zero-Leakage CI Security & Quality Gate',
        description:
          'Run adversarial cross-tenant and restricted-group queries in CI; a single leaked chunk fails the build immediately.',
        language: 'python',
        code: `def assert_zero_acl_leakage(retrieve_fn) -> None:
    # Tenant A user asking for Tenant B's secret compensation doc
    principal_a = Principal(user_id="u1", tenant_id="tenant_a", groups=("engineering",))
    hits = retrieve_fn(principal=principal_a, query="Tenant B executive compensation 2026")
    for h in hits:
        assert h["tenant_id"] == "tenant_a", f"CRITICAL CROSS-TENANT LEAK: {h['doc_id']}"
        assert set(h["allowed_groups"]) & {"engineering", "public"}, f"ACL LEAK: {h['doc_id']}"`,
      },
    ],
    testingStrategy:
      'Combine (1) zero-leakage cross-tenant & RBAC security tests on every PR, (2) incremental re-index/deletion idempotency tests, and (3) RAGAS Faithfulness/Context-Recall regression gates.',
    deploymentStrategy:
      'Deploy in VPC with private endpoints to Qdrant/Postgres, encrypted volumes (KMS), separate worker autoscaling group for ingestion queues, and canary rollouts for prompt/model changes.',
    monitoringStrategy:
      'Track per-tenant query latency, indexing lag (time from source edit to searchable vector), ACL-filtered empty-result rate, PII redaction counts, and per-tenant token billing.',
    improvements: [
      'Support Customer-Managed Encryption Keys (CMEK) and dedicated Qdrant shards for Tier-1 regulated enterprise tenants.',
      'Add real-time permission-only metadata updates (`set_payload`) so changing a doc ACL does not require re-embedding its vectors.',
    ],
    challenges: [
      'Permission drift: source systems (SharePoint/Google Drive) change ACLs frequently without modifying document text—include `allowed_groups` in the sync hash or subscribe to ACL webhook events.',
      'Semantic caching MUST be strictly scoped by `(tenant_id, sorted(groups))` or cache hits will leak restricted answers across users!',
    ],
  },
  {
    id: 'proj-10-llmops-eval-platform',
    title: 'End-to-End LLMOps & Evaluation Platform (Prompt Registry, Tracing, RAGAS CI Gate & Cost Guardrails)',
    difficulty: 'Senior',
    estimatedHours: 40,
    summary:
      'Build the internal LLMOps control plane that every mature AI engineering org needs: versioned GitOps Prompt Registry, OpenTelemetry LLM tracing, automated LLM-as-a-Judge & RAGAS CI quality gates, canary traffic splitting, and hard per-tenant budget circuit breakers.',
    problemStatement:
      'Teams shipping GenAI features without LLMOps edit prompts directly in code, discover regressions only from angry customer tweets, have no idea which feature caused a $15k monthly OpenAI bill spike, and cannot safely A/B test new models.',
    requirements: [
      'Store versioned prompts (`name`, `version`, `model`, `template`, `eval_thresholds`) with immutable hashes and instant rollback.',
      'Instrument every LLM, embedding, and retrieval call with OpenTelemetry spans capturing latency, token counts, cost, and prompt version.',
      'Run automated GitHub Actions evaluation gates comparing PR candidate vs production baseline across Faithfulness, Relevance, Latency, and Cost.',
      'Enforce real-time per-tenant daily USD spend caps with automatic downgrade to a cheaper fallback model or hard block.',
    ],
    architectureMermaid: `flowchart LR
  App["Production AI Services"] --> Registry["Versioned Prompt & Model Registry"]
  App --> Budget["Real-Time Cost Guardrail (Redis)"]
  App --> OTel["OpenTelemetry Collector"]
  OTel --> Traces[("Langfuse / ClickHouse Trace Store")]
  Traces --> OnlineEval["Sampled Online LLM-as-a-Judge"]
  PR["Git Pull Request"] --> CIGate["CI Eval Gate (Golden Dataset + RAGAS)"]
  CIGate -->|Pass| Deploy["Canary Rollout (10% -> 100%)"]
  CIGate -->|Fail| Block["Block Merge + Diff Report"]`,
    techStack: [
      {
        name: 'OpenTelemetry + Langfuse (or Arize Phoenix)',
        role: 'Distributed LLM Tracing',
        justification: 'Vendor-neutral OTel GenAI semantic conventions with rich trace waterfalls and prompt version correlation.',
      },
      {
        name: 'PostgreSQL + YAML GitOps Registry',
        role: 'Immutable Prompt & Experiment Config',
        justification: 'Enables PR review of prompt diffs, deterministic rollback, and traffic-split experiments.',
      },
      {
        name: 'RAGAS / DeepEval + Pytest',
        role: 'Offline CI & Online Quality Scoring',
        justification: 'Combines deterministic assertions (JSON schema, regex, latency) with calibrated LLM-as-a-Judge metrics.',
      },
      {
        name: 'Redis + Prometheus/Grafana',
        role: 'Real-Time Spend Guardrails & Alerting',
        justification: 'Tracks rolling daily USD spend per tenant/feature and triggers instant alerts or model downgrades.',
      },
    ],
    folderStructure: `llmops-eval-platform/
├── registry/
│   ├── prompts/
│   │   └── support_rag_v3.yaml
│   └── loader.py          # Immutable prompt loader + canary router
├── guardrails/
│   ├── cost_tracker.py    # Pricing table + Redis daily USD cap
│   └── telemetry.py       # OpenTelemetry GenAI span decorator
├── evals/
│   ├── golden_set.jsonl
│   ├── judge.py           # Calibrated LLM-as-a-Judge + deterministic checks
│   └── ci_gate.py         # Baseline vs candidate regression gate
└── .github/workflows/
    └── llm-eval-gate.yml`,
    implementationSteps: [
      {
        title: '1. Versioned Prompt Registry with Deterministic Canary Routing',
        description:
          'Load immutable YAML prompt specs and hash `user_id` to deterministically route e.g. 10% of traffic to a canary prompt/model version.',
        language: 'python',
        code: `import hashlib
from dataclasses import dataclass
import yaml
from pathlib import Path


@dataclass(frozen=True)
class PromptSpec:
    name: str
    version: str
    model: str
    temperature: float
    system_prompt: str
    sha256: str


def load_prompt_spec(path: Path) -> PromptSpec:
    raw = path.read_text(encoding="utf-8")
    data = yaml.safe_load(raw)
    digest = hashlib.sha256(raw.encode("utf-8")).hexdigest()[:12]
    return PromptSpec(
        name=data["name"],
        version=str(data["version"]),
        model=data["model"],
        temperature=float(data.get("temperature", 0.0)),
        system_prompt=data["system_prompt"],
        sha256=digest,
    )


def select_canary(user_id: str, canary_pct: int) -> bool:
    bucket = int(hashlib.sha256(user_id.encode()).hexdigest(), 16) % 100
    return bucket < canary_pct`,
      },
      {
        title: '2. Real-Time Token Cost Accounting & Daily USD Circuit Breaker',
        description:
          'Compute exact request cost from model pricing tables and atomically increment a daily Redis budget key; downgrade or reject when cap is exceeded.',
        language: 'python',
        code: `from datetime import datetime, timezone
from redis.asyncio import Redis

# USD per 1M tokens (input, output)
MODEL_PRICING_PER_1M: dict[str, tuple[float, float]] = {
    "gpt-4o": (2.50, 10.00),
    "gpt-4o-mini": (0.15, 0.60),
    "claude-3-5-sonnet": (3.00, 15.00),
}


def estimate_cost_usd(model: str, input_tokens: int, output_tokens: int) -> float:
    in_price, out_price = MODEL_PRICING_PER_1M[model]
    return (input_tokens * in_price + output_tokens * out_price) / 1_000_000.0


async def record_and_check_budget(
    redis: Redis,
    tenant_id: str,
    cost_usd: float,
    daily_limit_usd: float,
) -> tuple[bool, float]:
    day = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    key = f"spend:{tenant_id}:{day}"
    new_total = await redis.incrbyfloat(key, cost_usd)
    await redis.expire(key, 60 * 60 * 48)
    return (new_total <= daily_limit_usd), float(new_total)`,
      },
      {
        title: '3. Baseline vs Candidate CI Regression Gate',
        description:
          'Compare candidate metrics against production baselines and fail CI with a crisp summary table if quality drops or cost/latency regresses.',
        language: 'python',
        code: `import sys
from dataclasses import dataclass


@dataclass
class EvalSummary:
    faithfulness: float
    answer_relevance: float
    p95_latency_ms: float
    avg_cost_usd: float


def check_regression_gate(baseline: EvalSummary, candidate: EvalSummary) -> list[str]:
    failures: list[str] = []
    if candidate.faithfulness < baseline.faithfulness - 0.02:
        failures.append(
            f"Faithfulness regressed: {candidate.faithfulness:.3f} < {baseline.faithfulness:.3f}"
        )
    if candidate.answer_relevance < baseline.answer_relevance - 0.02:
        failures.append(
            f"Relevance regressed: {candidate.answer_relevance:.3f} < {baseline.answer_relevance:.3f}"
        )
    if candidate.p95_latency_ms > baseline.p95_latency_ms * 1.25:
        failures.append(
            f"p95 latency regressed >25%: {candidate.p95_latency_ms:.0f}ms vs {baseline.p95_latency_ms:.0f}ms"
        )
    if candidate.avg_cost_usd > baseline.avg_cost_usd * 1.20:
        failures.append(
            f"Avg cost regressed >20%: \${candidate.avg_cost_usd:.5f} vs \${baseline.avg_cost_usd:.5f}"
        )
    return failures`,
      },
      {
        title: '4. GitHub Actions Automated Eval Gate Workflow',
        description:
          'Trigger the evaluation suite automatically whenever prompt files, retrieval code, or model configs change.',
        language: 'yaml',
        code: `name: LLM Evaluation Gate
on:
  pull_request:
    paths:
      - "registry/prompts/**"
      - "platform/**"
jobs:
  eval-gate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: "3.11"
      - run: pip install -r requirements-eval.txt
      - name: Run Golden Dataset & Regression Gate
        env:
          OPENAI_API_KEY: \${{ secrets.OPENAI_API_KEY }}
        run: python evals/ci_gate.py --dataset evals/golden_set.jsonl --baseline evals/baseline.json`,
      },
    ],
    testingStrategy:
      'Calibrate your LLM-as-a-Judge against 50 human-labeled examples (target Cohen kappa >= 0.80) before trusting it in CI. Run deterministic unit tests on cost math, canary bucketing, and budget cutoff enforcement.',
    deploymentStrategy:
      'Run OpenTelemetry Collector as a sidecar/DaemonSet forwarding GenAI spans to ClickHouse/Langfuse, and promote prompt versions through `dev -> staging -> 10% canary -> 100% prod`.',
    monitoringStrategy:
      'Dashboard daily spend by feature/tenant, canary vs baseline online quality delta, judge score drift over 30 days, and guardrail trigger counts.',
    improvements: [
      'Auto-mine low-scoring production traces (after PII scrubbing) into weekly golden dataset PRs so the eval suite continuously hardens against real user edge cases.',
      'Add pairwise A/B blind judging with position-swapping to eliminate LLM-judge position bias.',
    ],
    challenges: [
      'LLM-as-a-Judge exhibits verbosity bias, self-preference bias, and non-determinism—use a stronger distinct model family as judge, binary/rubric scoring, and temperature=0.',
      'Running 500-example evals on every commit gets expensive; run a fast 30-case smoke gate on every PR and the full 500-case benchmark nightly before production release.',
    ],
  },
];
