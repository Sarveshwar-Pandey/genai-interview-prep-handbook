import type { Module } from '../../types/curriculum';

export const module17BackendFastapi: Module = {
  id: 'm17',
  number: 17,
  slug: 'backend-fastapi-genai',
  title: 'Backend Engineering & FastAPI for GenAI',
  shortTitle: 'FastAPI & GenAI Backends',
  description:
    'Design and build production-grade GenAI APIs: HTTP/REST semantics, JWT/OAuth2 auth, rate limiting, SSE vs. WebSockets, FastAPI/ASGI internals, Pydantic v2, async streaming, PostgreSQL persistence, Redis caching, and background ingestion queues.',
  phase: 'Agentic & Production AI',
  difficulty: 'Advanced',
  estimatedHours: 8,
  prerequisites: [
    'Python Asyncio (async/await, event loops)',
    'RAG & LLM API Integration Fundamentals',
    'SQL & Relational Database Basics',
  ],
  chapters: [
    {
      id: 'm17-c1',
      moduleId: 'm17',
      number: '17.1',
      title: 'HTTP, REST APIs, Auth & Real-Time Streaming',
      subtitle:
        'HTTP/REST semantics, status codes, API keys vs. JWT vs. OAuth2, token-bucket & sliding-window rate limiting, CORS, and SSE vs. WebSockets for LLM token streaming',
      difficulty: 'Intermediate',
      estimatedMinutes: 70,
      prerequisites: [
        'Basic Networking (TCP, TLS, DNS)',
        'JSON Serialization',
      ],
      topicsCovered: [
        'HTTP Request/Response Anatomy, Methods, Idempotency & Status Codes',
        'RESTful Resource Design for GenAI Endpoints (Chat, Jobs, Documents)',
        'Authentication & Authorization: API Keys, JWT (HS256/RS256) & OAuth2 Flows',
        'Rate Limiting Algorithms: Token Bucket vs. Sliding Window Log/Counter (Requests & Tokens-Per-Minute)',
        'CORS Preflight & Browser Security Headers',
        'Real-Time Token Streaming: Server-Sent Events (SSE) vs. WebSockets vs. Polling',
      ],
      content: `## HTTP & REST Fundamentals for AI APIs

Every GenAI application—whether a chat UI, RAG microservice, or agentic webhook—rides on **HTTP**. Clean REST semantics make your AI backend predictable for SDKs, retries, load balancers, and gateways.

### HTTP Methods & Idempotency

| Method | Semantics | Safe? | Idempotent? | GenAI API Example |
| :--- | :--- | :--- | :--- | :--- |
| **\`GET\`** | Read resource state | Yes | Yes | \`GET /v1/conversations/{id}\` |
| **\`POST\`** | Create resource or trigger computation | No | **No** (use \`Idempotency-Key\` header) | \`POST /v1/chat/completions\`, \`POST /v1/documents/ingest\` |
| **\`PUT\`** | Full replacement | No | Yes | \`PUT /v1/agents/{id}/config\` |
| **\`PATCH\`** | Partial update | No | Usually | \`PATCH /v1/conversations/{id}\` (rename title) |
| **\`DELETE\`** | Remove resource | No | Yes | \`DELETE /v1/documents/{id}\` |

### Status Codes Every AI Backend Must Return Correctly

- **\`200 OK\` / \`201 Created\`**: Synchronous completion or newly created resource.
- **\`202 Accepted\`**: Long-running document ingestion or fine-tuning job enqueued (return a \`job_id\` to poll).
- **\`400 Bad Request\` / \`422 Unprocessable Entity\`**: Malformed JSON or Pydantic schema validation failure.
- **\`401 Unauthorized\` vs. \`403 Forbidden\`**: \`401\` = missing/expired/invalid credentials (who are you?); \`403\` = valid identity, insufficient permissions/tenant scope (you can't access this).
- **\`429 Too Many Requests\`**: Rate limit or token quota exceeded—always include \`Retry-After\` header!
- **\`502 Bad Gateway\` / \`503 Service Unavailable\` / \`504 Gateway Timeout\`**: Upstream LLM provider outage, overloaded vLLM cluster, or timeout.

---

## Authentication & Authorization: API Keys, JWT & OAuth2

1. **API Keys (Machine-to-Machine)**: Best for server-to-server developer APIs (\`Authorization: Bearer sk_live_...\`). Never store raw API keys in Postgres—store a **SHA-256 hash** (or HMAC with server pepper) plus a short visible prefix (\`sk_live_9a2f\`) for lookup, and compare using constant-time \`hmac.compare_digest\`.
2. **JWT (JSON Web Tokens)**: Compact, signed \`header.payload.signature\` tokens for stateless user auth.
   - Use **asymmetric \`RS256\` / \`EdDSA\`** in microservice architectures so downstream services verify tokens with a public JWKS key without sharing a secret.
   - Keep access token TTL short (5–15 min) paired with revocable refresh tokens; **never put PII or secrets inside the JWT payload** (it is Base64URL-encoded, not encrypted!).
   - Always validate \`exp\`, \`iss\`, \`aud\`, and pin the allowed \`algorithms\` list (preventing the \`alg: none\` attack).
3. **OAuth2**: Standardized delegated authorization framework (Authorization Code + PKCE for web/mobile apps; Client Credentials for backend services).

---

## Rate Limiting: Protecting GPU & Token Budgets

Standard web APIs rate-limit by **RPM (Requests Per Minute)**, but GenAI APIs MUST rate-limit by both **RPM and TPM (Tokens Per Minute)**—a single 100k-token prompt costs 1,000x more than a 100-token prompt.

- **Token Bucket**: A bucket holds up to $B$ tokens and refills at steady rate $R$ tokens/sec. Allows controlled short bursts while enforcing average throughput. Memory: $O(1)$ per user (just \`tokens\` + \`last_refill_ts\` in Redis).
- **Sliding Window Counter**: Combines the previous fixed window's count (weighted by overlap) with the current window's count to eliminate the "boundary burst" flaw of fixed windows while staying $O(1)$ memory.

\`\`\`python
# Atomic Redis Token Bucket rate limiter (prevents race conditions under concurrency)
import time
import redis.asyncio as redis

TOKEN_BUCKET_LUA = """
local key = KEYS[1]
local capacity = tonumber(ARGV[1])
local refill_rate = tonumber(ARGV[2])
local now = tonumber(ARGV[3])
local cost = tonumber(ARGV[4])

local data = redis.call("HMGET", key, "tokens", "last_ts")
local tokens = tonumber(data[1]) or capacity
local last_ts = tonumber(data[2]) or now

local elapsed = math.max(0, now - last_ts)
tokens = math.min(capacity, tokens + elapsed * refill_rate)

if tokens < cost then
    return {0, math.floor(tokens)}
end

tokens = tokens - cost
redis.call("HMSET", key, "tokens", tokens, "last_ts", now)
redis.call("EXPIRE", key, math.ceil(capacity / refill_rate) + 60)
return {1, math.floor(tokens)}
"""


async def check_rate_limit(
    r: redis.Redis,
    tenant_id: str,
    cost_tokens: int,
    capacity: int = 100_000,
    refill_per_sec: float = 1666.0,
) -> tuple[bool, int]:
    allowed, remaining = await r.eval(
        TOKEN_BUCKET_LUA, 1, f"rl:tpm:{tenant_id}", capacity, refill_per_sec, time.time(), cost_tokens
    )
    return bool(allowed), int(remaining)
\`\`\`

---

## CORS & Real-Time Streaming: SSE vs. WebSockets

**CORS (Cross-Origin Resource Sharing)** is a browser security policy restricting frontend origins (e.g., \`https://app.example.com\`) from calling a different API origin (\`https://api.example.com\`). Never combine \`allow_origins=["*"]\` with \`allow_credentials=True\`—browsers reject it and it weakens security. Always specify explicit production origins.

### Why Server-Sent Events (SSE) Dominates LLM Token Streaming

LLMs take 5–30 seconds to finish a response, so waiting for a full JSON response destroys perceived UX. Streaming cuts perceived latency to **TTFT (~300ms)**.

| Feature | Server-Sent Events (SSE) | WebSockets |
| :--- | :--- | :--- |
| **Direction** | Unidirectional (Server → Client over HTTP) | Full-duplex bidirectional (Client ↔ Server) |
| **Protocol** | Plain HTTP/1.1 or HTTP/2 (\`text/event-stream\`) | Separate \`ws://\` / \`wss://\` upgrade protocol |
| **Infrastructure & Proxies** | Works cleanly through CDNs, corporate firewalls, HTTP/2 multiplexing | Requires stateful sticky connections & special proxy config |
| **Reconnection** | Built-in \`Last-Event-ID\` support | Manual reconnect & heartbeat logic required |
| **Best GenAI Use Case** | **Text chat, RAG citations, agent step progress** (OpenAI, Anthropic, Gemini APIs) | **Real-time voice/multimodal audio** (e.g., Gemini Live / OpenAI Realtime), collaborative canvases |

\`\`\`mermaid
sequenceDiagram
    participant UI as Browser / Client
    participant API as FastAPI Backend
    participant LLM as LLM Provider / vLLM

    UI->>API: POST /v1/chat/stream (Accept: text/event-stream)
    API->>LLM: Async Streaming Request
    loop Every Generated Token
        LLM-->>API: Token delta
        API-->>UI: data: {"type":"token","delta":"Hello"}\\n\\n
    end
    API-->>UI: event: done\\ndata: {"usage":{"prompt":42,"completion":128}}\\n\\n
\`\`\`
`,
      keyConcepts: [
        'Use HTTP status codes accurately (202 for async ingestion jobs, 401 vs 403 for auth vs permissions, 429 + Retry-After for rate limits).',
        'Hash API keys with SHA-256/HMAC before storage; verify JWTs with pinned asymmetric algorithms (RS256/EdDSA), short TTLs, and strict iss/aud/exp checks.',
        'GenAI backends must rate-limit both RPM (requests/min) and TPM (tokens/min) atomically using Redis Lua scripts (Token Bucket or Sliding Window).',
        'Server-Sent Events (SSE) over standard HTTP is the industry standard for unidirectional LLM token streaming; reserve WebSockets for bidirectional real-time voice or collaborative state.',
      ],
      quickRevision: [
        '401 = unauthenticated; 403 = authenticated but unauthorized; 422 = validation error; 429 = rate limited.',
        'JWT payload is Base64URL-encoded, NOT encrypted—never store secrets inside it.',
        'Token Bucket allows controlled bursts up to capacity B while enforcing steady refill rate R.',
        'SSE framing: Content-Type: text/event-stream, lines prefixed with data: ..., separated by blank line \\n\\n.',
        'Disable proxy buffering (X-Accel-Buffering: no) on Nginx/ingress so SSE tokens flush immediately.',
      ],
      commonMistakes: [
        'Forgetting X-Accel-Buffering: no or Cache-Control: no-cache on SSE responses, causing Nginx to buffer the entire LLM response and defeat streaming.',
        'Implementing rate limiting with non-atomic Redis GET + INCR in Python, allowing race-condition bypasses under high concurrency.',
        'Choosing WebSockets for standard text chat when SSE is simpler, stateless-friendly, and works seamlessly over HTTP/2.',
        'Setting allow_origins=["*"] with allow_credentials=True in CORS middleware.',
      ],
      realWorldApplications: [
        'Streaming grounded RAG answers over SSE with typed events (event: sources, event: token, event: done) so the UI renders citations before the final token finishes.',
        'Multi-tenant SaaS AI gateway enforcing per-plan TPM token buckets in Redis and returning standard X-RateLimit-Remaining headers.',
        'Using WebSockets for a low-latency bidirectional voice agent that supports user barge-in (interrupting mid-sentence).',
      ],
      interviewQuestions: [
        {
          id: 'm17-c1-iq1',
          level: 'Beginner',
          question: 'Why do almost all LLM chat APIs (OpenAI, Anthropic, Gemini) use Server-Sent Events (SSE) instead of WebSockets for text streaming?',
          directAnswer:
            'Text generation is naturally unidirectional (one HTTP POST request followed by a stream of server-pushed tokens), so SSE over standard HTTP/2 gives lower operational complexity, automatic proxy/firewall compatibility, and easier load balancing than stateful WebSockets.',
          explanation:
            'WebSockets require an HTTP Upgrade handshake, custom heartbeat/ping-pong logic, and stateful connection management across load balancers. SSE is just an HTTP response with Content-Type: text/event-stream, works with standard auth headers via fetch(), and cleanly carries typed JSON chunks.',
          realWorldContext:
            'You switch to WebSockets when you truly need full-duplex low-latency streaming, such as live bidirectional audio/video voice agents.',
          followUps: [
            'Why does standard browser EventSource fail for POST /v1/chat/stream with Authorization headers, and how do frontends solve it?',
            'What Nginx header is required to stop reverse proxies from buffering SSE chunks?',
          ],
          commonMistakes: [
            'Assuming EventSource supports POST bodies or custom Bearer headers—in practice, frontends use fetch() + ReadableStream to consume POST SSE streams.',
          ],
        },
        {
          id: 'm17-c1-iq2',
          level: 'Intermediate',
          question: 'What is the difference between 401 Unauthorized and 403 Forbidden, and what security mistakes do engineers commonly make with JWTs?',
          directAnswer:
            '401 means the caller is not authenticated (missing, invalid, or expired token), while 403 means the caller is authenticated but lacks permission for the requested resource or tenant. Common JWT mistakes include putting sensitive data in the unencrypted payload, not pinning allowed signing algorithms, and using overly long expiration times without revocation.',
          explanation:
            'Returning 403 when a token is expired breaks client auto-refresh interceptors (which specifically trigger on 401). For JWTs, always verify exp, iss, aud, and explicitly pass algorithms=["RS256"] so an attacker cannot forge a token with alg: none or switch RS256 to HS256 using the public key.',
          realWorldContext:
            'In a multi-tenant RAG backend, a valid JWT from Tenant A requesting Tenant B’s document ID must return 403 (or 404 to avoid leaking resource existence), never 401.',
          followUps: [
            'How do you revoke a compromised JWT before its exp timestamp?',
            'Why is RS256/EdDSA preferred over HS256 across multiple microservices?',
          ],
          commonMistakes: [
            'Storing API keys or PII in JWT claims thinking the signature encrypts the payload.',
          ],
        },
        {
          id: 'm17-c1-iq3',
          level: 'Advanced',
          question: 'How do you implement accurate Tokens-Per-Minute (TPM) rate limiting when you do not know the output token count before calling the LLM?',
          directAnswer:
            'Use a two-phase reservation-and-reconciliation pattern in Redis: before invoking the LLM, reserve estimated prompt_tokens + max_tokens (or a conservative estimate) from the tenant’s token bucket, then after the stream completes, refund the unused difference (reserved - actual_total_tokens).',
          explanation:
            'If you only deduct tokens *after* the request finishes, a malicious user can fire 50 concurrent 32k-token requests simultaneously and blow past their quota before the first request completes. Pre-reserving atomically via a Redis Lua script prevents oversubscription, and reconciling on completion keeps billing and quota accounting exact.',
          realWorldContext:
            'This is the exact pattern used by production LLM gateways like LiteLLM, Kong AI Gateway, and OpenAI’s own edge rate limiters.',
          followUps: [
            'What happens if a client disconnects mid-stream before reconciliation runs?',
            'How do you handle burst traffic cleanly with a Token Bucket vs. Leaky Bucket?',
          ],
          commonMistakes: [
            'Counting only request count (RPM) and letting a single 128k-token request exhaust the backend’s upstream provider TPM quota.',
          ],
        },
        {
          id: 'm17-c1-iq4',
          level: 'Senior',
          question: 'Your SSE streaming endpoint works locally, but in production behind AWS ALB + Nginx, users wait 12 seconds and then receive all tokens in a single burst. Diagnose and fix it.',
          directAnswer:
            'An intermediate reverse proxy, compression middleware, or ALB is buffering the HTTP response body until a buffer threshold (e.g., 4–8 KB) or end-of-stream is reached. Fix by setting Cache-Control: no-cache, X-Accel-Buffering: no, disabling GZip compression on text/event-stream, and sending periodic SSE keep-alive comments (: ping\\n\\n).',
          explanation:
            'GZip middleware buffers chunks to build a compression dictionary, and Nginx buffers upstream responses by default (proxy_buffering on). Additionally, cloud load balancers drop idle connections after 60s—so if a reasoning model "thinks" for 45 seconds before emitting token 1, emitting an SSE comment heartbeat every 15s prevents premature 504 timeouts.',
          realWorldContext:
            'One of the most frequent production incidents when deploying FastAPI SSE endpoints behind Kubernetes Ingress-Nginx or Cloudflare.',
          followUps: [
            'How do you propagate client disconnects all the way to the upstream LLM call to stop wasting tokens?',
            'How do you handle HTTP/1.1 6-connection-per-origin browser limits if a user opens multiple tabs?',
          ],
          commonMistakes: [
            'Enabling FastAPI GZipMiddleware globally without excluding text/event-stream responses.',
          ],
        },
      ],
      quiz: [
        {
          id: 'm17-c1-q1',
          question: 'Which HTTP status code is most appropriate when a client submits a large PDF for asynchronous RAG ingestion and chunking?',
          options: [
            '200 OK',
            '202 Accepted',
            '304 Not Modified',
            '409 Conflict',
          ],
          correctIndex: 1,
          explanation:
            '202 Accepted indicates the request has been validated and accepted for asynchronous background processing, typically returning a job_id for status tracking.',
        },
        {
          id: 'm17-c1-q2',
          question: 'Why must a Redis Token Bucket rate limiter execute its read-refill-deduct logic inside a Lua script?',
          options: [
            'Redis does not support floating-point numbers outside Lua',
            'To make the check-and-update atomic and prevent race conditions across concurrent requests',
            'To encrypt the tenant ID automatically',
            'Because Python asyncio cannot call Redis GET and SET',
          ],
          correctIndex: 1,
          explanation:
            'Redis executes Lua scripts atomically on a single thread, preventing concurrent requests from reading the same stale token count and bypassing the rate limit.',
        },
        {
          id: 'm17-c1-q3',
          question: 'Which response header instructs Nginx reverse proxies NOT to buffer Server-Sent Events (SSE) chunks?',
          options: [
            'X-Frame-Options: DENY',
            'X-Accel-Buffering: no',
            'Access-Control-Allow-Origin: *',
            'Content-Encoding: gzip',
          ],
          correctIndex: 1,
          explanation:
            'X-Accel-Buffering: no disables Nginx response buffering so every SSE token chunk is flushed immediately to the client.',
        },
      ],
      flashcards: [
        {
          id: 'm17-c1-fc1',
          front: 'When should you use SSE vs. WebSockets in a GenAI app?',
          back: 'Use SSE for unidirectional server-to-client streaming (chat tokens, RAG citations, agent progress over HTTP). Use WebSockets for low-latency bidirectional streaming (real-time voice/audio, collaborative state).',
          tag: 'Streaming',
        },
        {
          id: 'm17-c1-fc2',
          front: 'How should API keys be stored in a production database?',
          back: 'Store a salted/peppered SHA-256 hash plus a short visible prefix (e.g., sk_live_9a2f) for lookup, never the plaintext key, and verify with constant-time comparison.',
          tag: 'Security',
        },
        {
          id: 'm17-c1-fc3',
          front: 'What is the difference between 401 and 403 HTTP status codes?',
          back: '401 Unauthorized = identity missing, invalid, or expired (authentication failure). 403 Forbidden = identity valid, but lacks permission for the resource (authorization failure).',
          tag: 'HTTP',
        },
      ],
    },
    {
      id: 'm17-c2',
      moduleId: 'm17',
      number: '17.2',
      title: 'FastAPI Deep Dive for AI Engineers',
      subtitle:
        'ASGI/Uvicorn/Starlette internals, Pydantic v2 validation, Depends() DI, async vs. sync threadpool traps, middleware, file uploads, StreamingResponse SSE, exception handling, and Pytest AsyncClient',
      difficulty: 'Intermediate',
      estimatedMinutes: 80,
      prerequisites: [
        'Chapter 17.1: HTTP, Auth & Streaming',
        'Python Asyncio Event Loop & Coroutines',
      ],
      topicsCovered: [
        'ASGI Architecture: Uvicorn, Starlette & FastAPI Lifespan Events',
        'Pydantic v2 Request/Response Models, Field Validators & Strict Serialization',
        'Dependency Injection with Depends() (Auth, DB Sessions, Rate Limiters, Shared Clients)',
        'Critical Concurrency Rule: async def vs. def (Event Loop Blocking vs. AnyIO Threadpool)',
        'Middleware (Request IDs, Latency Logging, Timing), Custom Exception Handlers & OpenAPI',
        'StreamingResponse SSE, Multipart File Uploads, BackgroundTasks & Pytest AsyncClient Testing',
      ],
      content: `## ASGI, Uvicorn & Starlette: How FastAPI Actually Runs

Unlike legacy WSGI frameworks (Flask, Django sync) that tie one OS thread to each HTTP request, **FastAPI** is built on **Starlette** (an **ASGI** toolkit) and **Pydantic v2** (Rust-powered validation), typically served by **Uvicorn** (with \`uvloop\` + \`httptools\`).

In an I/O-bound GenAI backend—where 99% of wall-clock time is spent waiting on OpenAI/Anthropic/vLLM HTTP responses, vector DB queries, and Postgres—a single ASGI worker can juggle **thousands of concurrent open SSE streams** on one asyncio event loop with minimal RAM.

### The #1 FastAPI Concurrency Trap: \`async def\` vs. \`def\`

Understanding how FastAPI schedules endpoints prevents catastrophic production stalls:
- **\`async def endpoint()\`**: Runs directly on the **main asyncio event loop**. If you call blocking synchronous code inside it (\`requests.post\`, \`time.sleep\`, synchronous \`psycopg2\`, or heavy CPU PDF parsing), you **freeze the entire server** for all concurrent users!
- **\`def endpoint()\` (sync)**: FastAPI automatically offloads it to an **AnyIO worker threadpool** (default 40 threads) so it does not block the event loop.
- **CPU-bound work** (PDF OCR, local embedding models, heavy tokenization): Even in a threadpool, Python's GIL limits CPU parallelism—offload heavy CPU work to a **ProcessPoolExecutor** or a dedicated background worker queue (Celery/ARQ).

| Workload Type | Recommended FastAPI Pattern | Why |
| :--- | :--- | :--- |
| Async LLM SDK (\`httpx\`, \`AsyncOpenAI\`), \`asyncpg\`, async Redis | \`async def\` + \`await\` | Zero thread overhead; scales to thousands of concurrent streams |
| Legacy sync DB/SDK you cannot replace | \`def\` (or \`await asyncio.to_thread(...)\`) | Prevents blocking the main asyncio event loop |
| Heavy PDF parsing, local embedding inference, video transcoding | External Queue (ARQ / Celery / SQS) | Avoids GIL contention and survives HTTP timeouts / restarts |

---

## Dependency Injection (\`Depends\`), Lifespan & Middleware

1. **\`lifespan\` Context Manager**: Initialize shared singletons *once* at startup (\`httpx.AsyncClient\` with connection pooling, \`asyncpg\` pool, Redis client) on \`app.state\` and close them gracefully on shutdown. Creating a new \`httpx.AsyncClient\` per request leaks TCP sockets and skips TLS session reuse!
2. **\`Depends()\`**: Composable, testable dependency graph for authentication, RBAC, DB sessions (with \`yield\` for automatic commit/close), and rate limiting. In Pytest, \`app.dependency_overrides[get_llm]\` lets you swap real LLMs for deterministic mocks cleanly.
3. **Middleware**: Avoid \`BaseHTTPMiddleware\` on streaming endpoints if performance matters (it has historical overhead and response-buffering subtleties); prefer **pure ASGI middleware** for request-ID injection, structured logging, and latency metrics.
4. **\`BackgroundTasks\` vs. Durable Queues**: FastAPI's built-in \`BackgroundTasks\` runs in-process *after* sending the response—great for lightweight fire-and-forget tasks (sending an audit event or flushing token telemetry), but **never** use it for critical multi-minute PDF ingestion because a pod restart loses the task!

---

## Complete FastAPI Patterns: Pydantic v2, DI, SSE, Uploads & Exception Handling

\`\`\`python
import asyncio
import json
import time
import uuid
from contextlib import asynccontextmanager
from typing import Annotated, AsyncIterator

import httpx
from fastapi import (
    BackgroundTasks,
    Depends,
    FastAPI,
    File,
    Header,
    HTTPException,
    Request,
    UploadFile,
    status,
)
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel, ConfigDict, Field, field_validator


# --- 1. Lifespan: Manage Pooled Clients Cleanly ---
@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.http_client = httpx.AsyncClient(
        timeout=httpx.Timeout(connect=5.0, read=60.0, write=10.0, pool=5.0),
        limits=httpx.Limits(max_connections=200, max_keepalive_connections=50),
    )
    yield
    await app.state.http_client.aclose()


app = FastAPI(title="GenAI Service", version="1.0.0", lifespan=lifespan)


# --- 2. Pure ASGI Request-ID & Latency Middleware (Streaming-Safe) ---
@app.middleware("http")
async def add_request_context(request: Request, call_next):
    req_id = request.headers.get("X-Request-ID", str(uuid.uuid4()))
    start = time.perf_counter()
    response = await call_next(request)
    response.headers["X-Request-ID"] = req_id
    response.headers["X-Process-Time-Ms"] = f"{(time.perf_counter() - start) * 1000:.1f}"
    return response


# --- 3. Custom Domain Exception Handler ---
class UpstreamLLMError(Exception):
    def __init__(self, provider: str, detail: str):
        self.provider = provider
        self.detail = detail


@app.exception_handler(UpstreamLLMError)
async def handle_llm_error(_request: Request, exc: UpstreamLLMError):
    return JSONResponse(
        status_code=status.HTTP_502_BAD_GATEWAY,
        content={"error": "upstream_llm_failure", "provider": exc.provider, "detail": exc.detail},
    )


# --- 4. Pydantic v2 Strict Request/Response Schemas ---
class ChatRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    prompt: str = Field(..., min_length=1, max_length=16_000)
    temperature: float = Field(default=0.2, ge=0.0, le=1.5)
    max_tokens: int = Field(default=512, ge=16, le=4096)

    @field_validator("prompt")
    @classmethod
    def reject_blank_prompt(cls, v: str) -> str:
        if not v:
            raise ValueError("Prompt cannot be empty whitespace.")
        return v


# --- 5. Dependency Injection (Auth + Shared HTTP Client) ---
async def get_current_tenant(x_api_key: Annotated[str | None, Header()] = None) -> str:
    if not x_api_key or not x_api_key.startswith("sk_"):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid API key")
    return "tenant_acme"


def get_http_client(request: Request) -> httpx.AsyncClient:
    return request.app.state.http_client


def record_usage_audit(tenant_id: str, token_count: int) -> None:
    # Lightweight post-response hook (use ARQ/Celery for heavy/durable work)
    print(f"[AUDIT] tenant={tenant_id} completion_tokens={token_count}")


# --- 6. Streaming SSE Endpoint with Client-Disconnect Cancellation ---
@app.post("/v1/chat/stream")
async def stream_chat(
    body: ChatRequest,
    request: Request,
    bg: BackgroundTasks,
    tenant_id: Annotated[str, Depends(get_current_tenant)],
):
    async def event_generator() -> AsyncIterator[str]:
        tokens = ["FastAPI ", "streams ", "tokens ", "over ", "SSE ", "efficiently."]
        emitted = 0
        for tok in tokens:
            # Stop upstream generation immediately if user closes browser tab!
            if await request.is_disconnected():
                break
            emitted += 1
            payload = json.dumps({"type": "delta", "content": tok})
            yield f"data: {payload}\\n\\n"
            await asyncio.sleep(0.05)

        yield f"event: done\\ndata: {json.dumps({'tokens': emitted})}\\n\\n"
        bg.add_task(record_usage_audit, tenant_id, emitted)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


# --- 7. Safe Streaming File Upload (Avoids Loading 500MB PDFs into RAM) ---
MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB


@app.post("/v1/documents/upload", status_code=status.HTTP_202_ACCEPTED)
async def upload_document(
    file: UploadFile = File(...),
    tenant_id: str = Depends(get_current_tenant),
):
    if file.content_type not in {"application/pdf", "text/plain", "text/markdown"}:
        raise HTTPException(status_code=415, detail="Unsupported file type")

    total_bytes = 0
    while chunk := await file.read(1024 * 1024):  # Read in 1 MB chunks
        total_bytes += len(chunk)
        if total_bytes > MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=413, detail="File exceeds 10 MB limit")

    return {"job_id": str(uuid.uuid4()), "tenant": tenant_id, "bytes": total_bytes}
\`\`\`

### Testing Async FastAPI Endpoints with Pytest + \`httpx.AsyncClient\`

\`\`\`python
# test_api.py
import pytest
from httpx import ASGITransport, AsyncClient
from main import app, get_current_tenant


@pytest.mark.asyncio
async def test_stream_chat_with_dependency_override():
    app.dependency_overrides[get_current_tenant] = lambda: "tenant_test"
    try:
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            async with client.stream(
                "POST",
                "/v1/chat/stream",
                json={"prompt": "Explain ASGI", "temperature": 0.1},
            ) as resp:
                assert resp.status_code == 200
                assert "text/event-stream" in resp.headers["content-type"]
                body = (await resp.aread()).decode("utf-8")
                assert "event: done" in body
    finally:
        app.dependency_overrides.clear()
\`\`\`
`,
      keyConcepts: [
        'FastAPI runs on ASGI (Uvicorn + Starlette): async def runs on the main event loop, while sync def runs in an AnyIO worker threadpool.',
        'Never call blocking I/O (requests, sync DB drivers, time.sleep) inside an async def endpoint—it stalls all concurrent requests on that worker.',
        'Initialize pooled async clients (httpx.AsyncClient, asyncpg, Redis) inside FastAPI lifespan and inject them via Depends().',
        'Check await request.is_disconnected() inside SSE generators to cancel upstream LLM calls and save token spend when clients abort.',
        'Use Pytest with httpx.AsyncClient(transport=ASGITransport(app=app)) and app.dependency_overrides for fast, deterministic async testing.',
      ],
      quickRevision: [
        'async def = event loop (must use non-blocking await); def = AnyIO threadpool (40 threads default).',
        'Pydantic v2 ConfigDict(extra="forbid") rejects unexpected JSON fields cleanly with 422.',
        'Read UploadFile in fixed chunks (await file.read(1MB)) with a hard byte limit to prevent memory OOM DoS.',
        'FastAPI BackgroundTasks = in-process best-effort; Celery/ARQ/SQS = durable, retryable queues.',
        'Always clear app.dependency_overrides in a finally block after Pytest tests.',
      ],
      commonMistakes: [
        'Calling synchronous openai.OpenAI() or requests.post() inside an async def FastAPI route instead of AsyncOpenAI() / httpx.AsyncClient.',
        'Instantiating a brand-new httpx.AsyncClient() or DB engine inside every request handler instead of reusing a pooled singleton from app.state.',
        'Using FastAPI BackgroundTasks for long-running PDF ingestion jobs that get lost whenever a container redeploys or crashes.',
        'Calling await file.read() with no chunk size on user file uploads, allowing a single 2 GB upload to OOM-kill the API pod.',
      ],
      realWorldApplications: [
        'Serving 500+ concurrent SSE chat streams from a single 2-vCPU FastAPI container using uvloop, AsyncOpenAI, and asyncpg.',
        'Enforcing strict Pydantic v2 input/output contracts with auto-generated OpenAPI (/docs) specs consumed by TypeScript frontend code generators.',
        'Writing zero-cost CI unit tests for RAG endpoints by overriding LLM and vector-DB dependencies with FastAPI dependency_overrides.',
      ],
      interviewQuestions: [
        {
          id: 'm17-c2-iq1',
          level: 'Beginner',
          question: 'What happens in FastAPI if you call time.sleep(5) or requests.get() inside an async def route vs. a regular def route?',
          directAnswer:
            'Inside an async def route, blocking calls freeze the entire asyncio event loop so zero other requests can be processed for 5 seconds; inside a regular def route, FastAPI offloads execution to a worker threadpool so other requests continue running concurrently.',
          explanation:
            'Asyncio is cooperative multitasking on a single thread. Any synchronous blocking call inside an async def coroutine never yields control back to the event loop. If you must call a blocking library from an async def route, wrap it in await asyncio.to_thread(fn, ...).',
          realWorldContext:
            'A very common GenAI bug is calling a synchronous embedding model or sync Pinecone/Postgres client inside an async def /chat route, causing p99 latency to spike to 10+ seconds under light load.',
          followUps: [
            'What is the default size of FastAPI’s AnyIO threadpool, and what happens if all threads are busy?',
            'Why doesn’t a threadpool solve heavy CPU-bound Python workloads?',
          ],
          commonMistakes: [
            'Adding async in front of every route blindly without checking whether the libraries called inside are actually async.',
          ],
        },
        {
          id: 'm17-c2-iq2',
          level: 'Intermediate',
          question: 'Why should you initialize httpx.AsyncClient and database pools in FastAPI’s lifespan context manager instead of per request or at module import time?',
          directAnswer:
            'Lifespan creates pools once after the event loop starts, reuses TCP/TLS connections across all requests for lower latency, and guarantees graceful closure on shutdown—avoiding socket leaks and event-loop mismatch errors.',
          explanation:
            'Creating a new HTTP client per request pays a full TCP + TLS handshake (~50–150ms) every time and can exhaust ephemeral ports under load. Creating async pools at module import time can bind them to the wrong event loop (especially in Pytest or multi-worker Gunicorn/Uvicorn setups).',
          realWorldContext:
            'Pooling connections to OpenAI/Anthropic/vLLM via a shared httpx.AsyncClient typically shaves 80–120ms off TTFT on every request.',
          followUps: [
            'How do you size max_connections and max_keepalive_connections for an LLM gateway?',
            'How does lifespan interact with Pytest AsyncClient (e.g., asgi-lifespan)?',
          ],
          commonMistakes: [
            'Using deprecated @app.on_event("startup") instead of the modern lifespan async context manager.',
          ],
        },
        {
          id: 'm17-c2-iq3',
          level: 'Advanced',
          question: 'When should you use FastAPI’s built-in BackgroundTasks vs. an external task queue like ARQ, Celery, or SQS?',
          directAnswer:
            'Use FastAPI BackgroundTasks only for fast (<1s), non-critical, fire-and-forget side effects (e.g., emitting telemetry or lightweight cache warming); use ARQ/Celery/SQS for durable, retryable, CPU-heavy, or long-running jobs like PDF ingestion and embedding pipelines.',
          explanation:
            'BackgroundTasks runs inside the same API worker process with no persistence, no dead-letter queue, no automatic retries, and no horizontal isolation. If Kubernetes restarts the pod during a deploy or OOM, all in-flight BackgroundTasks vanish silently. External queues persist jobs in Redis/Postgres/SQS and scale worker pods independently from latency-sensitive API pods.',
          realWorldContext:
            'Uploading a 200-page PDF triggers an immediate 202 Accepted response after enqueuing an ARQ job to a dedicated ingestion worker pool.',
          followUps: [
            'How do you track job progress and notify the frontend when an ARQ/Celery ingestion job finishes?',
            'Why is ARQ often preferred over Celery for pure async Python/FastAPI stacks?',
          ],
          commonMistakes: [
            'Running heavy PyTorch/embedding inference inside FastAPI BackgroundTasks, starving the API event loop and causing health-check failures.',
          ],
        },
        {
          id: 'm17-c2-iq4',
          level: 'Senior',
          question: 'How do you handle graceful cancellation and billing accuracy when a user clicks "Stop Generating" or closes their browser tab mid-way through a FastAPI SSE stream?',
          directAnswer:
            'Wrap the upstream async LLM stream in a try/finally block inside the SSE generator, check await request.is_disconnected() (or handle asyncio.CancelledError thrown by Starlette when the client drops), immediately close the upstream LLM HTTP stream to halt generation, and persist partial assistant text + actual emitted token count in the finally block.',
          explanation:
            'When a client disconnects, Uvicorn/Starlette cancels the streaming coroutine (raising asyncio.CancelledError). If you do not handle CancelledError and close the upstream AsyncOpenAI/vLLM stream, the provider keeps generating and billing you for tokens nobody sees. Conversely, if you use a finally block with a shield/short timeout for DB persistence, you still record accurate usage and conversation state.',
          realWorldContext:
            'Users frequently abort long generations in coding and chat apps; proper disconnect propagation can cut wasted LLM spend by 10–20%.',
          followUps: [
            'Why can BaseHTTPMiddleware interfere with streaming cancellation and memory usage in Starlette?',
            'How do you write an automated Pytest to verify that aborting a stream cancels the upstream mock LLM?',
          ],
          commonMistakes: [
            'Swallowing asyncio.CancelledError without re-raising or closing the upstream async generator.',
            'Persisting token usage only *after* the loop finishes normally, completely losing billing data on cancelled streams.',
          ],
        },
      ],
      quiz: [
        {
          id: 'm17-c2-q1',
          question: 'What happens if you call a synchronous, blocking database driver inside an `async def` FastAPI endpoint?',
          options: [
            'FastAPI automatically converts it to async',
            'It blocks the single asyncio event loop, stalling all other concurrent requests on that worker',
            'Pydantic raises a 422 ValidationError',
            'Uvicorn spawns a new container automatically',
          ],
          correctIndex: 1,
          explanation:
            'async def endpoints execute directly on the event loop; synchronous blocking I/O freezes the loop until it completes.',
        },
        {
          id: 'm17-c2-q2',
          question: 'What is the cleanest way in Pytest to replace a live LLM dependency in FastAPI with a deterministic mock?',
          options: [
            'Monkey-patching sys.modules globally',
            'Using app.dependency_overrides[get_llm_client] = lambda: MockLLM()',
            'Running a real vLLM GPU server in CI',
            'Editing main.py before running tests',
          ],
          correctIndex: 1,
          explanation:
            'FastAPI’s app.dependency_overrides swaps any Depends() provider cleanly for tests without altering production code.',
        },
        {
          id: 'm17-c2-q3',
          question: 'Why should large file uploads in FastAPI be read in chunks (e.g., await file.read(1024 * 1024)) instead of a single await file.read()?',
          options: [
            'FastAPI does not support await file.read() without arguments',
            'To enforce a hard size cap early and prevent a huge upload from exhausting server RAM (OOM DoS)',
            'Because SSE requires 1 MB chunks',
            'To automatically convert PDFs to Markdown',
          ],
          correctIndex: 1,
          explanation:
            'Reading in bounded chunks lets you abort with 413 Payload Too Large as soon as the limit is exceeded without loading gigabytes into memory.',
        },
      ],
      flashcards: [
        {
          id: 'm17-c2-fc1',
          front: 'How does FastAPI execute `async def` vs. `def` endpoints?',
          back: 'async def runs directly on the main asyncio event loop; def is automatically dispatched to an AnyIO worker threadpool so blocking code does not freeze the event loop.',
          tag: 'FastAPI',
        },
        {
          id: 'm17-c2-fc2',
          front: 'What is FastAPI’s `lifespan` used for?',
          back: 'An async context manager that initializes shared pooled resources (DB pools, Redis, httpx.AsyncClient) once at startup and closes them cleanly at shutdown.',
          tag: 'ASGI',
        },
        {
          id: 'm17-c2-fc3',
          front: 'Why should you never use FastAPI `BackgroundTasks` for critical document ingestion pipelines?',
          back: 'BackgroundTasks runs in-process with no persistence, retries, or dead-letter queue—any pod restart or OOM silently drops in-flight jobs. Use ARQ, Celery, or SQS instead.',
          tag: 'Architecture',
        },
      ],
    },
    {
      id: 'm17-c3',
      moduleId: 'm17',
      number: '17.3',
      title: 'Production GenAI Backend Architecture',
      subtitle:
        'LLM provider abstraction, streaming RAG endpoints, PostgreSQL conversation persistence, Redis exact/semantic caching, ARQ/Celery/SQS ingestion queues, concurrency, and token usage tracking',
      difficulty: 'Expert',
      estimatedMinutes: 90,
      prerequisites: [
        'Chapter 17.1 & 17.2: FastAPI, Auth & SSE',
        'Vector Databases & Hybrid RAG Retrieval',
        'PostgreSQL & Redis Fundamentals',
      ],
      topicsCovered: [
        'End-to-End Production GenAI Reference Architecture',
        'LLM Provider Abstraction Layer (OpenAI, Anthropic, Gemini, vLLM + Fallbacks & Circuit Breakers)',
        'PostgreSQL Schema for Multi-Turn Conversations, Citations & Token Cost Ledger',
        'Two-Tier Redis Caching: Exact Hash Cache & Semantic Vector Cache (with Tenant Isolation)',
        'Asynchronous Document Ingestion Pipeline with ARQ / Celery / SQS Workers',
        'Complete Production FastAPI + Streaming RAG + Persistence + Token Tracking Code',
      ],
      content: `## Production GenAI Backend Reference Architecture

A toy notebook calls an LLM SDK directly. A **production GenAI backend** decouples ingestion, retrieval, inference, caching, persistence, and billing into resilient, independently scalable components:

\`\`\`mermaid
flowchart TB
    Client["Web / Mobile Client"] -->|"HTTPS + SSE + JWT"| GW["API Gateway / FastAPI Pods (ASGI)"]
    GW -->|"Check TPM/RPM & Exact/Semantic Cache"| Redis["Redis (Rate Limit + Cache + ARQ Queue)"]
    GW -->|"Load History & Save Messages/Usage"| PG["PostgreSQL (Conversations, Messages, Usage Ledger)"]
    GW -->|"Hybrid Search (Tenant-Scoped)"| VDB["Vector DB (Qdrant / pgvector)"]
    GW -->|"Provider Abstraction + Circuit Breaker"| LLM["LLM Router (Primary: Frontier API / Fallback: vLLM)"]

    Client -->|"POST /v1/documents (202 Accepted)"| GW
    GW -->|"Upload Raw File"| S3["Object Storage (S3 / GCS)"]
    GW -->|"Enqueue Job"| Redis
    Redis -->|"Pull Job"| Worker["ARQ / Celery Ingestion Workers"]
    Worker -->|"Parse -> Chunk -> Embed -> Upsert"| VDB
    Worker -->|"Update Job Status"| PG
\`\`\`

---

## Core Architectural Pillars

### 1. LLM Provider Abstraction & Resilience
Never scatter raw \`openai\` or \`anthropic\` SDK calls across business logic. Define a clean Python \`Protocol\` (\`LLMProvider\`) that normalizes message formats, streaming deltas, and token usage across OpenAI, Anthropic, Gemini, and self-hosted vLLM. Wrap calls with:
- **Exponential backoff with jitter** on \`429\` / \`503\` transient errors.
- **Circuit breakers & model fallbacks** (e.g., primary \`gpt-4o\` / \`claude-sonnet\` → fallback \`gemini-2.5-flash\` or self-hosted vLLM when upstream error rate exceeds 20%).
- **Strict per-stage timeouts** (e.g., 2s retrieval timeout, 8s TTFT timeout, 60s total stream timeout).

### 2. PostgreSQL Conversation & Token Usage Persistence
Store durable state in PostgreSQL with strict tenant scoping:
- \`conversations(id, tenant_id, user_id, title, created_at, updated_at)\`
- \`messages(id, conversation_id, role, content, citations_jsonb, model, prompt_tokens, completion_tokens, latency_ms, created_at)\`
- \`usage_ledger(id, tenant_id, request_id, model, prompt_tokens, completion_tokens, cost_usd, created_at)\` — an **append-only ledger** enabling exact billing, FinOps attribution per feature, and anomaly alerts.

### 3. Two-Tier Redis Caching (Exact + Semantic)
- **Tier 1 — Exact Response Cache**: Keyed by \`sha256(tenant_id + model + prompt_version + normalized_query + top_chunk_ids)\`. Zero-latency (<2ms) hit for repeated queries.
- **Tier 2 — Semantic Cache**: Embed the query and search a tenant-partitioned Redis Vector index (or Qdrant cache collection) with a **strict cosine similarity threshold (≥ 0.95–0.97)** and short TTL.
  - **Critical Pitfall**: *Never* share a global semantic cache across tenants or RBAC roles—doing so leaks private documents from Tenant A to Tenant B! And *never* cache time-sensitive or personalized queries ("What is my balance?").

### 4. Asynchronous Ingestion Queues (ARQ / Celery / SQS)
Document ingestion (PDF OCR → semantic chunking → batched embedding API calls → vector upsert) takes 5–120 seconds.
- FastAPI streams the file to S3/GCS, writes a \`status='queued'\` row in Postgres, pushes a lightweight \`job_id\` to **ARQ** (async Redis queue), **Celery**, or **AWS SQS**, and immediately returns \`202 Accepted\`.
- Workers process jobs idempotently (upsert by deterministic \`chunk_id = sha256(doc_id + chunk_index)\`), retry transient embedding rate limits, and route permanently malformed files to a **Dead-Letter Queue (DLQ)**.

---

## Complete Production FastAPI + Streaming RAG + Persistence + Token Tracking

\`\`\`python
# rag_backend.py — Complete production-patterned FastAPI streaming RAG service
import asyncio
import hashlib
import json
import time
import uuid
from dataclasses import dataclass
from typing import Annotated, Any, AsyncIterator, Protocol

from fastapi import Depends, FastAPI, Header, HTTPException, Request, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field


# ---------------------------------------------------------------------------
# 1. Domain Models & Pricing Table
# ---------------------------------------------------------------------------
MODEL_PRICING_PER_1M: dict[str, tuple[float, float]] = {
    # model_name: (input_usd_per_1m, output_usd_per_1m)
    "gpt-4o-mini": (0.15, 0.60),
    "claude-3-5-sonnet": (3.00, 15.00),
    "llama-3.1-70b-vllm": (0.40, 0.40),
}


@dataclass
class RetrievedChunk:
    chunk_id: str
    document_id: str
    text: str
    score: float


@dataclass
class StreamChunk:
    delta: str = ""
    prompt_tokens: int | None = None
    completion_tokens: int | None = None


class RAGChatRequest(BaseModel):
    conversation_id: str | None = None
    query: str = Field(..., min_length=2, max_length=4000)
    model: str = Field(default="gpt-4o-mini")
    top_k: int = Field(default=5, ge=1, le=20)


# ---------------------------------------------------------------------------
# 2. Clean Provider & Infrastructure Protocols (Swappable & Testable)
# ---------------------------------------------------------------------------
class LLMProvider(Protocol):
    async def stream_complete(
        self, model: str, messages: list[dict[str, str]]
    ) -> AsyncIterator[StreamChunk]: ...


class VectorRetriever(Protocol):
    async def search(self, tenant_id: str, query: str, top_k: int) -> list[RetrievedChunk]: ...


class ConversationStore(Protocol):
    async def get_recent_messages(self, tenant_id: str, conversation_id: str, limit: int = 8) -> list[dict[str, str]]: ...
    async def save_turn_and_usage(
        self,
        tenant_id: str,
        conversation_id: str,
        user_query: str,
        assistant_text: str,
        citations: list[str],
        model: str,
        prompt_tokens: int,
        completion_tokens: int,
        cost_usd: float,
        latency_ms: float,
    ) -> None: ...


class CacheStore(Protocol):
    async def get(self, key: str) -> str | None: ...
    async def set(self, key: str, value: str, ttl_seconds: int = 300) -> None: ...


# ---------------------------------------------------------------------------
# 3. Concrete In-Memory Reference Implementations (Swap with asyncpg/Redis/OpenAI)
# ---------------------------------------------------------------------------
class MockLLMProvider:
    async def stream_complete(
        self, model: str, messages: list[dict[str, str]]
    ) -> AsyncIterator[StreamChunk]:
        answer = "Based on the retrieved architecture docs [doc_1], use PagedAttention and Redis caching."
        for word in answer.split(" "):
            yield StreamChunk(delta=word + " ")
            await asyncio.sleep(0.02)
        yield StreamChunk(prompt_tokens=320, completion_tokens=len(answer.split()))


class MockRetriever:
    async def search(self, tenant_id: str, query: str, top_k: int) -> list[RetrievedChunk]:
        return [
            RetrievedChunk(
                chunk_id="c1",
                document_id="doc_1",
                text="vLLM PagedAttention reduces KV cache fragmentation; pair with tenant-scoped Redis caching.",
                score=0.91,
            )
        ]


class InMemoryConversationStore:
    def __init__(self) -> None:
        self.history: dict[str, list[dict[str, str]]] = {}
        self.usage_ledger: list[dict[str, Any]] = []

    async def get_recent_messages(self, tenant_id: str, conversation_id: str, limit: int = 8) -> list[dict[str, str]]:
        return self.history.get(f"{tenant_id}:{conversation_id}", [])[-limit:]

    async def save_turn_and_usage(
        self,
        tenant_id: str,
        conversation_id: str,
        user_query: str,
        assistant_text: str,
        citations: list[str],
        model: str,
        prompt_tokens: int,
        completion_tokens: int,
        cost_usd: float,
        latency_ms: float,
    ) -> None:
        key = f"{tenant_id}:{conversation_id}"
        self.history.setdefault(key, []).extend(
            [
                {"role": "user", "content": user_query},
                {"role": "assistant", "content": assistant_text},
            ]
        )
        self.usage_ledger.append(
            {
                "tenant_id": tenant_id,
                "conversation_id": conversation_id,
                "model": model,
                "prompt_tokens": prompt_tokens,
                "completion_tokens": completion_tokens,
                "cost_usd": round(cost_usd, 6),
                "latency_ms": round(latency_ms, 1),
                "citations": citations,
            }
        )


class InMemoryCache:
    def __init__(self) -> None:
        self._store: dict[str, str] = {}

    async def get(self, key: str) -> str | None:
        return self._store.get(key)

    async def set(self, key: str, value: str, ttl_seconds: int = 300) -> None:
        self._store[key] = value


# ---------------------------------------------------------------------------
# 4. FastAPI Application & Streaming RAG Endpoint
# ---------------------------------------------------------------------------
app = FastAPI(title="Production GenAI RAG API")

_llm = MockLLMProvider()
_retriever = MockRetriever()
_store = InMemoryConversationStore()
_cache = InMemoryCache()


def compute_cost_usd(model: str, prompt_tokens: int, completion_tokens: int) -> float:
    in_price, out_price = MODEL_PRICING_PER_1M.get(model, (1.0, 3.0))
    return (prompt_tokens * in_price + completion_tokens * out_price) / 1_000_000.0


async def require_tenant(x_tenant_id: Annotated[str | None, Header()] = None) -> str:
    if not x_tenant_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing X-Tenant-ID")
    return x_tenant_id


@app.post("/v1/rag/chat/stream")
async def rag_chat_stream(
    body: RAGChatRequest,
    request: Request,
    tenant_id: Annotated[str, Depends(require_tenant)],
):
    conv_id = body.conversation_id or str(uuid.uuid4())
    started_at = time.perf_counter()

    # Run retrieval & conversation history fetch CONCURRENTLY to cut TTFT
    chunks, history = await asyncio.gather(
        _retriever.search(tenant_id=tenant_id, query=body.query, top_k=body.top_k),
        _store.get_recent_messages(tenant_id=tenant_id, conversation_id=conv_id),
    )
    citation_ids = [c.document_id for c in chunks]

    # Tenant-scoped exact cache key (includes retrieved chunk IDs so stale docs auto-invalidate)
    cache_material = f"{tenant_id}|{body.model}|{body.query.strip().lower()}|{','.join(citation_ids)}"
    cache_key = "rag:cache:" + hashlib.sha256(cache_material.encode()).hexdigest()

    async def sse_stream() -> AsyncIterator[str]:
        # 1. Emit retrieved citations immediately so UI shows sources while tokens stream
        yield f"event: sources\\ndata: {json.dumps({'conversation_id': conv_id, 'citations': citation_ids})}\\n\\n"

        # 2. Fast-path exact cache hit (only for single-turn / stateless queries)
        if not history:
            cached = await _cache.get(cache_key)
            if cached:
                yield f"data: {json.dumps({'delta': cached, 'cached': True})}\\n\\n"
                yield f"event: done\\ndata: {json.dumps({'cached': True, 'cost_usd': 0.0})}\\n\\n"
                return

        # 3. Assemble grounded prompt
        context_block = "\\n".join(f"[{c.document_id}] {c.text}" for c in chunks)
        messages = [
            {
                "role": "system",
                "content": f"Answer strictly from the context below and cite [doc_id].\\n\\n{context_block}",
            },
            *history,
            {"role": "user", "content": body.query},
        ]

        # 4. Stream from LLM provider with guaranteed persistence & cost tracking
        accumulated: list[str] = []
        prompt_toks = 0
        completion_toks = 0
        try:
            async for chunk in _llm.stream_complete(body.model, messages):
                if await request.is_disconnected():
                    break
                if chunk.delta:
                    accumulated.append(chunk.delta)
                    yield f"data: {json.dumps({'delta': chunk.delta})}\\n\\n"
                if chunk.prompt_tokens is not None:
                    prompt_toks = chunk.prompt_tokens
                if chunk.completion_tokens is not None:
                    completion_toks = chunk.completion_tokens
        finally:
            full_text = "".join(accumulated).strip()
            latency_ms = (time.perf_counter() - started_at) * 1000
            cost_usd = compute_cost_usd(body.model, prompt_toks, completion_toks)
            if full_text:
                await _store.save_turn_and_usage(
                    tenant_id=tenant_id,
                    conversation_id=conv_id,
                    user_query=body.query,
                    assistant_text=full_text,
                    citations=citation_ids,
                    model=body.model,
                    prompt_tokens=prompt_toks,
                    completion_tokens=completion_toks,
                    cost_usd=cost_usd,
                    latency_ms=latency_ms,
                )
                if not history:
                    await _cache.set(cache_key, full_text, ttl_seconds=300)

        yield f"event: done\\ndata: {json.dumps({'prompt_tokens': prompt_toks, 'completion_tokens': completion_toks, 'cost_usd': round(cost_usd, 6)})}\\n\\n"

    return StreamingResponse(
        sse_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
\`\`\`
`,
      keyConcepts: [
        'Run independent pre-LLM I/O steps (vector retrieval, conversation history fetch, guardrail checks) concurrently with asyncio.gather() to slash TTFT.',
        'Abstract LLM providers behind a clean Protocol with retries, timeouts, circuit breakers, and automatic model fallbacks.',
        'Always partition exact and semantic caches by tenant_id + RBAC scope + retrieved chunk IDs to prevent cross-tenant data leaks and stale answers.',
        'Record every LLM call into an append-only PostgreSQL usage_ledger (prompt_tokens, completion_tokens, model, cost_usd, latency_ms) inside a finally block so cancelled streams are still accounted for.',
        'Decouple document ingestion (parse -> chunk -> embed -> upsert) into durable ARQ/Celery/SQS workers with idempotent chunk IDs and a Dead-Letter Queue.',
      ],
      quickRevision: [
        'asyncio.gather(retrieve(), fetch_history()) parallelizes pre-LLM I/O to minimize TTFT.',
        'Include retrieved chunk_ids in the exact cache key so updated documents automatically invalidate stale cached answers.',
        'Never share a global semantic cache across tenants or personalized queries.',
        'Emit event: sources before token deltas so the UI feels instant.',
        'Use deterministic chunk_id = sha256(doc_id + chunk_index) so worker retries are idempotent.',
      ],
      commonMistakes: [
        'Running vector search, Postgres history fetch, and moderation checks sequentially instead of concurrently with asyncio.gather().',
        'Building a global semantic cache without tenant/permission partitioning, causing catastrophic cross-tenant PII leakage.',
        'Setting semantic cache similarity threshold too low (e.g., 0.80), returning wrong answers for subtly different questions ("How do I cancel?" vs. "How do I upgrade?").',
        'Coupling business logic directly to a single vendor SDK with no circuit breaker or fallback when the primary provider has an outage.',
      ],
      realWorldApplications: [
        'Enterprise multi-tenant RAG copilot serving 10,000+ daily users on FastAPI + PostgreSQL + Qdrant + Redis + ARQ workers with per-tenant cost dashboards.',
        'AI customer-support platform achieving a 35% Redis semantic cache hit rate on FAQ queries, cutting LLM API spend by a third and p50 latency from 1.8s to 45ms.',
        'High-availability LLM gateway automatically failing over from a rate-limited frontier API to a self-hosted vLLM cluster within 500ms.',
      ],
      interviewQuestions: [
        {
          id: 'm17-c3-iq1',
          level: 'Beginner',
          question: 'Why should document ingestion (PDF parsing, chunking, embedding) run in a background worker queue like ARQ/Celery/SQS rather than directly inside the FastAPI HTTP upload endpoint?',
          directAnswer:
            'Ingestion is slow (seconds to minutes) and CPU/API intensive; running it synchronously inside an HTTP endpoint causes gateway timeouts, ties up API capacity, and loses progress on errors—whereas a durable queue returns 202 Accepted immediately and supports retries, backpressure, and independent worker scaling.',
          explanation:
            'API pods are optimized for low-latency async I/O (serving chat streams), while ingestion workers need high CPU/memory for OCR/PDF parsing and controlled concurrency so they don’t hit embedding API rate limits. Separating them prevents a burst of 500 PDF uploads from degrading live user chat latency.',
          realWorldContext:
            'Standard pattern across enterprise RAG systems: API writes file to S3, enqueues job to SQS/ARQ, and workers update Postgres job status as chunks are indexed.',
          followUps: [
            'How do you make ingestion worker retries idempotent so duplicate chunks aren’t created in the vector DB?',
            'What is a Dead-Letter Queue (DLQ) and when does an ingestion job land there?',
          ],
          commonMistakes: [
            'Using FastAPI BackgroundTasks for multi-minute ingestion jobs instead of a durable external queue.',
          ],
        },
        {
          id: 'm17-c3-iq2',
          level: 'Intermediate',
          question: 'What are the biggest security and accuracy risks of adding a Redis Semantic Cache to a RAG backend, and how do you mitigate them?',
          directAnswer:
            'The two biggest risks are cross-tenant/RBAC data leakage (serving Tenant A’s cached answer to Tenant B) and false-positive cache hits (returning an answer for a semantically similar but factually distinct question). Mitigate by strictly partitioning cache namespaces by tenant + permission group, using a high cosine threshold (>= 0.96), bypassing cache for multi-turn/personalized queries, and enforcing short TTLs.',
          explanation:
            'Embedding models often score "What is the refund policy for Enterprise?" and "What is the refund policy for Starter?" at >0.92 cosine similarity. A naive semantic cache returns the wrong policy! Combining strict tenant/ACL filtering, high thresholds (or a fast cross-encoder verification step), and explicit cache-bypass rules for user-specific intents keeps accuracy high.',
          realWorldContext:
            'Many teams start with an exact normalized cache (including retrieved chunk IDs in the key) first, and only enable semantic caching on public FAQ or static documentation routes.',
          followUps: [
            'How do you invalidate cached RAG answers when an underlying source document is updated or deleted?',
            'Why is including retrieved chunk_ids in an exact cache key useful?',
          ],
          commonMistakes: [
            'Using a single global Redis semantic cache across all users in a multi-tenant app.',
          ],
        },
        {
          id: 'm17-c3-iq3',
          level: 'Advanced',
          question: 'How do you design an LLM Provider Abstraction layer with retries, circuit breakers, and fallbacks for streaming responses?',
          directAnswer:
            'Define a unified async streaming Protocol that normalizes messages, deltas, and usage; apply exponential-backoff retries and fallback routing ONLY before the first token is emitted (TTFT phase), track sliding-window error rates per provider in a circuit breaker to fast-fail unhealthy providers, and handle mid-stream failures gracefully with a structured SSE error event.',
          explanation:
            'Once you have already streamed 40 tokens to the user from Provider A and the connection drops mid-sentence, you cannot silently switch to Provider B from scratch without corrupting the UI. Therefore, retries and automatic provider failover happen cleanly during the pre-first-token window (or by emitting an explicit reset event if the frontend supports it).',
          realWorldContext:
            'If OpenAI returns 503 or exceeds a 5-second TTFT timeout, the router trips/increments the circuit breaker and seamlessly streams from Anthropic or a self-hosted vLLM replica before the user notices.',
          followUps: [
            'How do you normalize differences in tool-calling schemas and system prompt placement across OpenAI, Anthropic, and Gemini?',
            'How do you prevent retry storms when an upstream LLM provider is experiencing an outage?',
          ],
          commonMistakes: [
            'Retrying without jitter or without a circuit breaker, amplifying an upstream outage into a retry storm.',
            'Retrying non-429/5xx errors like 400 Bad Request (context length exceeded).',
          ],
        },
        {
          id: 'm17-c3-iq4',
          level: 'Senior',
          question: 'Walk through how you would scale a FastAPI GenAI backend from 50 to 5,000 concurrent streaming users, covering bottlenecks in ASGI workers, Postgres, Redis, and upstream LLM quotas.',
          directAnswer:
            'Scale stateless FastAPI pods horizontally behind an HTTP/2 load balancer (with Gunicorn/Uvicorn workers tuned to 1–2 per vCPU using uvloop), put PgBouncer in front of PostgreSQL to prevent connection exhaustion, use Redis Cluster for atomic TPM rate limiting and caching, enforce backpressure/semaphores per upstream LLM provider with multi-region API keys or vLLM replicas, and decouple ingestion workers completely.',
          explanation:
            'At 5,000 concurrent SSE connections, the biggest hidden bottleneck is usually **PostgreSQL connection exhaustion** if a route holds an open DB transaction across a 15-second LLM stream! Rule #1 at scale: NEVER hold a Postgres connection open while awaiting an LLM stream—fetch history, release the connection back to the pool, stream from the LLM, then acquire a connection briefly in the finally block to persist the turn and usage ledger.',
          realWorldContext:
            'Holding an asyncpg connection open during a 10-second LLM stream means 500 concurrent users instantly exhaust a 500-connection Postgres pool—even though the DB is idle 99.9% of the time.',
          followUps: [
            'Why is holding a DB session open via Depends(get_db) dangerous on a StreamingResponse endpoint?',
            'How do you load-test a streaming SSE GenAI backend realistically without burning thousands of dollars on real LLM APIs?',
          ],
          commonMistakes: [
            'Injecting a scoped SQLAlchemy/asyncpg session via Depends(get_db) that stays checked out for the entire duration of an SSE StreamingResponse.',
            'Forgetting to set upstream httpx connection pool limits higher than concurrent stream count.',
          ],
        },
      ],
      quiz: [
        {
          id: 'm17-c3-q1',
          question: 'What is the most critical PostgreSQL anti-pattern to avoid on a FastAPI SSE streaming LLM endpoint at high concurrency?',
          options: [
            'Using UUID primary keys for conversations',
            'Holding an open database connection/transaction checked out for the entire duration of the LLM stream',
            'Storing citations in a JSONB column',
            'Recording prompt_tokens and completion_tokens in a usage ledger',
          ],
          correctIndex: 1,
          explanation:
            'Holding a DB connection open during a 10–20 second LLM stream rapidly exhausts the database connection pool; always release the connection before streaming and re-acquire briefly after.',
        },
        {
          id: 'm17-c3-q2',
          question: 'How does including the retrieved `chunk_ids` in a Redis exact cache key improve RAG correctness?',
          options: [
            'It compresses the LLM prompt by 50%',
            'It automatically invalidates stale cached answers whenever underlying indexed documents change and retrieve different chunks',
            'It allows sharing cached answers across different tenants',
            'It eliminates the need for embeddings',
          ],
          correctIndex: 1,
          explanation:
            'When a document is updated and re-indexed with new chunk IDs, the cache key changes automatically so users never receive outdated answers.',
        },
        {
          id: 'm17-c3-q3',
          question: 'How can you cut Time-to-First-Token (TTFT) before calling the LLM in a RAG chat endpoint?',
          options: [
            'Await vector retrieval, conversation history fetch, and input guardrails sequentially',
            'Run independent pre-LLM I/O calls concurrently using asyncio.gather()',
            'Switch from SSE to synchronous polling',
            'Disable connection pooling on httpx.AsyncClient',
          ],
          correctIndex: 1,
          explanation:
            'Running independent async I/O operations concurrently with asyncio.gather() reduces pre-LLM latency from the sum of latencies to the max of latencies.',
        },
      ],
      flashcards: [
        {
          id: 'm17-c3-fc1',
          front: 'Why must you NEVER hold a PostgreSQL connection open during an SSE LLM stream?',
          back: 'LLM streams last 5–30 seconds; holding a pooled DB connection open across the stream quickly exhausts the DB connection pool under moderate concurrency. Fetch -> release -> stream -> acquire -> persist.',
          tag: 'Scaling',
        },
        {
          id: 'm17-c3-fc2',
          front: 'When is it safe to automatically retry or fail over to a fallback LLM provider?',
          back: 'Before the first token is streamed to the client (TTFT phase), on transient errors (429/5xx/timeouts), guarded by exponential backoff with jitter and a circuit breaker.',
          tag: 'Resilience',
        },
        {
          id: 'm17-c3-fc3',
          front: 'How do you make background RAG document ingestion workers idempotent?',
          back: 'Generate deterministic chunk IDs (e.g., sha256(document_id + chunk_index)) and upsert into the vector DB so job retries overwrite cleanly instead of creating duplicate vectors.',
          tag: 'Ingestion',
        },
      ],
    },
  ],
};
