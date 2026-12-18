import type { Module } from '../../types/curriculum';

export const module12Langchain: Module = {
  id: 'm12-langchain',
  number: 12,
  slug: 'langchain-framework',
  title: 'LangChain Framework & LCEL',
  shortTitle: 'LangChain',
  description:
    'Master LangChain v0.3+ architecture, the Runnable protocol, LangChain Expression Language (LCEL), RAG pipelines, tool calling, structured outputs, LangSmith observability, and production resilience patterns.',
  phase: 'Agentic & Production AI',
  difficulty: 'Intermediate',
  estimatedHours: 7,
  prerequisites: ['Python Asyncio', 'LLM APIs & Prompting', 'Embeddings & RAG Fundamentals'],
  chapters: [
    {
      id: 'm12-c1',
      moduleId: 'm12-langchain',
      number: '12.1',
      title: 'LangChain Architecture, Models, Prompts & LCEL',
      subtitle: 'Deconstructing the modular package ecosystem, the Runnable protocol, pipe composition, and streaming execution',
      difficulty: 'Intermediate',
      estimatedMinutes: 75,
      prerequisites: ['Python Typing & Decorators', 'OpenAI / Anthropic SDK Basics'],
      topicsCovered: [
        'LangChain Modular Architecture (langchain-core, partner packages, langchain-community)',
        'Chat Models vs Legacy LLMs & Unified Message Abstractions',
        'ChatPromptTemplate, MessagesPlaceholder & Partial Prompting',
        'Output Parsers (StrOutputParser, JsonOutputParser, PydanticOutputParser)',
        'The Runnable Interface (invoke, batch, stream, ainvoke, astream, astream_events)',
        'LCEL Pipe Syntax (|) & Coercion Rules',
        'RunnableParallel, RunnablePassthrough & RunnableLambda',
        'When to Use LangChain vs Raw Provider SDKs',
      ],
      content: `## 1. LangChain Modular Architecture

Early versions of LangChain shipped as a single monolithic package with heavy transitive dependencies and opaque \`LLMChain\` abstractions. Modern LangChain (v0.3+) is split into a layered, composable architecture designed for production stability:

\`\`\`mermaid
flowchart TB
    subgraph App["Application Layer"]
        LG["langgraph (Stateful Orchestration)"]
        LC["langchain (Chains & Cognitive Architectures)"]
    end
    subgraph Core["Foundation Layer"]
        CORE["langchain-core (Runnable Protocol, Prompts, Messages, Parsers)"]
    end
    subgraph Integrations["Integration Layer"]
        P1["langchain-openai"]
        P2["langchain-anthropic"]
        P3["langchain-google-genai"]
        COMM["langchain-community (3rd-party Loaders & Stores)"]
    end
    subgraph Ops["Observability & Deployment"]
        LS["LangSmith (Tracing, Evals, Prompt Hub)"]
    end

    LG --> CORE
    LC --> CORE
    P1 --> CORE
    P2 --> CORE
    P3 --> CORE
    COMM --> CORE
    CORE -. "OTel / Callbacks" .-> LS
\`\`\`

| Package | Responsibility | Production Guidance |
| :--- | :--- | :--- |
| \`langchain-core\` | Base abstractions: \`Runnable\`, \`BaseChatModel\`, \`BaseMessage\`, \`ChatPromptTemplate\`, \`Document\`, \`BaseRetriever\`. Zero heavy dependencies. | Safe to depend on directly for clean interfaces. |
| \`langchain-<provider>\` | Dedicated, versioned partner packages (\`langchain-openai\`, \`langchain-anthropic\`, \`langchain-postgres\`). | Always prefer partner packages over \`langchain-community\`. |
| \`langchain\` | Higher-level chains, retrieval helpers, and legacy compatibility. | Use selectively; prefer LCEL or LangGraph directly. |
| \`langchain-community\` | Hundreds of community-maintained loaders, vector stores, and tools. | Audit before production; dependency stability varies. |
| \`langsmith\` | Tracing, dataset evaluation, latency/cost analytics, prompt versioning. | Can be used independently even with raw OpenAI/Anthropic SDKs. |

---

## 2. Chat Models, Messages & Prompt Templates

Modern LLMs operate on structured message arrays rather than flat strings. \`langchain-core\` normalizes provider-specific schemas into typed message objects:

- \`SystemMessage\`: High-priority instructions and behavioral constraints.
- \`HumanMessage\`: End-user input (supports multimodal content blocks: text, image URLs, base64).
- \`AIMessage\`: Model response, including \`tool_calls\`, \`usage_metadata\`, and \`response_metadata\`.
- \`ToolMessage\`: Output returned from executing a tool, correlated via \`tool_call_id\`.

\`ChatPromptTemplate\` compiles parameterized templates into a \`ChatPromptValue\` (a list of messages). \`MessagesPlaceholder\` injects dynamic message lists such as conversation history or agent scratchpads.

\`\`\`python
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.messages import HumanMessage, AIMessage
from langchain_openai import ChatOpenAI

prompt = ChatPromptTemplate.from_messages([
    ("system", "You are a senior {domain} engineer. Be concise and cite trade-offs."),
    MessagesPlaceholder(variable_name="history", optional=True),
    ("human", "{question}"),
])

# Partialing fixes variables ahead of time (useful for injecting dynamic dates or configs)
db_prompt = prompt.partial(domain="distributed databases")

llm = ChatOpenAI(
    model="gpt-4o-mini",
    temperature=0.0,
    max_retries=2,
    timeout=30.0,
)

formatted = db_prompt.invoke({
    "history": [
        HumanMessage(content="What is MVCC?"),
        AIMessage(content="Multi-Version Concurrency Control lets readers see consistent snapshots without blocking writers."),
    ],
    "question": "How does PostgreSQL implement vacuuming for MVCC?",
})
print(f"Compiled {len(formatted.to_messages())} messages")
\`\`\`

---

## 3. The Runnable Protocol & LCEL

Every core component in LangChain—prompts, models, retrievers, output parsers, and custom functions—implements the \`Runnable[Input, Output]\` interface. This uniform contract provides synchronous, batch, streaming, and async execution out of the box:

| Method | Execution Mode | Behavior |
| :--- | :--- | :--- |
| \`invoke(input, config)\` | Sync single | Executes the runnable on one input and returns the final output. |
| \`batch(inputs, config)\` | Sync parallel | Runs inputs concurrently via thread pool (respecting \`max_concurrency\`). |
| \`stream(input, config)\` | Sync streaming | Yields output chunks progressively as upstream components emit tokens. |
| \`ainvoke(input, config)\` | Async single | Non-blocking \`await\` execution for FastAPI / asyncio services. |
| \`abatch(inputs, config)\` | Async parallel | Concurrent \`asyncio.gather\` execution with semaphore concurrency control. |
| \`astream(input, config)\` | Async streaming | Async generator yielding chunks for Server-Sent Events (SSE) / WebSockets. |
| \`astream_events(input, version="v2")\` | Async event stream | Emits granular lifecycle events (\`on_chain_start\`, \`on_chat_model_stream\`, \`on_tool_end\`) for UI progress indicators. |

### LCEL Pipe Composition (\`|\`)

LangChain Expression Language (LCEL) overloads Python's \`|\` operator (\`__or__\`) to construct a \`RunnableSequence\`. When you write \`a | b | c\`, LangChain automatically coerces:
- Plain Python callables into \`RunnableLambda\`
- Python dictionaries of runnables into \`RunnableParallel\`

\`\`\`python
import asyncio
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.runnables import (
    RunnableLambda,
    RunnableParallel,
    RunnablePassthrough,
)
from langchain_openai import ChatOpenAI

llm = ChatOpenAI(model="gpt-4o-mini", temperature=0.2)
parser = StrOutputParser()

# Two independent branches executed concurrently via RunnableParallel
pros_chain = (
    ChatPromptTemplate.from_template("List 3 technical pros of {topic} in bullet points.")
    | llm
    | parser
)
cons_chain = (
    ChatPromptTemplate.from_template("List 3 technical cons of {topic} in bullet points.")
    | llm
    | parser
)

# Synthesis prompt consumes outputs from both parallel branches + original topic
synthesis_prompt = ChatPromptTemplate.from_template(
    "Topic: {topic}\\n\\nPros:\\n{pros}\\n\\nCons:\\n{cons}\\n\\n"
    "Write a 2-sentence architectural recommendation."
)

def normalize_topic(payload: dict) -> dict:
    return {"topic": payload["topic"].strip().title()}

# Full LCEL DAG: normalize -> fan-out (parallel) -> synthesize
analysis_chain = (
    RunnableLambda(normalize_topic)
    | RunnableParallel(
        topic=RunnablePassthrough() | RunnableLambda(lambda x: x["topic"]),
        pros=pros_chain,
        cons=cons_chain,
    )
    | synthesis_prompt
    | llm
    | parser
)

async def main() -> None:
    # True end-to-end async token streaming
    async for chunk in analysis_chain.astream({"topic": "  microservices vs modular monolith  "}):
        print(chunk, end="", flush=True)
    print()

if __name__ == "__main__":
    asyncio.run(main())
\`\`\`

### Using \`RunnablePassthrough.assign()\`

\`RunnablePassthrough.assign(key=runnable)\` is the idiomatic way to enrich a dictionary payload while preserving all existing keys—critical for RAG chains where you need both \`question\` and newly fetched \`context\` downstream.

\`\`\`python
from langchain_core.runnables import RunnablePassthrough

# Adds "word_count" to the dict without dropping "text"
enrich = RunnablePassthrough.assign(
    word_count=lambda x: len(x["text"].split())
)
print(enrich.invoke({"text": "LangChain Runnable composition"}))
# {'text': 'LangChain Runnable composition', 'word_count': 3}
\`\`\`

---

## 4. When to Use LangChain vs Raw Provider SDKs

Engineering maturity means knowing when *not* to add an abstraction layer.

| Dimension | Raw Provider SDK (\`openai\`, \`anthropic\`) | LangChain / LCEL |
| :--- | :--- | :--- |
| **Single-provider simple call** | Ideal: minimal overhead, transparent stack traces, instant access to beta features (e.g., prompt caching headers, reasoning tokens). | Overkill if you only wrap one prompt and one model call. |
| **Multi-provider portability** | Requires writing your own adapter layer for message formats, tool schemas, and streaming deltas. | Strong fit: swap \`ChatOpenAI\` with \`ChatAnthropic\` or \`ChatVertexAI\` via a single \`BaseChatModel\` interface. |
| **Streaming & Async pipelines** | Manual \`asyncio.gather\` and generator wiring. | Built-in \`abatch\`, \`astream\`, and \`astream_events\` across composite pipelines. |
| **Debugging & Stack Traces** | Clean, shallow Python tracebacks. | Deeper LCEL stack traces; practically requires LangSmith or OpenTelemetry to inspect intermediate payloads. |
| **Complex Cyclic Workflows** | Manual state machines. | Do **not** force loops into LCEL—use **LangGraph** instead. |

**Rule of Thumb**: Use raw SDKs for thin, latency-critical single-model wrappers. Use \`langchain-core\` + partner packages when you need provider portability, standardized tool/structured-output interfaces, or seamless integration with LangGraph and LangSmith.`,
      keyConcepts: [
        'Modular LangChain architecture separates lightweight langchain-core from partner and community packages.',
        'The Runnable protocol standardizes invoke, batch, stream, ainvoke, abatch, astream, and astream_events.',
        'LCEL uses the | operator to build RunnableSequence and coerces dicts to RunnableParallel and callables to RunnableLambda.',
        'RunnablePassthrough.assign() enriches dictionary state in-place without losing upstream keys.',
        'Use raw SDKs for thin single-provider calls; use LangChain for multi-provider portability and composable streaming pipelines.',
      ],
      quickRevision: [
        'langchain-core holds Runnable, PromptTemplate, BaseChatModel, and OutputParser with minimal dependencies.',
        'ChatPromptTemplate + MessagesPlaceholder dynamically injects chat history lists.',
        'RunnableParallel fans out branches concurrently (thread pool for sync, asyncio.gather for async).',
        'astream_events(version="v2") exposes token-level and step-level lifecycle events for UI streaming.',
        'Never force complex loops or branching state machines into LCEL; graduate to LangGraph.',
      ],
      commonMistakes: [
        'Importing legacy LLMChain or langchain.llms instead of langchain-core + partner ChatModel packages.',
        'Blocking the asyncio event loop by wrapping synchronous HTTP calls inside RunnableLambda and invoking astream().',
        'Over-nesting opaque LCEL pipe expressions where a clean Python async function would be far easier to read and debug.',
        'Forgetting that RunnableLambda breaks true token-by-token streaming unless it is a generator function (yield).',
      ],
      realWorldApplications: [
        'Multi-provider enterprise AI gateways that fail over from OpenAI to Anthropic without changing downstream application code.',
        'Streaming FastAPI SSE endpoints using chain.astream_events(version="v2") to render real-time progress and tokens in React UIs.',
        'Parallel document analysis pipelines running sentiment, entity extraction, and summarization concurrently via RunnableParallel.',
      ],
      interviewQuestions: [
        {
          id: 'm12-c1-iq1',
          level: 'Beginner',
          question: 'What is the Runnable protocol in LangChain, and why did LCEL replace legacy LLMChain?',
          directAnswer:
            'The Runnable protocol is a unified interface implemented by all core LangChain components that exposes invoke, batch, stream, and their async counterparts. LCEL replaced LLMChain because LLMChain was a rigid, inheritance-heavy wrapper that lacked native streaming, async batching, and clean composition.',
          explanation:
            'Legacy chains relied on string-keyed dictionary inheritance and verbose subclassing. By standardizing every prompt, model, retriever, and parser around Runnable[Input, Output], LCEL allows declarative composition via the pipe operator (|) while automatically inheriting parallel batching, token-level streaming, retries, fallbacks, and LangSmith tracing.',
          codeExample: `from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import StrOutputParser
from langchain_openai import ChatOpenAI

chain = ChatPromptTemplate.from_template("Explain {concept} in one sentence.") | ChatOpenAI(model="gpt-4o-mini") | StrOutputParser()
print(chain.invoke({"concept": "backpressure"}))`,
          codeLanguage: 'python',
          realWorldContext:
            'Production teams migrating from LangChain 0.1 to 0.3 eliminated hundreds of lines of custom async streaming boilerplate by moving from LLMChain to LCEL.',
          followUps: [
            'How does LCEL coerce a Python dictionary or lambda placed in a pipe chain?',
            'What happens to streaming if an intermediate RunnableLambda does not yield?',
          ],
          commonMistakes: [
            'Claiming LCEL is a separate programming language rather than Python operator overloading on Runnable objects.',
            'Ignoring async execution benefits (ainvoke/astream) when comparing LCEL to legacy chains.',
          ],
        },
        {
          id: 'm12-c1-iq2',
          level: 'Intermediate',
          question: 'How does RunnableParallel execute branches, and how does it differ from RunnablePassthrough.assign()?',
          directAnswer:
            'RunnableParallel executes multiple named branches concurrently on the same input and returns a dictionary containing only the keys defined in the parallel block. RunnablePassthrough.assign() also executes branches concurrently, but merges their outputs into a copy of the original input dictionary so existing keys are preserved.',
          explanation:
            'Under the hood, RunnableParallel uses a ThreadPoolExecutor during synchronous invoke() calls and asyncio.gather() during ainvoke(). When building RAG or multi-step pipelines, dropping the original user question is a common bug; RunnablePassthrough.assign(context=retriever) avoids this by retaining all incoming keys while attaching newly computed fields.',
          codeExample: `from langchain_core.runnables import RunnablePassthrough

pipeline = RunnablePassthrough.assign(
    length=lambda d: len(d["query"]),
    upper=lambda d: d["query"].upper(),
)
# Output preserves "query" alongside "length" and "upper"
res = pipeline.invoke({"query": "lcel"})`,
          codeLanguage: 'python',
          realWorldContext:
            'In RAG pipelines, RunnablePassthrough.assign() lets you fetch retrieved documents, keep the original query and user_id, and return both the final answer and source citations.',
          followUps: [
            'How do you cap concurrency when calling abatch() on a chain containing RunnableParallel?',
            'What happens if one branch inside RunnableParallel raises an exception?',
          ],
          commonMistakes: [
            'Assuming RunnableParallel runs sequentially in dictionary key order.',
            'Forgetting that RunnablePassthrough.assign() requires the input to be a dictionary (Mapping).',
          ],
        },
        {
          id: 'm12-c1-iq3',
          level: 'Advanced',
          question: 'How does streaming work through an LCEL pipeline, and what breaks end-to-end token streaming?',
          directAnswer:
            'Streaming works by propagating an iterator (or async generator) of chunks from upstream to downstream runnables via transform() / atransform(). Any non-streaming blocking step placed after the LLM—such as a plain RunnableLambda or a parser that buffers the full output—breaks end-to-end streaming.',
          explanation:
            'When you call chain.astream(), LangChain pipes chunks through each Runnable. ChatPromptTemplate emits one full message list, the ChatModel streams AIMessageChunk objects token by token, and StrOutputParser transforms each chunk into a string delta immediately. However, if you insert a regular Python function after the model, RunnableLambda must exhaust the upstream stream before calling your function unless you write a generator function taking an Iterator/AsyncIterator and yielding chunks.',
          codeExample: `from typing import AsyncIterator
from langchain_core.runnables import RunnableGenerator

async def uppercase_stream(chunks: AsyncIterator[str]) -> AsyncIterator[str]:
    async for chunk in chunks:
        yield chunk.upper()

streaming_transform = RunnableGenerator(uppercase_stream)`,
          codeLanguage: 'python',
          realWorldContext:
            'Chatbots often appear frozen for 5+ seconds despite using .astream() because a developer appended a custom post-processing lambda that buffered the entire response.',
          followUps: [
            'When would you choose astream_events(version="v2") over astream()?',
            'Can JsonOutputParser stream partial JSON objects before the LLM finishes?',
          ],
          commonMistakes: [
            'Thinking calling .astream() automatically makes every custom Python function stream.',
            'Using synchronous generators inside an async FastAPI route, blocking the event loop.',
          ],
        },
        {
          id: 'm12-c1-iq4',
          level: 'Senior',
          question: 'As a staff engineer, when would you reject LangChain in favor of raw provider SDKs, and when would you adopt it?',
          directAnswer:
            'Reject LangChain when building a thin, single-provider, latency-sensitive service where direct SDK control and shallow stack traces matter most. Adopt langchain-core and partner packages when you require multi-provider abstraction, standardized tool/structured-output schemas across vendors, or tight integration with LangGraph and LangSmith.',
          explanation:
            'Abstractions carry cognitive and debugging tax. Raw SDKs (OpenAI, Anthropic) expose day-zero features like prompt caching headers, reasoning effort parameters, and exact token accounting without waiting for wrapper updates. Conversely, enterprises running multi-model routing (e.g., Gemini Flash for triage, Claude Sonnet for synthesis, GPT-4o for fallback) would otherwise rebuild a brittle internal wrapper that duplicates langchain-core.',
          realWorldContext:
            'Many high-scale startups use raw OpenAI/Anthropic SDKs for single-turn extraction microservices, while adopting LangGraph + langchain-core for stateful multi-step agent platforms.',
          followUps: [
            'How can you get LangSmith observability without adopting LangChain runnables?',
            'What architectural boundary would you draw so your business logic is not coupled to LangChain types?',
          ],
          commonMistakes: [
            'Giving an ideological "always use LangChain" or "never use LangChain" answer instead of evaluating trade-offs.',
            'Ignoring the distinction between lightweight langchain-core and heavyweight langchain-community.',
          ],
        },
      ],
      quiz: [
        {
          id: 'm12-c1-q1',
          question: 'Which LangChain package contains the core Runnable protocol, BaseChatModel, and ChatPromptTemplate with minimal dependencies?',
          options: [
            'langchain-community',
            'langchain-core',
            'langchain-experimental',
            'langchain-openai',
          ],
          correctIndex: 1,
          explanation:
            'langchain-core defines the base abstractions (Runnable, prompts, messages, parsers) with zero heavy third-party integration dependencies.',
        },
        {
          id: 'm12-c1-q2',
          question: 'What is the primary purpose of RunnablePassthrough.assign(context=retriever) in an LCEL pipeline?',
          options: [
            'To replace the input dictionary with only the context key',
            'To run the retriever synchronously and disable streaming',
            'To add the computed context key to the existing input dictionary while preserving all upstream keys',
            'To cache retriever results permanently in memory',
          ],
          correctIndex: 2,
          explanation:
            'RunnablePassthrough.assign() merges newly computed branch outputs into a copy of the incoming dict, preserving keys like question or user_id.',
        },
        {
          id: 'm12-c1-q3',
          question: 'Which method on a Runnable emits granular lifecycle events (such as on_chat_model_stream and on_tool_start) for building rich streaming UIs?',
          options: [
            'astream_events(input, version="v2")',
            'abatch(inputs)',
            'invoke(input)',
            'with_config(tags=[...])',
          ],
          correctIndex: 0,
          explanation:
            'astream_events(version="v2") yields structured event dictionaries for every nested component lifecycle stage, enabling real-time UI progress and token streaming.',
        },
      ],
      flashcards: [
        {
          id: 'm12-c1-fc1',
          front: 'What does the | operator create in LCEL?',
          back: 'A RunnableSequence that pipes the output of the left Runnable into the input of the right Runnable, auto-coercing callables to RunnableLambda and dicts to RunnableParallel.',
          tag: 'LCEL',
        },
        {
          id: 'm12-c1-fc2',
          front: 'What is MessagesPlaceholder used for in ChatPromptTemplate?',
          back: 'Dynamically injecting a variable-length list of BaseMessage objects (such as conversation history or tool scratchpads) into a specific position in the prompt.',
          tag: 'Prompts',
        },
        {
          id: 'm12-c1-fc3',
          front: 'How do you preserve streaming when writing a custom transformation step after an LLM?',
          back: 'Use RunnableGenerator with a generator function (or async generator) that consumes an Iterator/AsyncIterator of chunks and yields transformed chunks incrementally.',
          tag: 'Streaming',
        },
      ],
    },
    {
      id: 'm12-c2',
      moduleId: 'm12-langchain',
      number: '12.2',
      title: 'Document Loaders, Retrievers, Memory & Tool Calling',
      subtitle: 'Building end-to-end RAG pipelines, structured extraction with Pydantic, tool binding, and session-scoped conversation history',
      difficulty: 'Intermediate',
      estimatedMinutes: 80,
      prerequisites: ['12.1 LangChain Architecture, Models, Prompts & LCEL', 'Vector Databases & Embeddings'],
      topicsCovered: [
        'Document Schema & Document Loaders (PDF, Web, Markdown, Custom BaseLoader)',
        'Text Splitters (RecursiveCharacterTextSplitter, Token & Semantic Splitting)',
        'Embeddings, Vector Stores & BaseRetriever Interface',
        'Advanced Retrievers (MMR, MultiQueryRetriever, EnsembleRetriever, Contextual Compression)',
        'Tool Calling (@tool, Pydantic args_schema, bind_tools & ToolMessage loop)',
        'Guaranteed Schemas with .with_structured_output()',
        'Conversation History & RunnableWithMessageHistory',
      ],
      content: `## 1. Ingestion Pipeline: Loaders, Splitters & Vector Stores

Every LangChain ingestion pipeline normalizes heterogeneous data sources into a standard \`Document(page_content: str, metadata: dict)\` object. Clean metadata (\`source\`, \`page\`, \`tenant_id\`, \`updated_at\`) is essential for citation rendering, RBAC filtering, and incremental re-indexing.

\`\`\`mermaid
flowchart LR
    RAW["Raw Sources (PDF, HTML, S3, DB)"] --> LOAD["Document Loader (lazy_load)"]
    LOAD --> SPLIT["Text Splitter (Chunk + Overlap)"]
    SPLIT --> EMB["Embeddings Model"]
    EMB --> VS["Vector Store (Qdrant / pgvector / FAISS)"]
    VS --> RET["BaseRetriever (as_retriever)"]
    RET --> LCEL["LCEL RAG Chain"]
\`\`\`

### Choosing the Right Text Splitter

| Splitter | Mechanism | Best Use Case |
| :--- | :--- | :--- |
| \`RecursiveCharacterTextSplitter\` | Splits hierarchically on \`["\\n\\n", "\\n", " ", ""]\` until chunks fit \`chunk_size\`. | Default general-purpose prose & technical docs. |
| \`MarkdownHeaderTextSplitter\` | Splits by \`#\`, \`##\`, \`###\` headers and attaches header hierarchy to \`metadata\`. | Knowledge bases, wikis, RFCs, READMEs. |
| \`RecursiveCharacterTextSplitter.from_language()\` | Uses language-aware separators (classes, functions, blocks). | Source code indexing (Python, TS, Go, Java). |
| \`SemanticChunker\` | Groups adjacent sentences until embedding cosine distance exceeds a threshold. | Long unstructured transcripts where topic shifts lack formatting. |

### Complete LCEL RAG Pipeline with Metadata & MMR Retrieval

\`\`\`python
from langchain_core.documents import Document
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.runnables import RunnablePassthrough
from langchain_openai import ChatOpenAI, OpenAIEmbeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_community.vectorstores import FAISS

# 1. Load & chunk documents (always preserve rich metadata)
raw_docs = [
    Document(
        page_content=(
            "PostgreSQL pgvector supports HNSW and IVFFlat indexes. "
            "HNSW provides superior query recall and latency without a training step, "
            "at the cost of higher memory usage and slower index builds."
        ),
        metadata={"source": "db-handbook.md", "section": "pgvector", "tenant": "acme"},
    ),
    Document(
        page_content=(
            "Hybrid search combines dense vector similarity with sparse BM25 lexical matching "
            "using Reciprocal Rank Fusion (RRF) to capture exact identifiers and semantic intent."
        ),
        metadata={"source": "rag-guide.md", "section": "hybrid-search", "tenant": "acme"},
    ),
]

splitter = RecursiveCharacterTextSplitter(chunk_size=300, chunk_overlap=40)
chunks = splitter.split_documents(raw_docs)

# 2. Index into Vector Store & expose as BaseRetriever with MMR diversity
embeddings = OpenAIEmbeddings(model="text-embedding-3-small")
vectorstore = FAISS.from_documents(chunks, embeddings)

retriever = vectorstore.as_retriever(
    search_type="mmr",
    search_kwargs={"k": 4, "fetch_k": 12, "lambda_mult": 0.7},
)

def format_docs(docs: list[Document]) -> str:
    return "\\n\\n".join(
        f"[{d.metadata.get('source', 'unknown')}] {d.page_content}" for d in docs
    )

# 3. Compose RAG chain preserving retrieved docs for citations
rag_prompt = ChatPromptTemplate.from_messages([
    ("system", "Answer strictly from the context below. Cite [source] inline. If unknown, say so.\\n\\nContext:\\n{context}"),
    ("human", "{question}"),
])

llm = ChatOpenAI(model="gpt-4o-mini", temperature=0.0)

rag_chain = (
    RunnablePassthrough.assign(docs=lambda x: retriever.invoke(x["question"]))
    | RunnablePassthrough.assign(context=lambda x: format_docs(x["docs"]))
    | RunnablePassthrough.assign(answer=rag_prompt | llm | StrOutputParser())
)

result = rag_chain.invoke({"question": "What are the trade-offs of HNSW in pgvector?"})
print("Answer:", result["answer"])
print("Sources:", [d.metadata["source"] for d in result["docs"]])
\`\`\`

---

## 2. Structured Outputs with \`.with_structured_output()\`

Historically, developers appended JSON formatting instructions to prompts and parsed raw text with \`PydanticOutputParser\`. This failed frequently on malformed JSON or markdown fences.

Modern LangChain uses \`llm.with_structured_output(Schema)\`, which leverages native provider **Structured Outputs** (constrained decoding / JSON Schema) or **Tool Calling** under the hood:

\`\`\`python
from typing import Literal
from pydantic import BaseModel, Field
from langchain_openai import ChatOpenAI

class SupportTicketTriage(BaseModel):
    category: Literal["billing", "infrastructure", "security", "feature_request"]
    severity: Literal["p0", "p1", "p2", "p3"]
    summary: str = Field(description="One-sentence engineering summary of the issue.")
    requires_human_escalation: bool = Field(
        description="True if security incident, data loss, or billing dispute > $1000."
    )

llm = ChatOpenAI(model="gpt-4o-mini", temperature=0.0)
structured_llm = llm.with_structured_output(
    SupportTicketTriage,
    method="json_schema",  # Uses strict constrained decoding on supported OpenAI models
    strict=True,
)

triage: SupportTicketTriage = structured_llm.invoke(
    "Production API is returning 503 after our TLS certificate expired 10 minutes ago."
)
print(triage.model_dump())
\`\`\`

> **Production Tip**: Pass \`include_raw=True\` to \`.with_structured_output()\` when you need both the validated Pydantic object *and* the raw \`AIMessage\` (to inspect \`usage_metadata\` token counts or catch \`parsing_error\` cleanly).

---

## 3. Tool Calling & Execution Loop

LangChain's \`@tool\` decorator turns a Python function (with type hints and docstring or an explicit Pydantic \`args_schema\`) into a \`StructuredTool\`. Calling \`llm.bind_tools(tools)\` attaches the JSON schemas to every model invocation without executing tools automatically—giving your application full control over validation, authorization, and execution.

\`\`\`python
from pydantic import BaseModel, Field
from langchain_core.messages import HumanMessage, ToolMessage
from langchain_core.tools import tool
from langchain_openai import ChatOpenAI

class InventoryLookupInput(BaseModel):
    sku: str = Field(description="Product SKU identifier, e.g. GPU-H100-80GB")
    warehouse: str = Field(default="us-east", description="Warehouse region code")

@tool("check_inventory", args_schema=InventoryLookupInput)
def check_inventory(sku: str, warehouse: str = "us-east") -> dict:
    """Check real-time stock count for a hardware SKU in a given warehouse."""
    mock_db = {("GPU-H100-80GB", "us-east"): 14, ("GPU-H100-80GB", "eu-west"): 0}
    return {"sku": sku, "warehouse": warehouse, "available": mock_db.get((sku, warehouse), 0)}

tools = [check_inventory]
tool_map = {t.name: t for t in tools}

llm_with_tools = ChatOpenAI(model="gpt-4o-mini", temperature=0.0).bind_tools(tools)

messages = [HumanMessage(content="How many GPU-H100-80GB units are in stock in us-east?")]
ai_msg = llm_with_tools.invoke(messages)
messages.append(ai_msg)

# Execute every requested tool call and append correlated ToolMessage
for call in ai_msg.tool_calls:
    tool_result = tool_map[call["name"]].invoke(call["args"])
    messages.append(ToolMessage(content=str(tool_result), tool_call_id=call["id"]))

final_response = llm_with_tools.invoke(messages)
print(final_response.content)
\`\`\`

---

## 4. Conversation History & Memory Management

Legacy \`ConversationBufferMemory\` and \`ConversationSummaryMemory\` are deprecated in favor of stateless chains wrapped with external session stores (\`RunnableWithMessageHistory\`) or LangGraph checkpointers (covered in Module 13).

For simple chatbots without complex agent loops, \`RunnableWithMessageHistory\` injects and persists per-session message histories using \`configurable={"session_id": ...}\`:

\`\`\`python
from langchain_core.chat_history import BaseChatMessageHistory, InMemoryChatMessageHistory
from langchain_core.messages import trim_messages
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.runnables.history import RunnableWithMessageHistory
from langchain_openai import ChatOpenAI

# In production, replace with RedisChatMessageHistory or PostgresChatMessageHistory
session_store: dict[str, InMemoryChatMessageHistory] = {}

def get_session_history(session_id: str) -> BaseChatMessageHistory:
    if session_id not in session_store:
        session_store[session_id] = InMemoryChatMessageHistory()
    return session_store[session_id]

llm = ChatOpenAI(model="gpt-4o-mini", temperature=0.0)

# Prevent context-window overflow by trimming older turns while keeping system prompt
trimmer = trim_messages(
    max_tokens=2000,
    strategy="last",
    token_counter=llm,
    include_system=True,
    allow_partial=False,
    start_on="human",
)

prompt = ChatPromptTemplate.from_messages([
    ("system", "You are a helpful cloud architect."),
    MessagesPlaceholder(variable_name="history"),
    ("human", "{input}"),
])

chat_chain = prompt | trimmer | llm

conversational_chain = RunnableWithMessageHistory(
    chat_chain,
    get_session_history,
    input_messages_key="input",
    history_messages_key="history",
)

cfg = {"configurable": {"session_id": "user-42-thread-1"}}
conversational_chain.invoke({"input": "We run Kubernetes on EKS."}, config=cfg)
reply = conversational_chain.invoke({"input": "What managed platform did I say we use?"}, config=cfg)
print(reply.content)
\`\`\`

| Memory Strategy | Mechanism | Trade-off |
| :--- | :--- | :--- |
| **Sliding Window (\`trim_messages\`)** | Keeps last $N$ tokens/messages; always preserves \`SystemMessage\`. | Fast, zero extra LLM calls; loses early facts once evicted. |
| **Rolling Summary** | Periodically summarizes evicted turns into a compact system block. | Preserves long-range context; adds latency and summary drift risk. |
| **Episodic / Vector Memory** | Embeds past conversations and retrieves relevant turns per query. | Scales indefinitely; introduces retrieval latency and irrelevant recall risk. |`,
      keyConcepts: [
        'Every loader emits Document(page_content, metadata); rich metadata enables citations and RBAC filtering.',
        'MMR retrieval balances relevance with diversity to avoid feeding near-duplicate chunks to the LLM.',
        '.with_structured_output() uses native JSON Schema or tool calling for reliable Pydantic extraction.',
        'bind_tools() attaches tool schemas without executing them, keeping authorization and error handling in your code.',
        'Use trim_messages() with external session stores (Redis/Postgres) instead of deprecated in-memory legacy classes.',
      ],
      quickRevision: [
        'Use lazy_load() on Document Loaders to stream large corpora without blowing up RAM.',
        'RecursiveCharacterTextSplitter is the default splitter; use MarkdownHeaderTextSplitter for structured docs.',
        'Pass include_raw=True to with_structured_output() to capture token usage and parsing errors.',
        'Always match ToolMessage(tool_call_id=call["id"]) to every AIMessage.tool_calls entry.',
        'Set start_on="human" in trim_messages() so you never orphan a ToolMessage without its preceding AIMessage.',
      ],
      commonMistakes: [
        'Calling .load() instead of .lazy_load() on thousands of PDFs, causing OOM crashes in ingestion workers.',
        'Trimming conversation history mid-tool-call, leaving an orphaned ToolMessage that triggers an OpenAI 400 Bad Request error.',
        'Using PydanticOutputParser with prompt instructions instead of native .with_structured_output().',
        'Storing InMemoryChatMessageHistory in a multi-worker FastAPI deployment where requests hit different processes.',
      ],
      realWorldApplications: [
        'Enterprise RAG search engines using metadata filters (tenant_id, role) inside vectorstore.as_retriever(search_kwargs={"filter": ...}).',
        'Automated support ticket triage and invoice extraction pipelines using strict JSON Schema structured outputs.',
        'Multi-turn customer support assistants backed by RedisChatMessageHistory and token-budgeted trim_messages.',
      ],
      interviewQuestions: [
        {
          id: 'm12-c2-iq1',
          level: 'Beginner',
          question: 'What is the difference between .load() and .lazy_load() on a LangChain Document Loader?',
          directAnswer:
            '.load() eagerly reads all documents into a Python list in memory at once, whereas .lazy_load() returns a generator that yields Document objects one by one.',
          explanation:
            'In production ingestion jobs processing gigabytes of PDFs, S3 buckets, or database rows, .load() can exhaust worker RAM before chunking even begins. .lazy_load() streams documents lazily so you can chunk, embed, and upsert in bounded batches.',
          codeExample: `from langchain_community.document_loaders import TextLoader

loader = TextLoader("large_corpus.txt")
for doc in loader.lazy_load():
    # Process and batch-upsert incrementally
    process_document(doc)`,
          codeLanguage: 'python',
          realWorldContext:
            'Airflow and Celery ingestion pipelines rely on lazy_load() with fixed-size batch buffers (e.g., 100 chunks per embedding API call) to keep container memory flat.',
          followUps: [
            'How do you handle duplicate documents during incremental re-indexing?',
            'What metadata fields should every production Document include?',
          ],
          commonMistakes: [
            'Calling list(loader.lazy_load()), which defeats the memory benefit of lazy loading.',
            'Ignoring encoding errors or malformed PDFs inside a batch ingestion loop.',
          ],
        },
        {
          id: 'm12-c2-iq2',
          level: 'Intermediate',
          question: 'Why is .with_structured_output() preferred over PydanticOutputParser in modern LangChain?',
          directAnswer:
            '.with_structured_output() delegates schema enforcement to the LLM provider via native structured outputs (constrained decoding) or tool calling, whereas PydanticOutputParser only injects text formatting instructions into the prompt and parses raw text afterward.',
          explanation:
            'Prompt-based JSON formatting wastes input tokens on verbose schema instructions and still fails when the model wraps JSON in markdown fences or hallucinates extra prose. Native structured outputs (method="json_schema", strict=True) constrain token sampling at the logit level so invalid JSON cannot be generated.',
          codeExample: `from pydantic import BaseModel
from langchain_openai import ChatOpenAI

class Entity(BaseModel):
    name: str
    role: str

extractor = ChatOpenAI(model="gpt-4o-mini").with_structured_output(Entity, method="json_schema", strict=True)
entity = extractor.invoke("Ada Lovelace was the first computer programmer.")`,
          codeLanguage: 'python',
          realWorldContext:
            'Data extraction pipelines processing 500k documents/day saw JSON parse failure rates drop from ~3.5% with PydanticOutputParser to <0.01% with strict structured outputs.',
          followUps: [
            'How do you retrieve token usage metadata when using .with_structured_output()?',
            'What Pydantic features (e.g., optional defaults, recursive models) have limitations under strict JSON Schema mode?',
          ],
          commonMistakes: [
            'Assuming all LLM providers support strict json_schema mode identically.',
            'Forgetting to pass include_raw=True when you need usage_metadata for cost tracking.',
          ],
        },
        {
          id: 'm12-c2-iq3',
          level: 'Advanced',
          question: 'What happens if you naively slice the last N messages of a conversation history that includes tool calls?',
          directAnswer:
            'Naive slicing can sever an AIMessage containing tool_calls from its corresponding ToolMessage responses, causing provider APIs (OpenAI, Anthropic) to reject the request with a 400 validation error.',
          explanation:
            'Chat completion APIs enforce strict message ordering invariants: every ToolMessage must immediately follow an AIMessage whose tool_calls list contains a matching tool_call_id. If a naive slice [-10:] starts on a ToolMessage, the API rejects the payload. LangChain’s trim_messages(..., start_on="human", allow_partial=False) prevents this by ensuring the trimmed window starts cleanly on a HumanMessage (after any SystemMessage).',
          codeExample: `from langchain_core.messages import trim_messages

trimmer = trim_messages(
    max_tokens=4000,
    strategy="last",
    token_counter=len,
    include_system=True,
    start_on="human",
)`,
          codeLanguage: 'python',
          realWorldContext:
            'A common production incident in long-running support agents is sudden HTTP 400 errors after turn 15 when naive history truncation cuts a tool-call pair in half.',
          followUps: [
            'Why should you pass a model-accurate token counter instead of len() for production trimming?',
            'When should you migrate from RunnableWithMessageHistory to LangGraph persistence?',
          ],
          commonMistakes: [
            'Using character length as a proxy for token count across multilingual or code-heavy inputs.',
            'Dropping the SystemMessage during truncation.',
          ],
        },
        {
          id: 'm12-c2-iq4',
          level: 'Senior',
          question: 'How would you design a multi-tenant RAG retriever in LangChain so Tenant A can never retrieve Tenant B’s documents?',
          directAnswer:
            'Enforce mandatory tenant_id metadata filtering at the vector store query layer using RunnableConfigurableFields or per-request RunnableConfig, never relying on prompt instructions or post-retrieval filtering alone.',
          explanation:
            'Post-retrieval filtering leaks top-k capacity (if top-5 belong to other tenants, Tenant A gets 0 results) and risks accidental data leakage if a filter step is bypassed. Instead, stamp every Document with tenant_id and acl_groups at ingestion, and inject a mandatory pre-filter into the vector store query from authenticated request context (JWT claims) rather than user-supplied inputs.',
          codeExample: `from langchain_core.runnables import RunnableConfig, RunnableLambda

def secure_retrieve(query: str, config: RunnableConfig):
    tenant_id = config["configurable"]["tenant_id"]
    if not tenant_id:
        raise ValueError("Missing required tenant_id in RunnableConfig")
    return vectorstore.similarity_search(query, k=5, filter={"tenant_id": tenant_id})

secure_retriever = RunnableLambda(secure_retrieve)`,
          codeLanguage: 'python',
          realWorldContext:
            'SOC 2 and enterprise SaaS audits specifically test for cross-tenant vector leakage; enforcing pre-filtering from server-verified RunnableConfig satisfies strict isolation.',
          followUps: [
            'How do you handle document-level ACLs (hundreds of groups per user) in vector databases?',
            'How does pre-filtering affect HNSW graph traversal recall?',
          ],
          commonMistakes: [
            'Accepting tenant_id from the LLM tool arguments instead of injecting it via trusted RunnableConfig.',
            'Applying tenant filtering after similarity_search(k=5) instead of inside the database index filter.',
          ],
        },
      ],
      quiz: [
        {
          id: 'm12-c2-q1',
          question: 'What does Maximal Marginal Relevance (MMR) optimize during vector store retrieval?',
          options: [
            'Exact keyword matching using BM25',
            'Balancing semantic relevance to the query with diversity among returned documents',
            'Compressing embeddings from 1536 dimensions to 256 dimensions',
            'Caching vector queries in Redis',
          ],
          correctIndex: 1,
          explanation:
            'MMR fetches a larger candidate pool (fetch_k) and iteratively selects k chunks that are both relevant to the query and dissimilar to already selected chunks.',
        },
        {
          id: 'm12-c2-q2',
          question: 'What does llm.bind_tools([my_tool]) do when invoked?',
          options: [
            'Automatically executes my_tool and returns the final natural-language answer',
            'Attaches tool schemas to the model request and returns an AIMessage containing structured tool_calls if the model decides to call a tool',
            'Converts my_tool into a vector store retriever',
            'Fine-tunes the LLM weights on the tool docstring',
          ],
          correctIndex: 1,
          explanation:
            'bind_tools() only supplies tool definitions to the model; the application or agent runtime is responsible for executing the requested tool_calls and returning ToolMessage results.',
        },
        {
          id: 'm12-c2-q3',
          question: 'Why should you set start_on="human" in trim_messages()?',
          options: [
            'To delete the SystemMessage automatically',
            'To ensure the truncated history never begins with an orphaned ToolMessage or AIMessage that violates provider API rules',
            'To double the model context window',
            'To translate assistant messages into user messages',
          ],
          correctIndex: 1,
          explanation:
            'Starting on a HumanMessage guarantees valid turn structure and avoids HTTP 400 errors caused by orphaned ToolMessages.',
        },
      ],
      flashcards: [
        {
          id: 'm12-c2-fc1',
          front: 'What two fields define a LangChain Document object?',
          back: 'page_content (str) and metadata (dict), plus an optional id (str).',
          tag: 'RAG',
        },
        {
          id: 'm12-c2-fc2',
          front: 'How do you inspect raw token usage when using llm.with_structured_output(Schema)?',
          back: 'Pass include_raw=True; it returns a dict with keys "raw" (AIMessage), "parsed" (Schema instance), and "parsing_error".',
          tag: 'Structured Output',
        },
        {
          id: 'm12-c2-fc3',
          front: 'How does ToolMessage correlate its output back to a specific tool invocation?',
          back: 'Via the tool_call_id field, which must match the id field of the corresponding entry in AIMessage.tool_calls.',
          tag: 'Tool Calling',
        },
      ],
    },
    {
      id: 'm12-c3',
      moduleId: 'm12-langchain',
      number: '12.3',
      title: 'Callbacks, Tracing, Error Handling & Production Patterns',
      subtitle: 'Instrumenting chains with LangSmith and custom callbacks, building resilient fallbacks and retries, and testing LLM pipelines deterministically',
      difficulty: 'Advanced',
      estimatedMinutes: 75,
      prerequisites: ['12.1 LangChain Architecture, Models, Prompts & LCEL', '12.2 Document Loaders, Retrievers, Memory & Tool Calling'],
      topicsCovered: [
        'Callback System (BaseCallbackHandler, AsyncCallbackHandler, Token & Cost Tracking)',
        'LangSmith Tracing, Metadata, Tags & Evaluation Datasets',
        'Resilience: .with_retry() vs .with_fallbacks() (Model, Context & Schema Fallbacks)',
        'Configurable Alternatives & Runtime Routing (configurable_fields / configurable_alternatives)',
        'Custom Runnables & RunnableConfig Propagation',
        'Testing Chains Deterministically (GenericFakeChatModel, VCR/Snapshot Tests, LLM-as-a-Judge)',
      ],
      content: `## 1. Observability: Callbacks & LangSmith Tracing

In production, an LCEL chain may execute 5–15 nested steps (retrieval, reranking, prompt formatting, multiple LLM calls, output parsing). Without structured tracing, diagnosing latency spikes, prompt regressions, or token blowups is guesswork.

### Zero-Code LangSmith Tracing

Setting three environment variables automatically instruments every \`Runnable\` invocation with nested spans, inputs, outputs, latency, and token costs:

\`\`\`bash
export LANGSMITH_TRACING=true
export LANGSMITH_API_KEY="lsv2_pt_..."
export LANGSMITH_PROJECT="support-rag-prod"
\`\`\`

Attach runtime \`tags\` and \`metadata\` via \`RunnableConfig\` so you can slice traces by tenant, release SHA, or A/B experiment:

\`\`\`python
response = chain.invoke(
    {"question": "How do I rotate API keys?"},
    config={
        "run_name": "support_rag_v3",
        "tags": ["prod", "tier-enterprise", "experiment-rerank-b"],
        "metadata": {"tenant_id": "acme", "git_sha": "a91f3c2"},
    },
)
\`\`\`

### Custom \`AsyncCallbackHandler\` for Metrics & Cost Guardrails

When you need Prometheus metrics, OpenTelemetry spans, or custom audit logging (e.g., PII redaction or per-tenant billing), subclass \`AsyncCallbackHandler\`:

\`\`\`python
import time
from typing import Any
from uuid import UUID
from langchain_core.callbacks import AsyncCallbackHandler
from langchain_core.outputs import LLMResult

class LatencyAndTokenCallback(AsyncCallbackHandler):
    def __init__(self) -> None:
        self._starts: dict[UUID, float] = {}
        self.total_input_tokens = 0
        self.total_output_tokens = 0

    async def on_llm_start(
        self, serialized: dict[str, Any], prompts: list[str], *, run_id: UUID, **kwargs: Any
    ) -> None:
        self._starts[run_id] = time.perf_counter()

    async def on_llm_end(self, response: LLMResult, *, run_id: UUID, **kwargs: Any) -> None:
        elapsed_ms = (time.perf_counter() - self._starts.pop(run_id, time.perf_counter())) * 1000
        for gen_list in response.generations:
            for gen in gen_list:
                usage = getattr(gen.message, "usage_metadata", None) or {}
                self.total_input_tokens += usage.get("input_tokens", 0)
                self.total_output_tokens += usage.get("output_tokens", 0)
        print(
            f"[METRIC] run={run_id} latency_ms={elapsed_ms:.1f} "
            f"in_tok={self.total_input_tokens} out_tok={self.total_output_tokens}"
        )
\`\`\`

---

## 2. Resilience: Retries, Fallbacks & Circuit-Breaking

LLM APIs fail in distinct ways: transient rate limits (\`429\`), upstream timeouts (\`504\`), context-length overflows (\`400\`), and provider outages (\`503\`). LangChain provides composable resilience directly on any \`Runnable\`:

\`\`\`mermaid
flowchart LR
    REQ["Request"] --> PRIMARY["Primary LLM (GPT-4o) + with_retry(exponential jitter)"]
    PRIMARY -- "Success" --> OUT["Response"]
    PRIMARY -- "Exhausted Retries / 503 / 429" --> FB1["Fallback 1: Claude 3.5 Sonnet"]
    FB1 -- "Success" --> OUT
    FB1 -- "Failure" --> FB2["Fallback 2: Cached / Graceful Degradation"]
    FB2 --> OUT
\`\`\`

\`\`\`python
import httpx
from openai import RateLimitError, APITimeoutError, APIConnectionError
from langchain_openai import ChatOpenAI
from langchain_anthropic import ChatAnthropic
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import StrOutputParser

# 1. Disable SDK-level retries when managing retries/fallbacks explicitly
primary_llm = ChatOpenAI(model="gpt-4o", max_retries=0, timeout=15.0).with_retry(
    retry_if_exception_type=(RateLimitError, APITimeoutError, APIConnectionError, httpx.TimeoutException),
    wait_exponential_jitter=True,
    stop_after_attempt=3,
)

fallback_llm = ChatAnthropic(model="claude-3-5-sonnet-latest", max_retries=1, timeout=20.0)

# 2. Multi-provider fallback chain
resilient_llm = primary_llm.with_fallbacks(
    [fallback_llm],
    exceptions_to_handle=(RateLimitError, APITimeoutError, APIConnectionError, Exception),
)

resilient_chain = (
    ChatPromptTemplate.from_template("Summarize this incident report:\\n{report}")
    | resilient_llm
    | StrOutputParser()
)
\`\`\`

| Resilience Pattern | When to Use | Critical Pitfall |
| :--- | :--- | :--- |
| **\`.with_retry()\`** | Transient \`429\` rate limits, network resets, \`502/503\` blips. | Retrying non-retryable \`400 BadRequest\` (e.g., context overflow) wastes latency; always filter \`retry_if_exception_type\`. |
| **\`.with_fallbacks()\`** | Cross-provider failover, long-context model fallback, or structured-output repair fallback. | Leaving SDK \`max_retries=2\` on the primary delays failover; set primary \`max_retries=0\` or \`1\` before failing over. |
| **Timeouts + Budgets** | Protecting P99 latency SLAs in user-facing APIs. | Without an explicit \`timeout\` on every model client, hung sockets can tie up workers indefinitely. |

---

## 3. Custom Runnables & Config Propagation

When writing custom components, always accept \`config: RunnableConfig\` and pass it to nested \`invoke()\` / \`ainvoke()\` calls. Otherwise, callbacks, LangSmith trace parentage, and \`configurable\` parameters (like \`tenant_id\`) will be silently dropped!

\`\`\`python
from langchain_core.runnables import RunnableConfig, RunnableLambda

def audited_step(payload: dict, config: RunnableConfig) -> dict:
    # Propagate config into nested runnables to keep LangSmith trace tree intact
    tenant = config.get("configurable", {}).get("tenant_id", "default")
    return {**payload, "tenant": tenant}

step = RunnableLambda(audited_step)
\`\`\`

---

## 4. Testing LangChain Pipelines in CI/CD

Production LLM engineering uses a three-tier testing pyramid:

1. **Unit Tests (Fast, Deterministic, Zero API Cost)**: Replace the real \`ChatModel\` with \`GenericFakeChatModel\` to test prompt formatting, tool-call routing, fallback triggers, and output parsers in milliseconds.
2. **Integration / Contract Tests (Recorded or Low-Cost Model)**: Validate real provider schemas (JSON Schema strictness, tool-call arguments) against pinned snapshots.
3. **Offline Evaluations (LangSmith Datasets + LLM-as-a-Judge)**: Run regression suites on 50–500 curated examples before merging prompt or retriever changes, scoring faithfulness, hallucination, and latency.

\`\`\`python
import pytest
from langchain_core.language_models.fake_chat_models import GenericFakeChatModel
from langchain_core.messages import AIMessage
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate

def build_summary_chain(llm):
    return (
        ChatPromptTemplate.from_template("Summarize: {text}")
        | llm
        | StrOutputParser()
    )

def test_summary_chain_deterministic():
    fake_llm = GenericFakeChatModel(
        messages=iter([AIMessage(content="Concise summary of the outage.")])
    )
    chain = build_summary_chain(fake_llm)
    output = chain.invoke({"text": "Long postmortem text..."})
    assert output == "Concise summary of the outage."
\`\`\``,
      keyConcepts: [
        'LangSmith traces every nested Runnable automatically via environment variables and enriches spans with RunnableConfig tags/metadata.',
        'Custom AsyncCallbackHandler subclasses enable Prometheus metrics, token accounting, and custom audit hooks.',
        'Combine .with_retry(retry_if_exception_type=...) for transient blips with .with_fallbacks() for cross-provider failover.',
        'Always propagate RunnableConfig into nested invoke/ainvoke calls inside custom functions to preserve trace parentage.',
        'Use dependency injection with GenericFakeChatModel for fast, deterministic CI unit tests without live API calls.',
      ],
      quickRevision: [
        'Set max_retries=0 on the primary model when using .with_fallbacks() to avoid slow double-retrying before failover.',
        'Filter retry_if_exception_type so you never retry deterministic 400 BadRequest errors.',
        'Always pass config: RunnableConfig down into child runnable calls inside custom functions.',
        'GenericFakeChatModel lets you unit-test LCEL chains, parsers, and streaming with zero API cost.',
        'Pair unit tests with LangSmith offline dataset evaluations to catch prompt/retrieval regressions.',
      ],
      commonMistakes: [
        'Leaving default SDK retries enabled on top of .with_retry() and .with_fallbacks(), multiplying worst-case latency by 9x.',
        'Forgetting to propagate RunnableConfig inside custom RunnableLambda functions, resulting in disconnected orphan traces in LangSmith.',
        'Running live GPT-4o API calls inside every PR unit test, causing flaky CI builds and runaway costs.',
        'Using synchronous BaseCallbackHandler with blocking I/O (like synchronous DB writes) inside an async astream() service.',
      ],
      realWorldApplications: [
        'High-availability AI gateways failing over from OpenAI GPT-4o to Anthropic Claude 3.5 Sonnet in <2s during regional outages.',
        'Per-tenant cost attribution dashboards populated via AsyncCallbackHandler reading AIMessage.usage_metadata.',
        'Automated CI quality gates running LangSmith evaluations on PRs that modify system prompts or chunking parameters.',
      ],
      interviewQuestions: [
        {
          id: 'm12-c3-iq1',
          level: 'Beginner',
          question: 'What is the difference between .with_retry() and .with_fallbacks() in LangChain?',
          directAnswer:
            '.with_retry() re-executes the same Runnable on transient errors (such as network timeouts or HTTP 429 rate limits) with exponential backoff, whereas .with_fallbacks() switches to an alternative Runnable (such as a different LLM provider or simpler chain) when the primary fails.',
          explanation:
            'Retries handle momentary glitches on the same endpoint, while fallbacks handle sustained outages, quota exhaustion, or capability mismatches (e.g., falling back from an 8k-context model to a 128k-context model on context-length errors). In production, you typically compose both: a short retry policy on the primary wrapped in a cross-provider fallback.',
          codeExample: `resilient = primary_llm.with_retry(stop_after_attempt=2).with_fallbacks([backup_llm])`,
          codeLanguage: 'python',
          realWorldContext:
            'Customer-facing copilots combine 2 fast retries with exponential jitter and a secondary provider fallback to maintain 99.95% availability.',
          followUps: [
            'Why should you set max_retries=0 on the underlying ChatOpenAI client when configuring .with_fallbacks()?',
            'Which HTTP error codes should NOT be retried?',
          ],
          commonMistakes: [
            'Retrying 400 BadRequest or 401 Unauthorized errors, which can never succeed on retry.',
            'Nesting retries at both the SDK level and the LCEL level, causing multi-minute tail latencies.',
          ],
        },
        {
          id: 'm12-c3-iq2',
          level: 'Intermediate',
          question: 'Why do LangSmith traces sometimes break into disconnected root runs when you use custom Python functions inside LCEL?',
          directAnswer:
            'Traces disconnect when a custom function invokes a nested Runnable without forwarding the parent RunnableConfig (which carries active callbacks and trace context).',
          explanation:
            'In Python 3.11+, asyncio contextvars propagate automatically in many async paths, but in threaded sync execution or custom wrappers, invoking child_chain.invoke(x) without config=config starts a brand-new root trace. Accepting config: RunnableConfig as a parameter in your RunnableLambda and passing it to every nested invoke/ainvoke call guarantees unified parent-child spans.',
          codeExample: `from langchain_core.runnables import RunnableConfig, RunnableLambda

def custom_router(data: dict, config: RunnableConfig):
    target = chain_a if data["fast"] else chain_b
    return target.invoke(data, config=config)

router = RunnableLambda(custom_router)`,
          codeLanguage: 'python',
          realWorldContext:
            'Engineers debugging missing token counts in LangSmith frequently discover an intermediate helper function that forgot to pass config=config.',
          followUps: [
            'What else besides callbacks is carried inside RunnableConfig?',
            'How do you attach user_id or git_sha metadata to an entire trace?',
          ],
          commonMistakes: [
            'Assuming LangChain magically propagates config across manually spawned threads.',
            'Mutating the shared config dict in-place across parallel branches.',
          ],
        },
        {
          id: 'm12-c3-iq3',
          level: 'Advanced',
          question: 'How do you unit-test a complex LCEL chain in CI without making live LLM API calls or writing brittle mocks?',
          directAnswer:
            'Inject the ChatModel as a dependency into a chain factory function and pass GenericFakeChatModel (or FakeListChatModel) during unit tests to assert prompt rendering, tool routing, output parsing, and fallback behavior deterministically.',
          explanation:
            'Hardcoding ChatOpenAI() at module import time makes chains untestable without monkeypatching HTTP clients. By constructing chains via build_chain(llm: BaseChatModel), unit tests can supply a GenericFakeChatModel that emits scripted AIMessage responses (including tool_calls or exceptions to test fallbacks) in milliseconds, while separate nightly or PR-gated evaluation suites test real model quality.',
          codeExample: `from langchain_core.language_models.fake_chat_models import GenericFakeChatModel
from langchain_core.messages import AIMessage

fake = GenericFakeChatModel(messages=iter([AIMessage(content='{"status": "ok"}')]))
assert build_chain(fake).invoke({"input": "ping"}) == {"status": "ok"}`,
          codeLanguage: 'python',
          realWorldContext:
            'Teams running 300+ chain unit tests on every commit keep CI under 15 seconds and $0 API cost using GenericFakeChatModel.',
          followUps: [
            'How do you test that a fallback triggers when the primary model raises RateLimitError?',
            'What failure modes can unit tests NOT catch, requiring offline LLM evaluations instead?',
          ],
          commonMistakes: [
            'Instantiating ChatOpenAI() globally at import time, causing CI to fail without OPENAI_API_KEY.',
            'Confusing deterministic unit tests with semantic quality evaluations.',
          ],
        },
        {
          id: 'm12-c3-iq4',
          level: 'Senior',
          question: 'How would you implement real-time per-tenant token budgeting and cost observability in a high-throughput FastAPI service using LangChain?',
          directAnswer:
            'Attach a request-scoped AsyncCallbackHandler via RunnableConfig that reads AIMessage.usage_metadata on on_llm_end, computes cost using a versioned model pricing table, emits non-blocking metrics to Prometheus/OpenTelemetry, and atomically decrements a Redis token budget.',
          explanation:
            'Global callback instances share state across concurrent requests and cause race conditions. Instead, instantiate a lightweight callback per request (with tenant_id and request_id), inspect usage_metadata (input_tokens, output_tokens, cache_read_tokens), and flush asynchronously. Enforce pre-flight budget checks before invoking the chain and hard max_tokens caps on the model to bound worst-case spend per call.',
          realWorldContext:
            'B2B SaaS AI platforms use this exact pattern to prevent a single runaway enterprise tenant from exhausting shared OpenAI TPM quotas or exceeding monthly plan limits.',
          followUps: [
            'How do you account for streamed responses where usage_metadata only arrives on the final chunk?',
            'How do you handle prompt-caching discounted tokens in your cost calculation?',
          ],
          commonMistakes: [
            'Sharing a single stateful callback object across concurrent FastAPI requests, corrupting per-tenant counters.',
            'Forgetting to set stream_usage=True on ChatOpenAI when streaming, resulting in missing token counts.',
          ],
        },
      ],
      quiz: [
        {
          id: 'm12-c3-q1',
          question: 'When configuring primary_llm.with_fallbacks([backup_llm]), why should you set max_retries=0 on primary_llm?',
          options: [
            'Because with_fallbacks() throws a TypeError if max_retries > 0',
            'To prevent the primary SDK from performing slow internal retries before failing over to backup_llm',
            'Because OpenAI disables streaming when max_retries > 0',
            'To disable LangSmith tracing on the primary model',
          ],
          correctIndex: 1,
          explanation:
            'Default SDK retries add exponential delays before surfacing an exception to LangChain, delaying failover to the backup model.',
        },
        {
          id: 'm12-c3-q2',
          question: 'What happens if you invoke a nested Runnable inside a custom RunnableLambda without passing config=config?',
          options: [
            'The nested Runnable raises a RuntimeError',
            'Callbacks, LangSmith trace parentage, and configurable parameters may not propagate to the child run',
            'The output is automatically cached',
            'The chain switches from async to sync execution',
          ],
          correctIndex: 1,
          explanation:
            'Forwarding RunnableConfig ensures child runs attach to the parent trace tree and inherit callbacks and runtime configuration.',
        },
        {
          id: 'm12-c3-q3',
          question: 'Which LangChain utility is best suited for fast, deterministic CI unit tests of LCEL chains without live API calls?',
          options: [
            'LangSmithEvaluator',
            'GenericFakeChatModel',
            'ConversationSummaryMemory',
            'RecursiveCharacterTextSplitter',
          ],
          correctIndex: 1,
          explanation:
            'GenericFakeChatModel replays scripted AIMessage objects deterministically with zero network calls or API cost.',
        },
      ],
      flashcards: [
        {
          id: 'm12-c3-fc1',
          front: 'What environment variable enables automatic LangSmith tracing for all LangChain Runnables?',
          back: 'LANGSMITH_TRACING=true (alongside LANGSMITH_API_KEY and optional LANGSMITH_PROJECT).',
          tag: 'Observability',
        },
        {
          id: 'm12-c3-fc2',
          front: 'What parameter on ChatOpenAI ensures token usage_metadata is emitted during streaming?',
          back: 'stream_usage=True (enabled by default in newer langchain-openai versions, explicitly verify for cost tracking).',
          tag: 'Production',
        },
        {
          id: 'm12-c3-fc3',
          front: 'Why should AsyncCallbackHandler never share a single stateful instance across concurrent FastAPI requests?',
          back: 'Concurrent requests would mutate the same counters/dictionaries simultaneously, causing race conditions and cross-tenant billing corruption.',
          tag: 'Concurrency',
        },
      ],
    },
  ],
};
