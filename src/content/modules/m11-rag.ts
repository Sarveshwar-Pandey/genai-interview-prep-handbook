import type { Module } from '../../types/curriculum';

export const module11Rag: Module = {
  id: 'm11',
  number: 11,
  slug: 'rag-systems',
  title: 'Retrieval-Augmented Generation (RAG) Systems',
  shortTitle: 'RAG Systems',
  description:
    'Architect production-grade RAG pipelines end to end: document parsing and chunking, hybrid retrieval and cross-encoder reranking, CRAG/Self-RAG/Agentic/GraphRAG/Multimodal architectures, RAGAS & IR evaluation, and multi-tenant enterprise deployment.',
  phase: 'LLMs & GenAI Core',
  difficulty: 'Advanced',
  estimatedHours: 10,
  prerequisites: [
    'Embeddings & Vector Databases (Module 10)',
    'Prompt Engineering & Structured Outputs',
    'Python Async & API Engineering',
  ],
  chapters: [
    {
      id: 'm11-c1',
      moduleId: 'm11',
      number: '11.1',
      title: 'RAG Fundamentals & Document Processing Pipelines',
      subtitle:
        'RAG vs Fine-Tuning vs Long Context, Naive/Advanced/Modular RAG, multi-format parsing, tables, chunking strategies, overlap, metadata extraction, and deduplication',
      difficulty: 'Intermediate',
      estimatedMinutes: 110,
      prerequisites: ['Module 10: Embeddings & Vector Databases', 'LLM Context Windows & Tokenization'],
      topicsCovered: [
        'Why RAG: grounding, freshness, citations, access control, and cost efficiency',
        'Decision matrix: RAG vs Fine-Tuning vs Long-Context LLMs',
        'Evolution: Naive RAG vs Advanced RAG vs Modular RAG',
        'Multi-format document ingestion: PDF (text/OCR/layout), DOCX, HTML, CSV, complex tables',
        'Text cleaning, normalization, and boilerplate removal',
        'Chunking strategies: Fixed-size, Recursive, Semantic, Structure-aware, Parent-Child, Contextual Retrieval',
        'Chunk size & overlap tuning tradeoffs',
        'Metadata extraction and content-hash / near-duplicate (MinHash LSH) deduplication',
      ],
      content: `## 1. Why RAG Exists

Pretrained LLMs store world knowledge statically in their weights. In enterprise applications, relying purely on parametric weights fails for four fundamental reasons:
1. **Staleness:** Weights freeze at training cutoff; business policies, tickets, and codebases change every minute.
2. **Hallucination & Provenance:** Models fabricate plausible facts unless grounded in verifiable source chunks with explicit citations.
3. **Access Control (ACLs):** You cannot safely bake private customer or HR documents into shared model weights without risking cross-tenant data leakage.
4. **Economics:** Retrieving 3,000 relevant tokens per query is orders of magnitude cheaper than constantly retraining weights or stuffing 500,000 tokens into every prompt.

**RAG (Retrieval-Augmented Generation)** decouples **reasoning** (the LLM) from **knowledge storage** (the retrieval index). At query time, the system retrieves the most relevant external evidence and injects it into the LLM prompt to synthesize a grounded, cited answer.

---

## 2. RAG vs. Fine-Tuning vs. Long-Context LLMs

A classic senior interview question is knowing **when NOT to use RAG**—and when to combine techniques.

| Dimension | RAG | Fine-Tuning (SFT / LoRA) | Long-Context Prompting (128k–2M tokens) |
| :--- | :--- | :--- | :--- |
| **Primary Strength** | Injecting **dynamic, factual, access-controlled** knowledge | Teaching **style, format, domain reasoning, tool use, or compact latency** | Deep holistic analysis of a **small, fixed set of documents** (e.g., 1 contract or 1 repo) |
| **Knowledge Freshness** | Instant (seconds after upsert) | Slow & expensive (hours/days per training run) | Instant (pass updated doc in prompt) |
| **Source Citations** | Native & verifiable (chunk IDs, page numbers) | Difficult / unreliable | Possible, but degrades with "Lost in the Middle" |
| **Cost per Query** | Low (only top-K chunks sent to LLM) | Low (short prompts; smaller fine-tuned models) | High (linear/quadratic prefill cost unless prompt-cached) |
| **Multi-Tenant ACLs** | Native via metadata filtering | Dangerous (cross-tenant memorization risk) | Native per request (ephemeral context) |
| **Best Hybrid Pattern** | Combine **RAG + Prompt Caching** for large corpora | Fine-tune a small model to follow RAG citation rules strictly | Use Long Context for single-document synthesis; RAG for corpus-wide search |

---

## 3. Naive RAG vs. Advanced RAG vs. Modular RAG

- **Naive RAG:** \`Load -> Fixed-size split -> Embed -> Top-K cosine -> Stuff into prompt\`. Fails on tables, multi-hop questions, acronyms, ambiguous follow-ups, and noisy chunks.
- **Advanced RAG:** Adds **pre-retrieval** (query rewriting, HyDE, metadata routing, structure-aware/parent-child chunking) and **post-retrieval** (hybrid BM25+dense RRF, cross-encoder reranking, contextual compression).
- **Modular RAG:** Decomposes RAG into composable, programmable operators (routers, evaluators, graph retrievers, web fallbacks, SQL tools, self-reflection loops) orchestrated as a graph or agent.

---

## 4. Document Ingestion & Parsing Pipelines

**Garbage in, garbage out:** Over 60% of production RAG failures trace back to poor document parsing and chunking—not the LLM.

\`\`\`mermaid
flowchart LR
    RAW["Raw Sources<br/>(PDF, DOCX, HTML, CSV, Notion)"] --> PARSE["Layout-Aware Parser<br/>(Docling / PyMuPDF / Unstructured)"]
    PARSE --> CLEAN["Clean & Normalize<br/>(De-hyphenate, Strip Headers/Footers)"]
    CLEAN --> DEDUP["Deduplication<br/>(SHA-256 Exact + MinHash Near-Dup)"]
    DEDUP --> CHUNK["Structure-Aware &<br/>Parent-Child Chunking"]
    CHUNK --> META["Metadata & Contextual<br/>Prefix Enrichment"]
    META --> EMBED["Dense + Sparse<br/>Embedding"]
    EMBED --> UPSERT["Idempotent Upsert<br/>(Vector DB + Doc Store)"]
\`\`\`

### Handling Tough Formats
- **PDFs:** Never rely blindly on naive \`pypdf\` text extraction for multi-column layouts, scanned pages, or financial filings. Use layout-aware parsers (**Docling**, **PyMuPDF4LLM**, **Unstructured**, or Vision-LLM PDF parsing for complex visual layouts) that preserve reading order, headings, and bounding boxes.
- **Tables (Critical Failure Point):** Naive text splitting shreds table rows away from their column headers, turning \`"| Q4 | 14.2M |"\` into meaningless numbers. Best practice:
  1. Extract tables intact as **Markdown** or **HTML**.
  2. Generate a concise **natural-language summary** of the table via an LLM at ingestion time.
  3. **Embed the summary** (for high semantic recall), but **store and pass the raw Markdown/HTML table** to the generator LLM so exact numbers are preserved!
- **HTML / Web / Confluence:** Strip navbars, cookie banners, scripts, and footers (using \`trafilatura\` or DOM main-content extraction) before chunking.
- **CSV / Tabular Data:** Do not embed 100,000 CSV rows into a vector DB for aggregation queries ("What is the average revenue by region?"). Route structured tabular queries to **Text-to-SQL / DuckDB / Pandas**.

---

## 5. Chunking Strategies Compared

| Strategy | How It Works | Pros | Cons | Best For |
| :--- | :--- | :--- | :--- | :--- |
| **Fixed-Size (Token/Char)** | Splits every $N$ tokens with $O$ token overlap | Simple, fast, predictable token budget | Cuts mid-sentence, breaks code blocks and tables | Quick baselines, unstructured transcripts |
| **Recursive Character / Token** | Splits hierarchically on \`["\\n\\n", "\\n", ". ", " "]\` until chunks fit budget | Preserves paragraphs & sentences cleanly | Ignores semantic topic shifts within long sections | General prose, articles, support docs (strong default) |
| **Structure-Aware (Markdown / HTML / AST)** | Splits along headings (\`#\`, \`##\`), DOM tags, or Tree-sitter code AST nodes | Preserves logical sections & injects heading breadcrumbs | Section sizes vary wildly (combine with recursive max-size cap) | Technical docs, wikis, legal contracts, source code |
| **Semantic Chunking** | Embeds consecutive sentences and places boundaries where cosine similarity drops sharply | Groups coherent topics regardless of formatting | Extra embedding cost at ingestion; sensitive to breakpoint threshold | Unstructured long transcripts, books, meeting notes |
| **Parent-Child (Small-to-Big)** | Indexes small child chunks (128–256 tokens) for sharp retrieval, returns larger parent chunk (800–1500 tokens) to LLM | Solves the precision-vs-context dilemma | Requires separate parent doc store (Postgres/Redis/S3) | Production enterprise RAG (top-performing pattern) |
| **Contextual Retrieval (Anthropic)** | Prepends an LLM-generated 1–2 sentence document/section situational summary to every chunk before embedding + BM25 | Eliminates pronoun/orphan-chunk ambiguity (cuts retrieval failure ~35–49%) | One-time LLM ingestion cost (cheap with prompt caching) | High-stakes financial, legal, and technical RAG |

### Chunk Size & Overlap Rules of Thumb
- **Small chunks (150–300 tokens):** Sharper embeddings for factoid Q&A, but risk losing surrounding qualifications ("except in California").
- **Medium chunks (400–600 tokens, 10–15% overlap):** Strong general-purpose sweet spot.
- **Parent-Child:** Best of both worlds—embed 200-token child chunks, feed 1,000-token parent chunks to the LLM.

---

## 6. Metadata Extraction & Deduplication

- **Rich Metadata:** Attach \`doc_id\`, \`source_url\`, \`title\`, \`section_path\` (e.g., \`"Security > IAM > SAML"\`), \`created_at\`, \`updated_at\`, \`doc_version\`, \`tenant_id\`, and \`acl_groups\`. Prepending \`section_path\` to the chunk text dramatically boosts both dense and BM25 recall.
- **Exact Deduplication:** Compute \`SHA-256\` over normalized chunk text. Skip re-embedding unchanged chunks during incremental syncs (saves 80–95% of embedding API cost).
- **Near-Duplicate Detection:** Use **MinHash + LSH** (Jaccard similarity $\\ge 0.85$) to collapse boilerplate legal disclaimers, repeated email reply chains, and mirrored wiki pages—otherwise 5 copies of the same boilerplate consume all 5 top-K slots!

---

## 7. Hands-On Python: Structure-Aware Parent-Child Chunker with Deduplication

\`\`\`python
import hashlib
import re
from dataclasses import dataclass, field
from typing import Dict, List, Tuple

@dataclass
class ParentChunk:
    parent_id: str
    doc_id: str
    section_path: str
    text: str

@dataclass
class ChildChunk:
    chunk_id: str
    parent_id: str
    doc_id: str
    section_path: str
    text: str
    content_hash: str
    metadata: Dict[str, str] = field(default_factory=dict)

def normalize_text(text: str) -> str:
    text = re.sub(r"\\r\\n?", "\\n", text)
    text = re.sub(r"[ \\t]+", " ", text)
    return re.sub(r"\\n{3,}", "\\n\\n", text).strip()

def sha256_hash(text: str) -> str:
    return hashlib.sha256(text.lower().strip().encode("utf-8")).hexdigest()

def split_markdown_sections(md_text: str) -> List[Tuple[str, str]]:
    """Split Markdown by headings while tracking hierarchical breadcrumb paths."""
    sections: List[Tuple[str, str]] = []
    heading_stack: List[Tuple[int, str]] = []
    buffer: List[str] = []

    def flush():
        body = normalize_text("\\n".join(buffer))
        if body:
            path = " > ".join(h for _, h in heading_stack) or "Root"
            sections.append((path, body))
        buffer.clear()

    for line in md_text.splitlines():
        m = re.match(r"^(#{1,4})\\s+(.*)", line)
        if m:
            flush()
            level, title = len(m.group(1)), m.group(2).strip()
            while heading_stack and heading_stack[-1][0] >= level:
                heading_stack.pop()
            heading_stack.append((level, title))
        else:
            buffer.append(line)
    flush()
    return sections

def sliding_word_chunks(text: str, max_words: int = 80, overlap_words: int = 15) -> List[str]:
    words = text.split()
    if len(words) <= max_words:
        return [text]
    chunks: List[str] = []
    step = max(1, max_words - overlap_words)
    for start in range(0, len(words), step):
        piece = " ".join(words[start : start + max_words])
        chunks.append(piece)
        if start + max_words >= len(words):
            break
    return chunks

def build_parent_child_chunks(
    doc_id: str,
    md_text: str,
    tenant_id: str,
    seen_hashes: set[str],
    child_words: int = 60,
    overlap_words: int = 12,
) -> Tuple[List[ParentChunk], List[ChildChunk]]:
    parents: List[ParentChunk] = []
    children: List[ChildChunk] = []

    for sec_idx, (section_path, sec_body) in enumerate(split_markdown_sections(md_text)):
        parent_id = f"{doc_id}#p{sec_idx}"
        parents.append(ParentChunk(parent_id=parent_id, doc_id=doc_id, section_path=section_path, text=sec_body))

        for c_idx, raw_child in enumerate(sliding_word_chunks(sec_body, child_words, overlap_words)):
            # Enrich child with section breadcrumb before hashing & embedding
            enriched = f"[{section_path}] {raw_child}"
            h = sha256_hash(enriched)
            if h in seen_hashes:
                continue  # Exact deduplication
            seen_hashes.add(h)

            children.append(
                ChildChunk(
                    chunk_id=f"{parent_id}#c{c_idx}",
                    parent_id=parent_id,
                    doc_id=doc_id,
                    section_path=section_path,
                    text=enriched,
                    content_hash=h,
                    metadata={"tenant_id": tenant_id, "section": section_path},
                )
            )
    return parents, children

if __name__ == "__main__":
    sample_md = """# Security Policy
## Authentication
All production services require SSO via SAML 2.0 and hardware MFA tokens.
## Incident Response
P0 security incidents must be escalated within 15 minutes to the on-call SRE."""
    seen: set[str] = set()
    p_list, c_list = build_parent_child_chunks("sec_policy_v3", sample_md, "acme", seen)
    print(f"Created {len(p_list)} parents and {len(c_list)} deduplicated children.")
    for c in c_list:
        print(" ->", c.chunk_id, "|", c.text)
\`\`\`
`,
      keyConcepts: [
        'RAG injects dynamic, verifiable, ACL-filtered facts at query time; Fine-Tuning teaches style/behavior; Long Context fits bounded single-doc analysis',
        'Document parsing quality (layout-aware PDF parsing, intact table extraction + table summary indexing) determines the upper bound of RAG accuracy',
        'Parent-Child chunking decouples retrieval granularity (small 150–250 token chunks) from generation context (large 800–1200 token parents)',
        'Contextual Retrieval prepends a short situational context to each chunk so orphan chunks retain entity and document identity',
        'Exact (SHA-256) and near-duplicate (MinHash LSH) deduplication prevent boilerplate copies from monopolizing top-K slots',
      ],
      quickRevision: [
        'Never split a Markdown/HTML table across arbitrary character boundaries; embed a summary and return the intact table.',
        'Prepend document title + heading breadcrumb path to every chunk before embedding and BM25 indexing.',
        'Use deterministic chunk IDs + content hashes to skip unchanged chunks during incremental re-indexing.',
        'Do not vectorize 100k CSV rows for analytical aggregations—route those queries to SQL/Python tools.',
        'Typical chunk sweet spot: 400–600 tokens with 10–15% overlap, or 200-token child -> 1000-token parent.',
      ],
      commonMistakes: [
        'Using fixed 500-character splitting on PDFs with tables and code blocks, shattering structured information.',
        'Allowing duplicate or slightly edited versions of the same document to stay in the index, wasting top-K context slots.',
        'Assuming 1M-token long-context windows make RAG obsolete—ignoring cost, latency, ACL enforcement, and corpus sizes of 100M+ tokens.',
        'Stripping headings and metadata from chunks so a chunk reading "Revenue grew 18% YoY" loses which company and year it refers to.',
      ],
      realWorldApplications: [
        'Financial SEC 10-K filing ingestion using layout-aware PDF parsing + Markdown table summarization',
        'Engineering documentation search using Markdown/AST structure-aware chunking with heading breadcrumbs',
        'Enterprise Confluence/SharePoint sync pipelines using SHA-256 deduplication and parent-child retrieval',
      ],
      interviewQuestions: [
        {
          id: 'm11-c1-iq1',
          level: 'Beginner',
          question: 'When should you choose RAG over Fine-Tuning, and when is Fine-Tuning the better choice?',
          directAnswer:
            'Use RAG when you need up-to-date, factual, verifiable, or access-controlled knowledge; use Fine-Tuning when you need to change model behavior, tone, output schema adherence, domain reasoning style, or distill a smaller low-latency model.',
          explanation:
            'Fine-tuning updates model weights slowly and cannot enforce per-user document ACLs or provide reliable source citations—plus LLMs still hallucinate facts learned during fine-tuning. RAG injects exact current facts with provenance at zero training cost. In mature systems, teams often combine both: RAG for factual grounding, plus a lightly fine-tuned model trained to abstain cleanly and cite chunks faithfully.',
          realWorldContext:
            'A healthcare startup uses RAG over live clinical guidelines (updated weekly) and fine-tunes an 8B model via LoRA so it consistently formats SOAP notes in the clinic exact JSON schema.',
          followUps: [
            'What if your entire knowledge base is only 40,000 tokens—would you use RAG or Long-Context with Prompt Caching?',
            'Can fine-tuning ever replace RAG for rapidly changing inventory prices?',
          ],
          commonMistakes: [
            'Treating fine-tuning as a database for memorizing rapidly changing facts.',
            'Forgetting data-privacy and cross-tenant memorization risks when fine-tuning on customer data.',
          ],
        },
        {
          id: 'm11-c1-iq2',
          level: 'Intermediate',
          question: 'Why does Parent-Child (Small-to-Big) chunking outperform standard single-size chunking in RAG?',
          directAnswer:
            'It resolves the fundamental tension between retrieval precision (which prefers small, single-topic chunks) and LLM reasoning quality (which prefers larger, context-rich passages).',
          explanation:
            'If you embed large 1,200-token chunks, their vector is an average of multiple sub-topics, diluting cosine similarity for specific questions. If you embed tiny 150-token chunks, retrieval is laser-sharp, but feeding isolated 150-token snippets to an LLM causes missing definitions, caveats, and surrounding context. Parent-Child indexing embeds small child chunks (150–250 tokens) mapped via parent_id to larger parent sections (800–1,200 tokens), retrieving by child vector and deduplicating/returning the parent text to the LLM.',
          realWorldContext:
            'Legal and HR policy RAG systems rely heavily on parent-child retrieval because an exception clause ("Note: does not apply to contractors") frequently sits two paragraphs below the main rule.',
          followUps: [
            'What happens if three retrieved child chunks all point to the same parent chunk?',
            'How does Sentence-Window retrieval compare to Parent-Child chunking?',
          ],
          commonMistakes: [
            'Sending the same parent chunk three times to the LLM instead of deduplicating by parent_id.',
            'Making parent chunks so huge (e.g., entire 30-page PDFs) that they overflow context budgets and reintroduce noise.',
          ],
        },
        {
          id: 'm11-c1-iq3',
          level: 'Advanced',
          question: 'How would you design an ingestion pipeline for complex financial PDFs containing multi-column layouts, embedded tables, and footnotes?',
          directAnswer:
            'Use a layout-aware parser (Docling/PyMuPDF4LLM/VLM) to preserve reading order, isolate tables into intact Markdown/HTML with LLM-generated summaries for dual-representation indexing, attach section breadcrumbs and page numbers, and deduplicate via content hashes.',
          explanation:
            'Standard text extraction scrambles multi-column PDFs across columns and splits tables mid-row. A robust pipeline: (1) Runs layout detection to segment headers, paragraphs, tables, figures, and footnotes in proper reading order. (2) Strips repeating page headers/footers. (3) Extracts each table as intact Markdown/HTML, generates a concise LLM summary describing the table metrics/entities/time-range, indexes the summary for semantic search, and links it to the full table payload for generation. (4) Applies structure-aware parent-child chunking with contextual prefixes ("[ACME 2025 10-K | Item 7 MD&A | p. 42]"). (5) Computes SHA-256 hashes for incremental updates.',
          realWorldContext:
            'Financial analyst copilots (Bloomberg, Harvey, Hebbia) invest heavily in layout + table-aware ingestion because a single misaligned column turns "$12M profit" into "$12M loss".',
          followUps: [
            'How would you handle a single financial table that spans 4 consecutive PDF pages?',
            'How do you evaluate whether your PDF parser is losing critical data before running end-to-end RAG?',
          ],
          commonMistakes: [
            'Embedding raw pipe-delimited Markdown tables without summaries, which causes poor semantic recall.',
            'Ignoring scanned/image-only PDF pages that require OCR or multimodal vision models (like ColPali/VLM).',
          ],
        },
        {
          id: 'm11-c1-iq4',
          level: 'Senior',
          question: 'Your enterprise RAG system indexes 2 million Slack messages, Jira tickets, and Confluence pages, and users complain that top-5 results are flooded with near-duplicate boilerplate and outdated copies. How do you fix the ingestion architecture?',
          directAnswer:
            'Introduce a multi-stage deduplication and freshness pipeline: exact SHA-256 hashing, MinHash LSH near-duplicate clustering keeping the canonical newest version, boilerplate stripping, temporal metadata decay/versioning, and contextual enrichment.',
          explanation:
            'Enterprise wikis and email/Slack threads have massive duplication (copied runbooks, quoted replies, template disclaimers). Fix it at ingestion and retrieval: (1) Strip known templates/signatures/quoted replies during cleaning. (2) Compute SHA-256 exact hashes for incremental skip. (3) Run MinHash + LSH (e.g., 5-gram shingles, Jaccard >= 0.85) across each tenant corpus to cluster near-duplicates, indexing only the canonical document (highest authority / latest updated_at) while storing duplicate URLs as metadata references. (4) Track doc_id + version so edits atomically tombstone superseded chunks. (5) At retrieval time, apply Maximal Marginal Relevance (MMR) or per-document diversity caps (max 2 chunks per doc_id) so one noisy doc cannot hijack top-5.',
          realWorldContext:
            'Enterprise search engines (Glean, Coveo) treat deduplication and canonicalization as first-class ranking signals—often improving NDCG@5 more than switching embedding models.',
          followUps: [
            'How do you avoid deleting a near-duplicate across two different tenants or ACL groups where User A can only see Copy 2?',
            'How does MMR (Maximal Marginal Relevance) balance relevance against diversity?',
          ],
          commonMistakes: [
            'Deduplicating globally across tenants or different ACL groups, accidentally hiding a document from users who only had permission to view the duplicate copy!',
            'Relying solely on the LLM to ignore 4 duplicate chunks instead of fixing index hygiene.',
          ],
        },
      ],
      quiz: [
        {
          id: 'm11-c1-q1',
          question: 'What is the primary goal of Anthropic Contextual Retrieval during document ingestion?',
          options: [
            'Compressing embeddings from float32 to 1-bit binary vectors',
            'Prepending a short LLM-generated situational summary to each chunk before embedding and BM25 indexing so orphan chunks retain document context',
            'Replacing the vector database with a 1M-token prompt',
            'Removing all punctuation and stop words from chunks',
          ],
          correctIndex: 1,
          explanation:
            'Prepending a 1–2 sentence situational context (document name, entity, time period) prevents pronoun/orphan-chunk ambiguity and dramatically reduces retrieval failures.',
        },
        {
          id: 'm11-c1-q2',
          question: 'What is the recommended way to index complex tables in a RAG pipeline?',
          options: [
            'Split every table row into fixed 100-character chunks',
            'Delete all tables because LLMs cannot read numbers',
            'Extract the table intact as Markdown/HTML, embed an LLM-generated summary for retrieval, and pass the intact table to the generator LLM',
            'Convert the table into a comma-separated string with no headers',
          ],
          correctIndex: 2,
          explanation:
            'Embedding a natural-language summary maximizes semantic recall, while passing the intact Markdown/HTML table preserves exact row-column alignment for the generator.',
        },
        {
          id: 'm11-c1-q3',
          question: 'Why must near-duplicate deduplication in a multi-tenant enterprise RAG system be scoped carefully with respect to ACLs?',
          options: [
            'SHA-256 hashes collide across tenants',
            'Dropping a duplicate copy with broader permissions could make the document invisible to users who lack access to the surviving canonical copy',
            'MinHash only works on English text',
            'Vector databases forbid duplicate text strings',
          ],
          correctIndex: 1,
          explanation:
            'If Copy A (HR-only) and Copy B (All-Employees) are collapsed by dropping Copy B without unioning their ACLs, regular employees lose access to information they are authorized to see.',
        },
        {
          id: 'm11-c1-q4',
          question: 'Which use case is generally BETTER served by Text-to-SQL / DuckDB than vector-chunk RAG?',
          options: [
            'Searching company HR policies for parental leave rules',
            'Computing the exact sum and average of 500,000 sales rows grouped by region in a CSV',
            'Finding similar past incident postmortems',
            'Answering questions over PDF product manuals',
          ],
          correctIndex: 1,
          explanation:
            'Vector RAG retrieves only top-K chunks and cannot perform exact global aggregations (SUM, AVG, COUNT, GROUP BY) across 500,000 tabular rows.',
        },
      ],
      flashcards: [
        {
          id: 'm11-c1-fc1',
          front: 'What problem does Parent-Child (Small-to-Big) chunking solve?',
          back: 'Small chunks (150–250 tokens) give sharper embeddings for retrieval, while returning their larger parent chunks (800–1200 tokens) gives the LLM full surrounding context for accurate reasoning.',
          tag: 'Chunking',
        },
        {
          id: 'm11-c1-fc2',
          front: 'How do Naive, Advanced, and Modular RAG differ?',
          back: 'Naive = basic chunk->embed->top-K->LLM. Advanced = adds query transforms, hybrid search, and reranking. Modular = composable graph/agent of specialized retrievers, routers, evaluators, and fallbacks.',
          tag: 'RAG Paradigms',
        },
        {
          id: 'm11-c1-fc3',
          front: 'Why should you compute SHA-256 hashes of normalized chunks at ingestion?',
          back: 'It enables exact deduplication and incremental syncing—skipping unchanged chunks saves 80–95% of embedding API costs and avoids redundant vector DB writes.',
          tag: 'Ingestion',
        },
        {
          id: 'm11-c1-fc4',
          front: 'When should you use Fine-Tuning instead of RAG?',
          back: 'When you need to teach a model formatting, tone, domain reasoning style, or tool-calling behavior—not when you need dynamic, cited, access-controlled factual lookup.',
          tag: 'Architecture',
        },
      ],
    },
    {
      id: 'm11-c2',
      moduleId: 'm11',
      number: '11.2',
      title: 'Retrieval Engineering & Reranking',
      subtitle:
        'BM25 vs dense search, RRF hybrid fusion, metadata filtering, query rewriting/expansion/multi-query/HyDE, parent retrieval, cross-encoder reranking, and contextual compression',
      difficulty: 'Advanced',
      estimatedMinutes: 115,
      prerequisites: ['11.1 RAG Fundamentals & Document Processing', '10.2 Vector DB Architecture & RRF'],
      topicsCovered: [
        'Dense semantic search vs Sparse lexical search (BM25 saturation & length normalization)',
        'Hybrid search: Reciprocal Rank Fusion (RRF) vs Linear Convex Combination',
        'Metadata filtering & Self-Querying structured filter extraction',
        'Query Transformations: Conversational Rewriting, Expansion, Multi-Query, Step-Back, HyDE',
        'Parent Document & Sentence-Window retrieval',
        'Cross-Encoder Reranking (BGE-Reranker, Cohere Rerank, FlashRank) & Lost-in-the-Middle ordering',
        'Contextual Compression & Extractive Filtering',
      ],
      content: `## 1. Dense vs. Sparse (BM25) Retrieval

No single retrieval modality wins on every query:
- **Dense Vector Search** excels at conceptual paraphrasing (\`"how to fix slow postgres queries"\` matching \`"PostgreSQL index tuning and EXPLAIN ANALYZE"\`).
- **BM25 (Best Matching 25)** is a probabilistic lexical ranking function that excels at exact identifiers (\`"CVE-2025-1042"\`, \`"ERR_CONNECTION_REFUSED"\`, \`"Section 4.2(b)"\`, rare product names):

$$\\text{BM25}(D, Q) = \\sum_{t \\in Q} \\text{IDF}(t) \\cdot \\frac{f(t, D) \\cdot (k_1 + 1)}{f(t, D) + k_1 \\cdot \\left(1 - b + b \\cdot \\frac{|D|}{\\text{avgdl}}\\right)}$$

Where $k_1 \\approx 1.2\\text{–}1.5$ saturates repeated term frequency (so mentioning a word 50 times does not score 50x higher) and $b \\approx 0.75$ penalizes overly long documents.

### Hybrid Search Fusion: RRF vs. Linear Combination
1. **Reciprocal Rank Fusion (RRF):** $\\text{score}(d) = \\frac{w_{\\text{dense}}}{k + r_{\\text{dense}}(d)} + \\frac{w_{\\text{sparse}}}{k + r_{\\text{sparse}}(d)}$ (default $k = 60$). Zero score-scale tuning; extremely robust default.
2. **Convex Linear Combination:** $\\alpha \\cdot \\hat{s}_{\\text{dense}}(d) + (1 - \\alpha) \\cdot \\hat{s}_{\\text{BM25}}(d)$ after min-max or z-score normalization. Preserves exact score margins when tuned on a labeled validation set (e.g., $\\alpha = 0.7$), but brittle if score distributions shift.

---

## 2. The Production Retrieval & Reranking Funnel

\`\`\`mermaid
flowchart LR
    UQ["User Query +<br/>Chat History"] --> QT["Query Transform<br/>(Rewrite / Multi-Query / HyDE)<br/>+ Self-Query Filter"]
    QT --> DENSE["Dense ANN Search<br/>(Top-50)"]
    QT --> SPARSE["BM25 / SPLADE<br/>(Top-50)"]
    DENSE --> RRF["RRF Hybrid Fusion<br/>(Top-40 Unique)"]
    SPARSE --> RRF
    RRF --> RERANK["Cross-Encoder Reranker<br/>(BGE-Reranker / Cohere)<br/>-> Top-6"]
    RERANK --> PARENT["Parent-Doc Expansion &<br/>Contextual Compression"]
    PARENT --> ORDER["Long-Context Reordering<br/>(Mitigate Lost-in-the-Middle)"]
    ORDER --> GEN["LLM Generator"]
\`\`\`

---

## 3. Query Transformation Techniques

Raw user queries are often conversational, underspecified, or misaligned with how documentation is written.

| Technique | What It Does | When to Use | Latency / Cost Tradeoff |
| :--- | :--- | :--- | :--- |
| **Conversational Query Rewriting** | Rewrites \`"What about for Enterprise?"\` using chat history into \`"What is the SLA uptime guarantee for the Enterprise plan?"\` | **Always** in multi-turn chat RAG | +1 fast small-LLM call (~150ms) |
| **Query Expansion** | Adds domain synonyms/acronyms (\`"k8s"\` -> \`"k8s Kubernetes pod"\`) | Technical corpora with abbreviations | Minimal (fast LLM or thesaurus) |
| **Multi-Query Retrieval** | Generates 3–4 diverse phrasings of a complex question, retrieves for each in parallel, fuses via RRF | Broad or ambiguous questions | 1 LLM call + parallel DB lookups |
| **Step-Back Prompting** | Abstracts a hyper-specific question into a higher-level principle query to retrieve foundational context | Troubleshooting & scientific reasoning | +1 LLM call + parallel search |
| **HyDE (Hypothetical Document Embeddings)** | Asks an LLM to hallucinate a plausible answer passage, embeds that *hypothetical answer* (instead of the short question), and searches the vector DB | Asymmetric Q->A gap where queries look very different from answers | Higher latency; **dangerous if LLM hallucinates wrong domain jargon/acronyms** |
| **Self-Querying Metadata Extraction** | Uses structured output (JSON schema) to extract filters (\`year=2025, region="EU"\`) + semantic query from natural language | Queries with dates, authors, departments, prices | +1 fast structured-output call; validate against allowed schema! |

---

## 4. Cross-Encoder Reranking & Lost-in-the-Middle

### Why Reranking Is the Highest-ROI Upgrade in RAG
Hybrid retrieval optimizes for **Recall@50** (making sure the answer is somewhere in the top 50). A **Cross-Encoder Reranker** (\`BAAI/bge-reranker-v2-m3\`, \`Cohere Rerank 3.5\`, \`FlashRank\`, \`ms-marco-MiniLM-L-6-v2\`) optimizes for **Precision@5 / NDCG@5** by scoring each \`(query, chunk)\` pair with full token-level cross-attention.

- **Relevance Thresholding:** Apply a calibrated reranker score floor (e.g., sigmoid score \`< 0.15\`). If *zero* chunks pass the floor, trigger a fallback or abstain (\`"I could not find this in the knowledge base"\`) instead of forcing the LLM to hallucinate from irrelevant garbage.
- **Lost-in-the-Middle Reordering:** LLMs exhibit a U-shaped attention curve—attending strongest to the **beginning** and **end** of the prompt while neglecting the middle. After reranking, place the #1 and #2 most relevant chunks at the **start and end** of the context block, with lower-ranked chunks in the middle (or keep total chunks compact, e.g., top 5–8).

---

## 5. Contextual Compression

Even top-5 parent chunks often contain 60–80% off-topic sentences that inflate token costs and distract the LLM. **Contextual Compression** filters chunks down to only query-relevant spans before generation:
- **Extractive Sentence Reranking:** Split top-5 chunks into sentences and keep only sentences above a lightweight cross-encoder threshold (fast, preserves verbatim quotes & citations).
- **Token-Level Compression (LLMLingua-2):** Uses a small BERT/XLM-RoBERTa classifier to drop low-information filler tokens (2x–5x prompt compression with minimal accuracy loss).
- **LLM Extractor:** Only use when latency budget is generous; risk of subtly altering numbers or quotes.

---

## 6. Hands-On Python: Hybrid BM25 + Dense + RRF + Cross-Encoder Reranker

\`\`\`python
import math
import re
from collections import Counter
from dataclasses import dataclass
from typing import Dict, List, Tuple
import numpy as np

@dataclass
class DocChunk:
    chunk_id: str
    parent_id: str
    text: str
    metadata: Dict[str, str]

class SimpleBM25:
    """Zero-dependency BM25 retriever for hybrid search pipelines."""
    def __init__(self, docs: List[DocChunk], k1: float = 1.5, b: float = 0.75):
        self.docs = docs
        self.k1 = k1
        self.b = b
        self.tokenized = [self._tokenize(d.text) for d in docs]
        self.doc_lens = [len(t) for t in self.tokenized]
        self.avgdl = sum(self.doc_lens) / max(1, len(self.doc_lens))
        self.df: Counter[str] = Counter()
        for tokens in self.tokenized:
            for term in set(tokens):
                self.df[term] += 1
        self.n_docs = len(docs)

    @staticmethod
    def _tokenize(text: str) -> List[str]:
        return re.findall(r"[a-z0-9_\\-]+", text.lower())

    def search(self, query: str, top_k: int = 20) -> List[Tuple[str, float]]:
        q_terms = self._tokenize(query)
        scores: List[Tuple[str, float]] = []
        for idx, tokens in enumerate(self.tokenized):
            tf = Counter(tokens)
            dl = self.doc_lens[idx]
            score = 0.0
            for t in q_terms:
                if t not in tf:
                    continue
                idf = math.log(1 + (self.n_docs - self.df[t] + 0.5) / (self.df[t] + 0.5))
                num = tf[t] * (self.k1 + 1)
                den = tf[t] + self.k1 * (1 - self.b + self.b * dl / self.avgdl)
                score += idf * (num / den)
            if score > 0:
                scores.append((self.docs[idx].chunk_id, score))
        scores.sort(key=lambda x: x[1], reverse=True)
        return scores[:top_k]

class HybridRerankRetriever:
    def __init__(self, docs: List[DocChunk], doc_embeddings: np.ndarray):
        self.docs = docs
        self.doc_map = {d.chunk_id: d for d in docs}
        # L2-normalize dense embeddings once
        norms = np.linalg.norm(doc_embeddings, axis=1, keepdims=True)
        self.doc_vecs = doc_embeddings / np.clip(norms, 1e-12, None)
        self.bm25 = SimpleBM25(docs)

    def _dense_search(self, query_vec: np.ndarray, top_k: int = 20) -> List[Tuple[str, float]]:
        q = query_vec / max(1e-12, float(np.linalg.norm(query_vec)))
        sims = self.doc_vecs @ q
        top_idx = np.argsort(sims)[::-1][:top_k]
        return [(self.docs[i].chunk_id, float(sims[i])) for i in top_idx]

    @staticmethod
    def rrf_fuse(
        ranked_lists: List[List[Tuple[str, float]]],
        weights: List[float] | None = None,
        k: int = 60,
    ) -> List[Tuple[str, float]]:
        weights = weights or [1.0] * len(ranked_lists)
        fused: Dict[str, float] = {}
        for lst, w in zip(ranked_lists, weights):
            for rank, (cid, _) in enumerate(lst, start=1):
                fused[cid] = fused.get(cid, 0.0) + w / (k + rank)
        return sorted(fused.items(), key=lambda x: x[1], reverse=True)

    def retrieve(
        self,
        query: str,
        query_vec: np.ndarray,
        tenant_id: str,
        top_k_fused: int = 20,
        top_k_final: int = 5,
        reranker=None,  # Optional sentence_transformers.CrossEncoder
        min_rerank_score: float = -2.0,
    ) -> List[Tuple[DocChunk, float]]:
        dense_hits = self._dense_search(query_vec, top_k=top_k_fused * 2)
        bm25_hits = self.bm25.search(query, top_k=top_k_fused * 2)

        # Enforce strict metadata filter before fusion
        dense_hits = [h for h in dense_hits if self.doc_map[h[0]].metadata.get("tenant_id") == tenant_id]
        bm25_hits = [h for h in bm25_hits if self.doc_map[h[0]].metadata.get("tenant_id") == tenant_id]

        fused = self.rrf_fuse([dense_hits, bm25_hits], weights=[1.0, 1.0])[:top_k_fused]
        candidates = [self.doc_map[cid] for cid, _ in fused]

        if reranker is None or not candidates:
            return [(self.doc_map[cid], score) for cid, score in fused[:top_k_final]]

        # Stage-2 Cross-Encoder reranking + score floor thresholding
        pairs = [(query, c.text) for c in candidates]
        scores = reranker.predict(pairs)
        reranked = [
            (doc, float(s))
            for doc, s in zip(candidates, scores)
            if float(s) >= min_rerank_score
        ]
        reranked.sort(key=lambda x: x[1], reverse=True)
        return reranked[:top_k_final]
\`\`\`
`,
      keyConcepts: [
        'Hybrid Search (Dense + BM25/SPLADE fused via RRF) covers both conceptual paraphrases and exact lexical identifiers/SKUs',
        'Conversational Query Rewriting is mandatory in multi-turn chat RAG to resolve pronouns and elliptical follow-ups before embedding',
        'HyDE bridges query-passage asymmetry by embedding a hypothetical answer, but risks drift on proprietary domain jargon',
        'Cross-Encoder Reranking is the highest-ROI precision boost in RAG, and provides calibrated scores for low-confidence abstention',
        'Mitigate Lost-in-the-Middle by keeping final context compact (top 5–8) and placing top-ranked chunks at the edges of the context block',
      ],
      quickRevision: [
        'BM25 parameters: k1 (~1.2–1.5) controls term-frequency saturation; b (~0.75) controls document-length normalization.',
        'RRF uses k=60 to smoothly blend incompatible dense cosine and BM25 score scales.',
        'Self-querying extracts structured metadata filters from user text—always validate against an allowlist schema.',
        'Multi-query generates 3–4 query paraphrases, runs parallel lookups, and merges via RRF.',
        'Contextual compression trims off-topic sentences to save tokens and reduce LLM distraction.',
      ],
      commonMistakes: [
        'Embedding raw conversational follow-ups like "What about the second option?" without rewriting them into standalone queries.',
        'Running HyDE on proprietary internal error codes or acronyms, causing the LLM to hallucinate plausible-sounding nonsense that pulls the wrong chunks.',
        'Skipping a reranker score threshold, forcing the LLM to answer from irrelevant top-5 chunks when the answer is not in the corpus.',
        'Retrieving top-30 noisy chunks without reranking and dumping all 30 into the prompt, degrading answer quality via distraction.',
      ],
      realWorldApplications: [
        'Customer support chatbots using conversational query rewriting + BM25/Dense RRF + Cohere Rerank',
        'Developer docs search combining exact API symbol matching (BM25) with semantic search and cross-encoder reranking',
        'Legal discovery tools using self-querying date/jurisdiction filters + extractive contextual compression',
      ],
      interviewQuestions: [
        {
          id: 'm11-c2-iq1',
          level: 'Beginner',
          question: 'Why does hybrid search (Dense + BM25) consistently beat pure dense vector search in enterprise RAG?',
          directAnswer:
            'Dense embeddings capture semantic meaning and paraphrases but miss exact keywords, error codes, SKUs, and rare acronyms; BM25 captures exact lexical matches with zero vocabulary drift. Fusing both via RRF gets the best of both worlds.',
          explanation:
            'If a user searches for "error E-4092 timeout", a dense encoder may match generic timeout troubleshooting pages while missing the exact page containing "E-4092". Conversely, if a user asks "how do I reset my login?", BM25 misses a doc titled "Password Recovery Procedure". Running both in parallel and fusing via RRF systematically lifts Recall@20 by 10–25% across diverse enterprise query mixes.',
          realWorldContext:
            'Every major production RAG stack (Elastic, Weaviate, Qdrant, Azure AI Search) now defaults to hybrid dense+sparse retrieval rather than pure dense search.',
          followUps: [
            'How does SPLADE compare to BM25 as the sparse leg of hybrid search?',
            'When might you weight the dense retriever higher than BM25 in RRF?',
          ],
          commonMistakes: [
            'Adding raw BM25 scores directly to cosine similarities without normalization or RRF.',
            'Assuming newer frontier embedding models completely eliminate the need for lexical search.',
          ],
        },
        {
          id: 'm11-c2-iq2',
          level: 'Intermediate',
          question: 'Explain how HyDE (Hypothetical Document Embeddings) works, and describe a concrete scenario where HyDE hurts retrieval.',
          directAnswer:
            'HyDE prompts an LLM to generate a hypothetical answer to the user query, embeds that synthetic passage instead of the raw query, and searches the vector index for similar real passages. It hurts retrieval when the query asks about private/proprietary acronyms, internal codebases, or post-cutoff facts that the LLM hallucinates incorrectly.',
          explanation:
            'Short user questions live in a slightly different region of embedding space than detailed factual paragraphs. Generating a hypothetical passage maps the query into document-style language. However, if a user asks "What is Project Chimera SLA?", the LLM has no knowledge of internal "Project Chimera" and may hallucinate text about Greek mythology or a generic cloud service—dragging the embedding vector completely away from the real internal runbook.',
          realWorldContext:
            'Teams selectively trigger HyDE only for broad conceptual or academic queries (via a lightweight router) and disable it for entity/SKU/internal-jargon queries.',
          followUps: [
            'How can you combine HyDE with the original query to limit hallucination damage?',
            'What is the latency impact of HyDE in a streaming chat UI?',
          ],
          commonMistakes: [
            'Applying HyDE unconditionally to every query, adding 500ms+ latency and degrading exact-entity queries.',
            'Passing the hypothetical document itself to the final generator LLM (never do this—use it ONLY for retrieval!).',
          ],
        },
        {
          id: 'm11-c2-iq3',
          level: 'Advanced',
          question: 'Your RAG pipeline retrieves top-50 via hybrid search and reranks to top-5 with a Cross-Encoder, but p99 retrieval latency is 450ms and needs to be under 150ms. How do you optimize it without sacrificing NDCG@5?',
          directAnswer:
            'Profile stage-by-stage latency, then optimize the reranker (batching on GPU/ONNX/TensorRT-INT8, reducing candidate pool from 50 to 20–25, switching to a distilled fast reranker like MiniLM/FlashRank or BGE-Reranker-v2-Mini, and truncating candidate length to 256–384 tokens) while running dense + BM25 + query rewrite asynchronously.',
          explanation:
            'Cross-encoder reranking over 50 long chunks on CPU easily consumes 350–400ms. Key optimizations: (1) Measure Recall@20 vs Recall@50—if Recall@20 is within 1% of Recall@50, halving the rerank pool immediately cuts rerank latency by 2x. (2) Export the cross-encoder to ONNX Runtime / TensorRT with FP16 or INT8 dynamic quantization on a small GPU (T4/L4) to score 25 pairs in ~15–25ms. (3) Truncate chunks passed to the reranker to their highest-signal 256–384 tokens (full parent is still passed to the LLM). (4) Parallelize dense + BM25 + metadata lookups via asyncio.',
          realWorldContext:
            'Production latency budgets typically allocate ~20ms to embedding, ~25ms to parallel hybrid search, ~35ms to GPU/ONNX reranking, leaving <80ms total retrieval time before LLM TTFT.',
          followUps: [
            'How would you use Matryoshka embeddings or ColBERT as an alternative to heavy cross-encoder reranking?',
            'How do you monitor reranker latency and score calibration in production?',
          ],
          commonMistakes: [
            'Dropping the reranker entirely instead of optimizing batch size, model size, and ONNX/GPU inference.',
            'Running dense search and BM25 sequentially instead of concurrently.',
          ],
        },
        {
          id: 'm11-c2-iq4',
          level: 'Senior',
          question: 'You added Self-Querying (LLM extracting metadata filters like date, author, product from natural language), and suddenly 15% of queries return zero results. Diagnose why and redesign it safely.',
          directAnswer:
            'LLM-extracted hard metadata filters are brittle due to schema/value mismatches (e.g., filtering product="Pro Plan" when DB stores "pro_tier") and overly strict conjunctive filters. Fix it with enum-constrained schemas, fuzzy/canonical value mapping, soft boosting instead of hard filtering for uncertain attributes, and automatic filter relaxation on low-hit fallback.',
          explanation:
            'Hard metadata filters act as boolean gates—one mismatched string returns 0 results. Production-grade Self-Querying requires: (1) Strict separation between **security filters** (tenant_id, ACLs—always hard, server-derived, never relaxed) and **user-intent filters** (date, product, category). (2) Constrain LLM extraction using JSON Schema enums populated from actual DB distinct values + a normalization lookup map. (3) Convert uncertain intent filters into soft score boosts rather than hard exclusions. (4) Implement automatic fallback: if a hard intent filter returns <3 chunks above threshold, log the mismatch and automatically retry with the intent filter relaxed (keeping security filters intact!).',
          realWorldContext:
            'This exact failure mode ("zero-result cliff from over-eager self-querying") is one of the most common regressions teams hit when moving from Naive RAG to Advanced RAG.',
          followUps: [
            'How do you keep the LLM enum list fresh when new products or categories are added to the database?',
            'Should a date mention like "recent outages" be a hard filter or a time-decay scoring boost?',
          ],
          commonMistakes: [
            'Relaxing security/tenant filters during zero-result fallback (catastrophic data breach!).',
            'Letting an LLM invent free-form filter values without validating against actual indexed metadata values.',
          ],
        },
      ],
      quiz: [
        {
          id: 'm11-c2-q1',
          question: 'In a multi-turn RAG chatbot, the user asks "What are its rate limits?" after discussing the Payments API. What technique must run BEFORE vector retrieval?',
          options: [
            'Product Quantization',
            'Conversational Query Rewriting (coreference resolution into a standalone query)',
            'Binary Quantization',
            'Lost-in-the-Middle reordering',
          ],
          correctIndex: 1,
          explanation:
            'Embedding "What are its rate limits?" directly fails because "its" has no meaning without the prior turn. Query rewriting turns it into "What are the rate limits for the Payments API?".',
        },
        {
          id: 'm11-c2-q2',
          question: 'What is the main risk of using HyDE (Hypothetical Document Embeddings) on an internal company codebase or proprietary acronym corpus?',
          options: [
            'HyDE cannot work with cosine similarity',
            'The LLM may hallucinate wrong meanings for proprietary acronyms, pulling the query embedding away from the true internal documents',
            'HyDE deletes BM25 indexes',
            'HyDE increases vector dimensionality',
          ],
          correctIndex: 1,
          explanation:
            'Because the LLM lacks knowledge of internal proprietary terms, its hypothetical answer can introduce misleading vocabulary that degrades retrieval.',
        },
        {
          id: 'm11-c2-q3',
          question: 'How does Lost-in-the-Middle reordering arrange the final reranked chunks before passing them to the LLM?',
          options: [
            'Sorts chunks alphabetically by document title',
            'Places the highest-scoring chunks at the very beginning and very end of the context, and lower-scoring chunks in the middle',
            'Randomizes chunk order to reduce overfitting',
            'Places all highest-scoring chunks strictly in the middle',
          ],
          correctIndex: 1,
          explanation:
            'LLMs attend most strongly to the start and end of long prompts (primacy/recency effect), so placing top-ranked evidence at the boundaries improves faithfulness.',
        },
        {
          id: 'm11-c2-q4',
          question: 'In BM25, what is the purpose of the k1 hyperparameter?',
          options: [
            'Sets the HNSW graph degree',
            'Controls term-frequency saturation so repeating a word many times has diminishing returns',
            'Controls the RRF fusion smoothing constant',
            'Sets the minimum cosine similarity threshold',
          ],
          correctIndex: 1,
          explanation:
            'k1 (typically 1.2–1.5) saturates term frequency so spammy repetition of a keyword does not linearly inflate a document score.',
        },
      ],
      flashcards: [
        {
          id: 'm11-c2-fc1',
          front: 'What is the difference between Multi-Query Retrieval and Step-Back Prompting?',
          back: 'Multi-Query generates parallel paraphrases at the same specificity level to boost recall; Step-Back abstracts a hyper-specific query into a broader foundational principle query to retrieve background rules.',
          tag: 'Query Transforms',
        },
        {
          id: 'm11-c2-fc2',
          front: 'Why should you apply a minimum score threshold after Cross-Encoder reranking?',
          back: 'If no retrieved chunk exceeds the relevance floor, the system can abstain or trigger a fallback (e.g., web search) instead of forcing the LLM to hallucinate from irrelevant context.',
          tag: 'Reranking',
        },
        {
          id: 'm11-c2-fc3',
          front: 'What is Contextual Compression in RAG?',
          back: 'Trimming retrieved chunks down to only query-relevant sentences or tokens (via extractive sentence rerankers or LLMLingua) before generation to cut cost, latency, and noise.',
          tag: 'Post-Retrieval',
        },
        {
          id: 'm11-c2-fc4',
          front: 'What is the golden rule when implementing Self-Querying fallback relaxation?',
          back: 'You may relax LLM-extracted user-intent filters (date, category) on zero results, but NEVER relax server-enforced security/ACL/tenant filters.',
          tag: 'Safety & Filtering',
        },
      ],
    },
    {
      id: 'm11-c3',
      moduleId: 'm11',
      number: '11.3',
      title: 'Advanced RAG Architectures',
      subtitle:
        'CRAG, Self-RAG, Adaptive RAG, Agentic RAG, GraphRAG, Multimodal RAG (ColPali/VLM), hierarchical retrieval, query routing, iterative multi-hop RAG, and debugging playbooks',
      difficulty: 'Expert',
      estimatedMinutes: 120,
      prerequisites: ['11.2 Retrieval Engineering & Reranking', 'Tool Calling & Agent Loops'],
      topicsCovered: [
        'Corrective RAG (CRAG): retrieval grading, knowledge refinement, and web fallback',
        'Self-RAG: on-demand retrieval and reflection tokens ([Retrieve], [ISREL], [ISSUP], [ISUSE])',
        'Adaptive RAG: routing by query complexity (No-RAG, Single-Step, Multi-Step)',
        'Agentic RAG: ReAct/tool-calling agents orchestrating vector, SQL, API, and web tools',
        'GraphRAG & Knowledge Graph Retrieval: entity extraction, Leiden communities, local vs global search',
        'Multimodal RAG: VLM captioning vs ColPali late-interaction PDF page embeddings',
        'Hierarchical retrieval, semantic query routing, and iterative multi-hop retrieval (IRCoT, FLARE)',
        'Production RAG debugging scenarios and root-cause playbooks',
      ],
      content: `## 1. Beyond Single-Shot RAG

Standard Retrieve-Then-Read pipelines fail on four classes of real-world queries:
1. **Unanswerable / Low-Quality Retrieval:** The vector DB returns noisy chunks and the LLM hallucinates anyway -> **Corrective RAG (CRAG)** & **Self-RAG**.
2. **Global Sensemaking Questions:** \`"What are the top 5 recurring systemic risks across all 400 incident postmortems?"\` (top-5 chunks cannot summarize 400 docs!) -> **GraphRAG** or **Hierarchical Summary Indexing**.
3. **Multi-Hop & Cross-System Queries:** \`"Which customers on our legacy plan had P1 outages last month?"\` (needs CRM SQL + Incident Vector DB) -> **Agentic RAG** & **Iterative Retrieval**.
4. **Visual-Heavy Documents:** Architecture diagrams, scanned invoices, slide decks, and charts -> **Multimodal RAG (ColPali / VLM)**.

---

## 2. Corrective RAG (CRAG), Self-RAG & Adaptive RAG

### Corrective RAG (CRAG)
CRAG inserts a lightweight **Retrieval Evaluator** between retrieval and generation that grades the retrieved set into three buckets:
- **Correct:** High confidence -> run **Decompose-Then-Recompose** knowledge strip filtering (keep only relevant strips) -> generate.
- **Incorrect:** Irrelevant chunks -> discard local chunks, rewrite query, and trigger **external fallback** (e.g., web search or escalation tool).
- **Ambiguous:** Partial signal -> combine refined local strips **plus** fallback search results.

### Self-RAG
Self-RAG trains (or prompts) the LLM to emit special **reflection tokens** controlling its own retrieval and verification loop:
- \`[Retrieve]\`: Should I retrieve external knowledge for this step, or answer directly?
- \`[ISREL]\`: Is each retrieved passage actually relevant to the query?
- \`[ISSUP]\`: Is my generated claim *fully supported* by the passage?
- \`[ISUSE]\`: Is the final answer useful (1–5)?
Candidates are scored by a weighted combination of fluency and reflection token probabilities, rejecting unsupported generations automatically.

### Adaptive RAG
Not every query needs a 6-step agent loop! **Adaptive RAG** uses a fast classifier/router to match compute to query complexity:
- **Simple / Conversational (\`"Hi"\`, \`"Rewrite this email"\`):** **No Retrieval** (direct LLM, lowest latency).
- **Single-Hop Factual (\`"What is our PTO policy?"\`):** **Single-Step Hybrid RAG**.
- **Complex Multi-Hop (\`"Compare Q3 vs Q4 churn drivers across EMEA and APAC"\`):** **Iterative / Agentic Multi-Step RAG**.

\`\`\`mermaid
flowchart TD
    Q["Incoming Query"] --> ROUTE{"Adaptive Query Router"}
    ROUTE -->|"Conversational / General"| NORAG["Direct LLM<br/>(No Retrieval)"]
    ROUTE -->|"Single-Hop Fact"| RET["Hybrid Search + Rerank"]
    ROUTE -->|"Multi-Hop / Cross-Source"| AGENT["Agentic Loop<br/>(Vector + SQL + API Tools)"]

    RET --> GRADE{"CRAG Retrieval Evaluator"}
    GRADE -->|"Correct"| REFINE["Knowledge Strip Refinement"]
    GRADE -->|"Ambiguous"| BOTH["Refine Local + Web/Fallback"]
    GRADE -->|"Incorrect"| FALLBACK["Query Rewrite + Fallback Search"]

    REFINE --> GEN["Grounded LLM Generation"]
    BOTH --> GEN
    FALLBACK --> GEN
    AGENT --> GEN
    GEN --> CHECK{"Self-RAG / Support Check"}
    CHECK -->|"Supported"| OUT["Final Cited Response"]
    CHECK -->|"Unsupported"| RETRY["Regenerate or Abstain"]
\`\`\`

---

## 3. Agentic RAG & Iterative Multi-Hop Retrieval

In **Agentic RAG**, retrieval is exposed as **tools** (\`search_docs\`, \`query_billing_sql\`, \`get_github_pr\`, \`web_search\`) to a reasoning agent:
- The agent decomposes a complex question into sub-questions, selects the right tool per sub-question, inspects retrieved evidence, and **iterates** if information is missing.
- **IRCoT (Interleaving Retrieval with Chain-of-Thought):** Alternates reasoning steps with retrieval—each CoT thought generates the next targeted search query for multi-hop QA.
- **FLARE (Forward-Looking Active Retrieval):** Generates token-by-token; whenever the model outputs low-probability (uncertain) tokens, it pauses, turns that uncertain sentence into a search query, retrieves fresh facts, and regenerates the sentence.
- **Production Guardrail:** Always cap agentic RAG with a strict **\`max_steps\`** (e.g., 3–5 tool calls), **token/cost budget**, and **wall-clock timeout** so loops cannot spiral.

---

## 4. GraphRAG & Knowledge Graph Retrieval

Standard vector RAG retrieves **isolated local chunks**—it is blind to global corpus-wide themes and multi-hop entity relationships.

**Microsoft GraphRAG** builds a structured knowledge graph offline at ingestion time:
1. **Entity & Relation Extraction:** An LLM extracts entities (\`Service\`, \`Incident\`, \`Team\`, \`Customer\`) and typed edges (\`CAUSED_BY\`, \`DEPENDS_ON\`) across all chunks.
2. **Hierarchical Community Detection (Leiden Algorithm):** Partitions the graph into nested communities of densely connected entities.
3. **Community Summarization:** Generates bottom-up LLM summaries for every community at each hierarchy level.

\`\`\`mermaid
flowchart LR
    subgraph Offline["Offline GraphRAG Indexing"]
        CH["Chunks"] --> EXT["LLM Entity &<br/>Relation Extraction"]
        EXT --> KG["Knowledge Graph"]
        KG --> LEIDEN["Leiden Community<br/>Detection"]
        LEIDEN --> CSUM["Hierarchical<br/>Community Summaries"]
    end

    subgraph Online["Online Query Routing"]
        GQ["Global Theme Query<br/>('Top systemic risks?')"] --> MAP["Map-Reduce over<br/>Community Summaries"]
        LQ["Local Multi-Hop Query<br/>('What depends on AuthSvc?')"] --> TRAV["Entity Match +<br/>2-Hop Graph Traversal + Chunks"]
    end

    CSUM --> MAP
    KG --> TRAV
\`\`\`

- **Local Search:** Matches query entities into the graph, traverses 1–2 hops of connected nodes/edges + linked source chunks—solving multi-hop entity questions.
- **Global Search:** Runs parallel Map-Reduce over Leiden community summaries—solving corpus-wide sensemaking questions impossible for top-K vector search.
- **Tradeoff:** GraphRAG indexing is **expensive** (many LLM calls per document) and slower to update incrementally. Use it selectively for high-value corpora (intelligence, legal discovery, complex root-cause repositories) alongside standard vector RAG—not as a blanket replacement.

---

## 5. Multimodal RAG & Hierarchical Retrieval

### Multimodal RAG Approaches
Enterprise PDFs, slide decks, and manuals encode critical facts inside **charts, diagrams, and scanned layouts**:
1. **Caption-and-Embed (Text-Unified):** Use a Vision-LLM (VLM) at ingestion to generate detailed textual descriptions of every chart/image, embed the captions, and optionally pass the raw image to a multimodal generator LLM at query time.
2. **Multimodal Shared Space (CLIP / SigLIP):** Embed images and text into the same vector space (works well for natural photos, weaker for dense text charts/tables).
3. **ColPali (Visual Document Retrieval — State of the Art for PDFs):** Skips brittle OCR/PDF parsing completely! Renders every PDF page as an image, encodes it with a Vision-Language Model into **multi-vector patch embeddings** (late interaction MaxSim, like ColBERT), retrieves the top-K visual pages directly, and passes the **page images** straight to a multimodal LLM (Gemini/GPT-4o/Claude).

### Hierarchical Retrieval & Semantic Routing
- **Hierarchical Retrieval:** Two-level index—first search **document-level summaries** to pick the top-3 relevant documents, then search **chunks strictly within those 3 documents** (great for massive multi-manual corpora).
- **Semantic Query Routing:** Compare the query embedding against precomputed route centroid embeddings (\`billing_route\`, \`code_route\`, \`hr_route\`) in <2ms (zero LLM latency!) to pick the right index or prompt template.

---

## 6. Production RAG Debugging Scenarios

| Symptom in Production | Likely Root Cause | Diagnostic Check | Fix |
| :--- | :--- | :--- | :--- |
| **LLM says "I don't know" even though the answer is in the docs** | Retrieval failure (chunking broke context, acronym missed, or filter too strict) | Inspect raw Stage-1 top-50 and Stage-2 top-5 chunks | Add hybrid BM25+RRF, fix chunking/breadcrumbs, check metadata filters |
| **Answer is in top-20 but not top-5** | Weak bi-encoder ranking precision | Check Recall@20 vs Recall@5 | Add a Cross-Encoder reranker (BGE/Cohere) |
| **LLM hallucinates numbers from a financial table** | PDF parser scrambled table columns or split headers from rows | Inspect stored chunk text verbatim | Switch to Docling/VLM parser + intact Markdown table payload |
| **Multi-hop questions only answer half the question** | Single-shot retrieval cannot find the bridge entity | Trace which hop is missing | Switch to Iterative/Agentic RAG or GraphRAG local search |
| **Global summary questions miss 90% of documents** | Top-K vector search only sees K local snippets | Check query intent class | Route global sensemaking queries to GraphRAG community summaries or hierarchical doc summaries |

---

## 7. Hands-On Python: Adaptive + Corrective RAG (CRAG) Orchestrator

\`\`\`python
from dataclasses import dataclass
from enum import Enum
from typing import Callable, List, Literal

class RouteType(str, Enum):
    DIRECT = "direct"
    SINGLE_HOP_RAG = "single_hop_rag"
    MULTI_HOP_AGENT = "multi_hop_agent"

class Grade(str, Enum):
    CORRECT = "correct"
    AMBIGUOUS = "ambiguous"
    INCORRECT = "incorrect"

@dataclass
class RetrievedChunk:
    chunk_id: str
    text: str
    rerank_score: float

class AdaptiveCRAGPipeline:
    """
    Production-style Adaptive + Corrective RAG state machine:
      1. Route by query complexity (No-RAG / Single-Hop / Multi-Hop)
      2. Retrieve + grade relevance (Correct / Ambiguous / Incorrect)
      3. Trigger query rewrite + fallback search if local retrieval fails
      4. Enforce strict max_hops budget
    """
    def __init__(
        self,
        router_fn: Callable[[str], RouteType],
        local_retrieve_fn: Callable[[str], List[RetrievedChunk]],
        fallback_search_fn: Callable[[str], List[RetrievedChunk]],
        rewrite_fn: Callable[[str], str],
        generate_fn: Callable[[str, List[RetrievedChunk]], str],
        high_threshold: float = 0.65,
        low_threshold: float = 0.25,
    ):
        self.router_fn = router_fn
        self.local_retrieve_fn = local_retrieve_fn
        self.fallback_search_fn = fallback_search_fn
        self.rewrite_fn = rewrite_fn
        self.generate_fn = generate_fn
        self.high_threshold = high_threshold
        self.low_threshold = low_threshold

    def _grade_retrieval(self, chunks: List[RetrievedChunk]) -> Grade:
        if not chunks:
            return Grade.INCORRECT
        max_score = max(c.rerank_score for c in chunks)
        if max_score >= self.high_threshold:
            return Grade.CORRECT
        if max_score >= self.low_threshold:
            return Grade.AMBIGUOUS
        return Grade.INCORRECT

    def run(self, query: str) -> dict:
        route = self.router_fn(query)
        if route == RouteType.DIRECT:
            return {"route": route.value, "grade": None, "answer": self.generate_fn(query, [])}

        local_chunks = self.local_retrieve_fn(query)
        grade = self._grade_retrieval(local_chunks)

        if grade == Grade.CORRECT:
            context = [c for c in local_chunks if c.rerank_score >= self.low_threshold]
        elif grade == Grade.AMBIGUOUS:
            rewritten = self.rewrite_fn(query)
            fallback_chunks = self.fallback_search_fn(rewritten)
            context = [c for c in local_chunks if c.rerank_score >= self.low_threshold] + fallback_chunks
        else:  # INCORRECT -> discard noisy local chunks, rewrite + fallback
            rewritten = self.rewrite_fn(query)
            context = self.fallback_search_fn(rewritten)

        answer = self.generate_fn(query, context)
        return {
            "route": route.value,
            "grade": grade.value,
            "used_chunks": [c.chunk_id for c in context],
            "answer": answer,
        }
\`\`\`
`,
      keyConcepts: [
        'CRAG grades retrieval quality (Correct / Ambiguous / Incorrect) to filter noise and trigger query rewrite + fallback search instead of hallucinating',
        'Self-RAG uses reflection tokens ([Retrieve], [ISREL], [ISSUP], [ISUSE]) to verify relevance and claim grounding during generation',
        'Adaptive RAG routes queries by complexity so simple queries skip retrieval while multi-hop queries invoke iterative/agentic loops',
        'GraphRAG uses entity-relation graphs and Leiden community summaries to solve global sensemaking and multi-hop entity traversal',
        'ColPali bypasses brittle PDF/OCR pipelines by indexing visual page patch embeddings and passing raw page images to a multimodal LLM',
      ],
      quickRevision: [
        'CRAG = Retrieval Evaluator + Knowledge Strip Filtering + Web/External Fallback.',
        'GraphRAG Local Search = entity match + graph hops; Global Search = Map-Reduce over Leiden community summaries.',
        'Always cap Agentic RAG with max_steps, token budgets, and wall-clock timeouts.',
        'Semantic Query Routing uses embedding similarity to route in <2ms without an LLM call.',
        'Debug RAG by decoupling retrieval (is the answer in top-20? top-5?) from generation (did the LLM ignore or misread the chunk?).',
      ],
      commonMistakes: [
        'Deploying GraphRAG for simple factual Q&A where hybrid vector RAG + reranking is 10x cheaper, faster, and easier to update.',
        'Building an unbounded Agentic RAG loop with no step cap or fallback, causing 30-second timeouts and runaway token bills.',
        'Running heavy multi-step retrieval on trivial conversational queries ("Thanks!", "Summarize my last message") instead of adding an Adaptive Router.',
        'Using naive OCR on slide decks and chart-heavy financial PDFs instead of VLM captioning or ColPali visual retrieval.',
      ],
      realWorldApplications: [
        'Enterprise legal & M&A due-diligence platforms using GraphRAG to surface cross-contract risk themes',
        'Technical support copilots using Adaptive + CRAG routing (local KB first, web/status-page fallback on low confidence)',
        'Semiconductor and aerospace datasheet assistants using ColPali multimodal retrieval over schematic diagrams and tables',
      ],
      interviewQuestions: [
        {
          id: 'm11-c3-iq1',
          level: 'Beginner',
          question: 'What problem does Corrective RAG (CRAG) solve that standard Naive RAG cannot handle?',
          directAnswer:
            'CRAG detects when local retrieval returns irrelevant or low-confidence chunks and actively corrects course—either filtering out noisy strips or triggering query rewriting and an external fallback (like web search) instead of letting the LLM hallucinate.',
          explanation:
            'In Naive RAG, the generator blindly trusts whatever top-K chunks the vector DB returns. If the answer is missing from the corpus or the query is poorly phrased, those irrelevant chunks poison the prompt and cause confident hallucinations. CRAG adds an explicit retrieval evaluator (Correct / Ambiguous / Incorrect) that gates generation and invokes fallback retrieval when local evidence is weak.',
          realWorldContext:
            'Customer-facing AI assistants use CRAG with a fallback to live API docs or graceful human-handoff escalation whenever local KB reranker scores fall below threshold.',
          followUps: [
            'What model would you use as the CRAG retrieval evaluator to keep latency low?',
            'What should CRAG do in a closed air-gapped enterprise where external web search is forbidden?',
          ],
          commonMistakes: [
            'Assuming CRAG always requires calling a frontier LLM to grade every chunk (a calibrated cross-encoder or small 1B–3B classifier works much faster).',
            'Keeping noisy "Incorrect" local chunks in the prompt alongside fallback results.',
          ],
        },
        {
          id: 'm11-c3-iq2',
          level: 'Intermediate',
          question: 'When does GraphRAG genuinely outperform Vector RAG, and what are its biggest operational drawbacks?',
          directAnswer:
            'GraphRAG excels at corpus-wide global sensemaking ("What are the main themes across 1,000 reports?") and multi-hop entity relationship queries, but suffers from high LLM indexing cost, slow incremental updates, and entity-resolution complexity.',
          explanation:
            'Vector RAG only retrieves top-K local chunks—it cannot synthesize patterns distributed across hundreds of documents. GraphRAG extracts entities/relations and precomputes hierarchical Leiden community summaries so global queries can run Map-Reduce over summaries. However, extracting graphs requires multiple LLM passes per chunk (costly at scale), merging duplicate entity names ("AWS" vs "Amazon Web Services") is non-trivial, and updating a single document can require recomputing community summaries.',
          realWorldContext:
            'Production teams typically run Hybrid Vector RAG for 90% of factual queries and invoke GraphRAG selectively via an Adaptive Router for executive synthesis and multi-hop investigative queries.',
          followUps: [
            'How does LazyGraphRAG reduce the upfront indexing cost of standard GraphRAG?',
            'How do you handle entity resolution (deduplicating entities) during graph construction?',
          ],
          commonMistakes: [
            'Replacing a fast hybrid vector RAG system with GraphRAG for simple FAQ lookup.',
            'Underestimating the LLM token cost of indexing 100,000 documents into a knowledge graph.',
          ],
        },
        {
          id: 'm11-c3-iq3',
          level: 'Advanced',
          question: 'How does ColPali work for Multimodal RAG over complex PDFs, and how does it compare to traditional OCR + layout-parsing pipelines?',
          directAnswer:
            'ColPali renders each PDF page as an image, encodes visual patches directly into multi-vector embeddings using a Vision-Language Model, retrieves pages via ColBERT-style MaxSim late interaction, and feeds the retrieved page images straight to a multimodal LLM—eliminating OCR and layout-parsing errors.',
          explanation:
            'Traditional PDF pipelines chain OCR, layout segmentation, table extraction, and figure captioning—every stage compounds errors on charts, multi-column text, and engineering schematics. ColPali treats retrieval visually end-to-end: a query about "Q3 bar chart peak" directly matches visual patch embeddings of the chart itself. Tradeoffs: higher vector storage footprint (~1,024 vectors per page, mitigated by binary quantization + pooling) and higher VLM generation token cost per page image.',
          realWorldContext:
            'ColPali / ColQwen2 has become the gold standard for RAG over slide decks, financial earnings presentations, and hardware datasheets where charts and visual layout carry half the meaning.',
          followUps: [
            'How can you reduce the storage footprint of ColPali multi-vector page embeddings by 10x–30x?',
            'When is traditional text parsing still preferable to ColPali?',
          ],
          commonMistakes: [
            'Assuming ColPali extracts clean text chunks (it retrieves full page images for a VLM to read).',
            'Ignoring the storage math of ~1,000 vectors per page without binary quantization or token pooling.',
          ],
        },
        {
          id: 'm11-c3-iq4',
          level: 'Senior',
          question: 'You are debugging a production Agentic RAG system where 20% of multi-hop analytical queries either time out after 25 seconds or return partial, hallucinated answers. Walk through your systematic diagnosis and architectural fixes.',
          directAnswer:
            'Instrument step-level tracing to separate routing, tool-call, retrieval, and synthesis failures; then enforce Adaptive Routing, parallel sub-query execution, strict step/timeout budgets, structured tool schemas with clear error feedback, and a final groundedness verifier.',
          explanation:
            'Common root causes in slow/flaky Agentic RAG: (1) Sequential tool calls when sub-questions are independent—fix by enabling parallel tool calling (fan-out/fan-in) to cut 4 sequential hops from 16s to 4s. (2) Agent retrying the exact same failing search query 5 times—fix by deduplicating tool calls and returning explicit feedback ("0 matches for filter X; try broader query"). (3) Over-routing simple queries into the agent loop—fix with a fast Adaptive Router. (4) Missing budget caps—enforce max_steps=4, per-tool timeout=3s, and a graceful partial-answer synthesizer if budget expires. (5) Add OpenTelemetry tracing per span (router, retriever, reranker, LLM) to pinpoint p99 bottlenecks.',
          realWorldContext:
            'Most enterprise "Agentic RAG" latency disasters are solved not by upgrading the LLM, but by parallelizing independent sub-queries and routing 70% of simple queries away from the agent loop.',
          followUps: [
            'How do you unit-test an Agentic RAG router and tool selection deterministically in CI?',
            'When should you use a deterministic state graph (LangGraph / workflow) instead of an open-ended ReAct agent?',
          ],
          commonMistakes: [
            'Debugging only the final prompt without inspecting intermediate tool arguments and retrieved chunks.',
            'Allowing an agent to loop indefinitely without a max_steps or wall-clock budget.',
          ],
        },
      ],
      quiz: [
        {
          id: 'm11-c3-q1',
          question: 'Which GraphRAG query mode is designed to answer corpus-wide sensemaking questions like "What are the top recurring themes across all 500 customer interviews?"',
          options: [
            'Local entity 1-hop search',
            'Global Search using Map-Reduce over Leiden community summaries',
            'Exact BM25 keyword search',
            'Post-filtered HNSW search',
          ],
          correctIndex: 1,
          explanation:
            'Global Search runs parallel Map-Reduce over hierarchical Leiden community summaries to synthesize corpus-wide themes that top-K local chunks cannot cover.',
        },
        {
          id: 'm11-c3-q2',
          question: 'In Self-RAG, what does the [ISSUP] reflection token evaluate?',
          options: [
            'Whether the user query requires retrieval at all',
            'Whether the generated claim is fully supported by the retrieved passage',
            'Whether the vector database index is up to date',
            'Whether the prompt exceeds the context window',
          ],
          correctIndex: 1,
          explanation:
            '[ISSUP] (Is Supported) checks factual entailment/grounding of the generated segment against the retrieved evidence.',
        },
        {
          id: 'm11-c3-q3',
          question: 'What is the primary architectural advantage of ColPali over traditional PDF RAG pipelines?',
          options: [
            'It uses zero GPU compute during indexing',
            'It embeds PDF page images directly into multi-vector visual patches, bypassing brittle OCR and table-layout parsing',
            'It replaces the LLM with a decision tree',
            'It requires less disk space than BM25',
          ],
          correctIndex: 1,
          explanation:
            'ColPali avoids OCR/layout failure modes on charts, diagrams, and multi-column PDFs by matching queries directly against visual page patch embeddings.',
        },
        {
          id: 'm11-c3-q4',
          question: 'What is the main purpose of Adaptive RAG?',
          options: [
            'Dynamically retraining embeddings after every user query',
            'Routing queries by complexity so simple queries skip retrieval, factual queries use single-step RAG, and complex queries invoke multi-step retrieval',
            'Compressing float32 vectors into int8 automatically',
            'Encrypting chunks per tenant',
          ],
          correctIndex: 1,
          explanation:
            'Adaptive RAG matches compute and retrieval depth to query complexity, optimizing both latency/cost on easy queries and accuracy on hard multi-hop queries.',
        },
      ],
      flashcards: [
        {
          id: 'm11-c3-fc1',
          front: 'What are the 3 relevance grades in Corrective RAG (CRAG) and their actions?',
          back: 'Correct -> refine local strips & generate; Ambiguous -> combine refined local strips + fallback search; Incorrect -> discard local chunks, rewrite query & run fallback search.',
          tag: 'CRAG',
        },
        {
          id: 'm11-c3-fc2',
          front: 'How does FLARE (Forward-Looking Active Retrieval) decide when to retrieve?',
          back: 'It monitors token generation probabilities; when the LLM generates low-confidence tokens, FLARE pauses, uses that uncertain span as a retrieval query, and regenerates grounded in fresh evidence.',
          tag: 'Iterative RAG',
        },
        {
          id: 'm11-c3-fc3',
          front: 'What is Semantic Query Routing?',
          back: 'Comparing a query embedding against precomputed route centroid embeddings (<2ms, zero LLM call) to dispatch queries to the right index, SQL tool, or direct-chat path.',
          tag: 'Routing',
        },
        {
          id: 'm11-c3-fc4',
          front: 'Why is Leiden community detection used in Microsoft GraphRAG?',
          back: 'It partitions the extracted entity-relation knowledge graph into hierarchical clusters of densely related concepts so bottom-up LLM summaries can answer global corpus-wide questions.',
          tag: 'GraphRAG',
        },
      ],
    },
    {
      id: 'm11-c4',
      moduleId: 'm11',
      number: '11.4',
      title: 'RAG Evaluation & Production Multi-Tenant RAG',
      subtitle:
        'IR metrics (Recall@K, MRR, NDCG), RAGAS triad, LLM-as-a-Judge, golden datasets, multi-tenant ACL/RBAC, versioning, semantic caching, streaming citations, and full end-to-end Python RAG',
      difficulty: 'Expert',
      estimatedMinutes: 130,
      prerequisites: ['11.1–11.3 RAG Pipeline & Architectures', 'Security / Auth (JWT/RBAC) Basics'],
      topicsCovered: [
        'Decoupled evaluation: Retrieval metrics (Recall@K, Precision@K, MRR, NDCG@K) vs Generation metrics',
        'RAGAS & RAG Triad: Faithfulness, Answer Relevancy, Context Precision, Context Recall',
        'LLM-as-a-Judge: rubrics, bias mitigation, human calibration',
        'Building golden evaluation datasets & CI/CD regression gates',
        'Multi-tenant isolation & document-level ACL/RBAC enforcement',
        'Document versioning, incremental indexing, and atomic tombstoning',
        'Semantic caching (tenant-scoped, high-threshold, TTL invalidation)',
        'Streaming grounded citations & latency/cost optimization',
        'Complete end-to-end Python Multi-Tenant RAG + Evaluation Harness',
      ],
      content: `## 1. Never Evaluate RAG as a Black Box

If a RAG answer is wrong, **you cannot fix it until you know whether Retrieval failed or Generation failed**. Always decouple evaluation into two independent layers:

### Layer 1: Retrieval Metrics (Classic Information Retrieval)
Measured deterministically against labeled relevant chunk/document IDs (fast, cheap, zero LLM noise):

| Metric | Formula / Definition | What It Measures |
| :--- | :--- | :--- |
| **Recall@K** | $\\frac{|\\text{Retrieved}_{1:K} \\cap \\text{Relevant}|}{|\\text{Relevant}|}$ | Did we find the needed evidence in the top $K$? (Primary Stage-1 metric) |
| **Precision@K** | $\\frac{|\\text{Retrieved}_{1:K} \\cap \\text{Relevant}|}{K}$ | What fraction of top-$K$ chunks are actually relevant? (Noise level) |
| **MRR (Mean Reciprocal Rank)** | $\\frac{1}{|Q|} \\sum_{q \\in Q} \\frac{1}{\\text{rank}_q}$ | How high is the **first** relevant chunk ranked? (1.0 = rank 1, 0.5 = rank 2) |
| **NDCG@K** | $\\frac{\\text{DCG}@K}{\\text{IDCG}@K}$, $\\text{DCG}@K = \\sum_{i=1}^K \\frac{2^{\\text{rel}_i} - 1}{\\log_2(i + 1)}$ | Graded relevance quality with logarithmic rank discount (Primary Reranker metric) |

### Layer 2: Generation & RAGAS Triad Metrics
Evaluates how well the LLM synthesizes the retrieved context (via **RAGAS** / **TruLens** / **DeepEval**):

| Metric | Inputs Needed | How It Works | Catches |
| :--- | :--- | :--- | :--- |
| **Faithfulness (Groundedness)** | Answer + Retrieved Context | Decomposes answer into atomic claims; verifies each claim is entailed by context ($\\frac{\\text{supported claims}}{\\text{total claims}}$) | **Hallucinations** & unsupported extrapolations |
| **Answer Relevancy** | Query + Answer | Checks whether the answer directly addresses the user question (e.g., via reverse-question similarity or rubric) | Evasive, incomplete, or off-topic responses |
| **Context Precision** | Query + Context + Ground Truth | Checks whether relevant chunks are ranked above irrelevant noise in the retrieved list | Weak reranking / noisy retrieval |
| **Context Recall** | Ground Truth Answer + Context | Measures what fraction of ground-truth answer claims are attributable to retrieved context | Missing chunks / poor chunking or Recall@K |

---

## 2. LLM-as-a-Judge & Golden Evaluation Datasets

Human annotation does not scale to every PR, so production teams pair **golden datasets** with **LLM-as-a-Judge** in CI/CD:
- **Building a Golden Dataset (100–500 queries):**
  1. Seed 50% from real anonymized production queries + SME-curated ground truth.
  2. Synthesize 30% using a strong LLM over sampled chunks (covering single-hop, multi-hop, tables, and acronyms).
  3. Include **20% adversarial & unanswerable queries** (questions NOT in the corpus, prompt injections inside documents, cross-tenant probe queries) to test abstention and security!
- **Mitigating LLM-Judge Biases:**
  - **Position Bias:** In pairwise comparisons (System A vs System B), swap A/B order and average.
  - **Verbosity Bias:** Instruct the judge explicitly not to reward length; grade against binary or 1–3 point concrete rubrics with chain-of-thought justification.
  - **Self-Preference Bias:** Avoid judging Model X exclusively with Model X; calibrate judge scores against 50–100 human-labeled examples (target Cohen's $\\kappa \\ge 0.75$).

---

## 3. Production Multi-Tenant Architecture & Security (ACL / RBAC)

Security is non-negotiable in enterprise RAG. **Prompt-level instructions ("Do not reveal confidential docs") are NOT a security boundary.** Permissions must be enforced **inside the retrieval query** before any chunk ever reaches the LLM.

\`\`\`mermaid
flowchart LR
    USER["Authenticated Request<br/>(JWT: tenant_id, user_id, groups)"] --> GW["API Gateway / Auth Middleware<br/>(Derives Immutable ACL Filter)"]
    GW --> CACHE{"Tenant-Scoped<br/>Semantic Cache<br/>(sim >= 0.96 + ACL match)"}
    CACHE -->|"Hit"| STREAM["Stream Cached<br/>Cited Response"]
    CACHE -->|"Miss"| RET["Hybrid Search + Rerank<br/>WHERE tenant_id = X<br/>AND acl_groups && user_groups"]
    RET --> GEN["Grounded LLM Generator<br/>(Strict [1],[2] Citations)"]
    GEN --> VERIFY["Post-Stream Citation &<br/>PII Guardrail"]
    VERIFY --> STREAM
\`\`\`

### Three Multi-Tenant Isolation Models
1. **Metadata-Filtered Shared Index (Pooled):** Every chunk carries \`tenant_id\` and \`acl_groups: ["eng", "all_staff"]\`. Server extracts verified JWT claims and injects mandatory filter \`tenant_id == T AND (acl_groups INTERSECTS user_groups)\`. Scales to 10,000+ tenants with low ops cost.
2. **Namespace / Partition-Per-Tenant:** Logical isolation inside a shared cluster (Pinecone namespaces, Qdrant shard keys, Weaviate native multi-tenancy). Fast tenant offboarding (drop partition).
3. **Physical Index / Cluster-Per-Tenant:** Dedicated encryption keys (BYOK/KMS) and zero noisy-neighbor risk for regulated whale enterprise customers (banking, healthcare).

### Document-Level Permission Sync (Late vs. Early Binding)
- **Early Binding (Sync ACLs into Vector DB):** Fast queries, but requires a CDC sync pipeline whenever a user is removed from a Google Drive/SharePoint group.
- **Late Binding (Check ACLs at Query Time):** Query permissions service for retrieved top-K candidates—always fresh, but can cause post-filtering starvation if many top-K docs are unauthorized.
- **Best Practice:** Sync coarse group ACLs into the vector DB (early binding) + verify sensitive docs against the live permission service (hybrid binding).

---

## 4. Versioning, Semantic Caching, Streaming Citations & Optimization

- **Document Versioning & Incremental Indexing:** Never delete old chunks before new chunks are indexed (creates a search blackout window). Instead: upsert new chunks with \`version = V+1\`, then atomically delete chunks where \`doc_id == D AND version < V+1\`.
- **Semantic Caching:** Cache \`(tenant_id, acl_hash, query_embedding) -> response\` in Redis/Qdrant with a **strict cosine threshold ($\\ge 0.95\\text{–}0.97$)** and TTL/document-update invalidation. *Critical:* Always scope cache keys by \`tenant_id\` and \`acl_hash\` so User B never receives User A's cached private answer!
- **Streaming Grounded Citations:** Label each context chunk as \`[1]\`, \`[2]\`, \`[3]\` and instruct the LLM to cite inline immediately after factual claims (\`"MFA is mandatory [1]."\`). Stream tokens to the UI for sub-500ms TTFT, render clickable citation chips mapped to chunk metadata (\`source_url\`, \`page\`, \`snippet\`), and verify that every emitted \`[n]\` maps to an actual retrieved chunk.
- **Latency & Cost Optimization Playbook:**
  - **Prompt Caching:** Cache the static system prompt + shared policy instructions (cuts prefill cost 50–90% and lowers TTFT).
  - **Model Tiering:** Use a fast small model (e.g., Flash / Haiku / 8B) for query rewriting & routing, and reserve flagship models for complex synthesis.
  - **Speculative / Parallel Execution:** Run query embedding, BM25 tokenization, and user ACL lookup concurrently via \`asyncio.gather\`.

---

## 5. Complete End-to-End Python: Multi-Tenant RAG + Evaluation Harness

\`\`\`python
import math
import re
from dataclasses import dataclass
from typing import Dict, List, Set, Tuple
import numpy as np

# -------------------------------------------------------------------
# 1. Data Models & Multi-Tenant ACL Store
# -------------------------------------------------------------------
@dataclass
class UserContext:
    user_id: str
    tenant_id: str
    acl_groups: Set[str]

@dataclass
class IndexedChunk:
    chunk_id: str
    doc_id: str
    version: int
    tenant_id: str
    acl_groups: Set[str]
    source_title: str
    text: str
    embedding: np.ndarray

class MultiTenantRAGService:
    def __init__(self, embed_fn, llm_fn):
        self.embed_fn = embed_fn
        self.llm_fn = llm_fn
        self.chunks: Dict[str, IndexedChunk] = {}

    def upsert_document(
        self,
        doc_id: str,
        version: int,
        tenant_id: str,
        acl_groups: Set[str],
        source_title: str,
        chunk_texts: List[str],
    ) -> None:
        """Zero-blackout versioned upsert: insert V+1 first, then purge < V+1."""
        for idx, text in enumerate(chunk_texts):
            vec = self.embed_fn(text)
            vec = vec / max(1e-12, float(np.linalg.norm(vec)))
            cid = f"{doc_id}:v{version}:c{idx}"
            self.chunks[cid] = IndexedChunk(
                chunk_id=cid,
                doc_id=doc_id,
                version=version,
                tenant_id=tenant_id,
                acl_groups=set(acl_groups),
                source_title=source_title,
                text=text,
                embedding=vec,
            )
        # Atomically purge superseded versions of this doc
        stale_ids = [
            cid for cid, c in self.chunks.items()
            if c.doc_id == doc_id and c.tenant_id == tenant_id and c.version < version
        ]
        for cid in stale_ids:
            del self.chunks[cid]

    def retrieve(self, query: str, user: UserContext, top_k: int = 3, min_sim: float = 0.20) -> List[Tuple[IndexedChunk, float]]:
        """Enforce mandatory server-side tenant + ACL filtering BEFORE scoring."""
        q_vec = self.embed_fn(query)
        q_vec = q_vec / max(1e-12, float(np.linalg.norm(q_vec)))

        authorized = [
            c for c in self.chunks.values()
            if c.tenant_id == user.tenant_id and bool(c.acl_groups & user.acl_groups)
        ]
        scored = [(c, float(c.embedding @ q_vec)) for c in authorized]
        scored = [item for item in scored if item[1] >= min_sim]
        scored.sort(key=lambda x: x[1], reverse=True)
        return scored[:top_k]

    def answer(self, query: str, user: UserContext, top_k: int = 3) -> dict:
        hits = self.retrieve(query, user, top_k=top_k)
        if not hits:
            return {
                "answer": "I could not find authorized information in the knowledge base to answer this.",
                "citations": [],
                "retrieved_ids": [],
            }
        context_blocks = [
            f"[{i}] ({chunk.source_title}) {chunk.text}"
            for i, (chunk, _) in enumerate(hits, start=1)
        ]
        prompt = (
            "Answer strictly from the numbered sources below. Cite every factual claim with [n]. "
            "If the sources do not contain the answer, say so.\\n\\n"
            + "\\n".join(context_blocks)
            + f"\\n\\nQuestion: {query}\\nAnswer:"
        )
        raw_answer = self.llm_fn(prompt)

        # Verify cited indices actually exist in retrieved context
        cited_nums = sorted({int(n) for n in re.findall(r"\\[(\\d+)\\]", raw_answer) if 1 <= int(n) <= len(hits)})
        citations = [
            {"index": n, "chunk_id": hits[n - 1][0].chunk_id, "source": hits[n - 1][0].source_title}
            for n in cited_nums
        ]
        return {
            "answer": raw_answer,
            "citations": citations,
            "retrieved_ids": [c.chunk_id for c, _ in hits],
        }

# -------------------------------------------------------------------
# 2. Deterministic Retrieval Evaluation Harness (Recall@K, MRR, NDCG@K)
# -------------------------------------------------------------------
def evaluate_retrieval(
    predictions: List[List[str]],
    ground_truth: List[Set[str]],
    k: int = 5,
) -> Dict[str, float]:
    recalls, mrrs, ndcgs = [], [], []
    for pred, rel in zip(predictions, ground_truth):
        top_k_pred = pred[:k]
        hits = [1 if doc_id in rel else 0 for doc_id in top_k_pred]
        recalls.append(sum(hits) / max(1, len(rel)))

        # Mean Reciprocal Rank
        rr = next((1.0 / (i + 1) for i, h in enumerate(hits) if h == 1), 0.0)
        mrrs.append(rr)

        # Binary NDCG@K
        dcg = sum(h / math.log2(i + 2) for i, h in enumerate(hits))
        ideal_hits = [1] * min(k, len(rel))
        idcg = sum(h / math.log2(i + 2) for i, h in enumerate(ideal_hits))
        ndcgs.append(dcg / idcg if idcg > 0 else 0.0)

    return {
        f"Recall@{k}": round(sum(recalls) / len(recalls), 4),
        "MRR": round(sum(mrrs) / len(mrrs), 4),
        f"NDCG@{k}": round(sum(ndcgs) / len(ndcgs), 4),
    }

if __name__ == "__main__":
    metrics = evaluate_retrieval(
        predictions=[["c2", "c1", "c5"], ["c9", "c4", "c3"]],
        ground_truth=[{"c1"}, {"c3", "c4"}],
        k=3,
    )
    print("Offline IR Metrics:", metrics)
\`\`\`
`,
      keyConcepts: [
        'Always decouple Retrieval evaluation (Recall@K, MRR, NDCG@K) from Generation evaluation (RAGAS Faithfulness, Answer Relevancy)',
        'Golden evaluation sets must include adversarial and unanswerable queries to verify abstention and catch regressions in CI/CD',
        'Multi-tenant ACLs and RBAC must be enforced server-side inside the retrieval filter—never via prompt instructions or client-supplied filters',
        'Zero-blackout document updates upsert version V+1 first and then atomically delete chunks with version < V+1',
        'Semantic caches in multi-tenant RAG must be keyed by (tenant_id, acl_hash) with a high similarity threshold (>= 0.95) and invalidation on doc updates',
      ],
      quickRevision: [
        'Recall@K measures whether evidence was found; MRR/NDCG@K measure how high it was ranked.',
        'RAGAS Faithfulness = fraction of atomic answer claims entailed by the retrieved context.',
        'Mitigate LLM-as-a-Judge bias via pairwise A/B order swapping, concrete rubrics, and human calibration.',
        'Validate streamed inline citations ([1], [2]) against retrieved chunk indices before rendering clickable links.',
        'Cut RAG latency/cost with prompt caching, model tiering (small router/rewriter), and asyncio parallelization.',
      ],
      commonMistakes: [
        'Relying on prompt instructions ("Only show Acme data") instead of enforcing tenant/ACL filters at the vector DB layer.',
        'Sharing a global semantic cache across tenants or permission groups, leaking private answers across users.',
        'Deleting old document chunks before embedding and upserting the new version, causing temporary search blackouts.',
        'Evaluating RAG changes by "eyeballing 5 queries" instead of running automated Recall@K, NDCG@K, and Faithfulness regression gates.',
      ],
      realWorldApplications: [
        'SOC 2 / HIPAA-compliant enterprise knowledge assistants with JWT-derived RBAC vector filtering and verified inline citations',
        'CI/CD RAG evaluation pipelines running 300 golden queries on every chunking, prompt, or embedding model PR',
        'High-QPS SaaS support copilots cutting LLM spend 60% via tenant-scoped semantic caching and prompt caching',
      ],
      interviewQuestions: [
        {
          id: 'm11-c4-iq1',
          level: 'Beginner',
          question: 'Explain the difference between Faithfulness and Answer Relevancy in RAGAS, and give an example where one is high and the other is low.',
          directAnswer:
            'Faithfulness measures whether every claim in the answer is strictly supported by the retrieved context (no hallucinations), while Answer Relevancy measures whether the answer actually addresses the user question.',
          explanation:
            'Example of High Faithfulness + Low Answer Relevancy: The user asks "What is our parental leave duration?", the retriever mistakenly returns a chunk about sick leave, and the LLM replies "Employees receive 10 days of paid sick leave." Every word is faithful to the context (Faithfulness = 1.0), yet it completely fails to answer the user question (Answer Relevancy ≈ 0.1). Conversely, an LLM answering from parametric memory without context can have high Answer Relevancy but 0.0 Faithfulness.',
          realWorldContext:
            'Tracking both metrics together prevents teams from optimizing one at the expense of the other—for example, over-aggressive abstention yields 1.0 Faithfulness but terrible Answer Relevancy.',
          followUps: [
            'How does Context Recall differ from Context Precision?',
            'Why do you still need deterministic Recall@K and NDCG@K if you already compute RAGAS?',
          ],
          commonMistakes: [
            'Conflating Faithfulness (grounded in retrieved context) with Ground-Truth Correctness (true in the real world).',
            'Assuming high Faithfulness guarantees the user got a useful answer.',
          ],
        },
        {
          id: 'm11-c4-iq2',
          level: 'Intermediate',
          question: 'Why is a naive global semantic cache dangerous in a multi-tenant enterprise RAG application, and how do you design a safe one?',
          directAnswer:
            'A global semantic cache can return Tenant A or HR-only answers to Tenant B or unauthorized employees, and can return wrong answers for subtly different queries if the similarity threshold is too loose.',
          explanation:
            'Two distinct risks: (1) Security leakage—if two users ask "What is the CEO salary?" or "What is our Q4 revenue?", a global cache serves the first tenant/role answer to the second. (2) Semantic false positives—"How do I enable MFA?" and "How do I disable MFA?" often have cosine similarity ~0.92! Safe design: partition cache keys strictly by (tenant_id, acl_group_hash), require a very high similarity threshold (>= 0.96–0.97) or verify exact intent match on negations/entities, attach source doc_ids to cache entries so document updates invalidate affected entries, and set short TTLs.',
          realWorldContext:
            'Many teams start with exact-normalized query caching (hash of lowercased query + tenant_id + acl_hash) before turning on vector semantic caching, capturing 20–30% hit rates on FAQ traffic with zero false-positive risk.',
          followUps: [
            'How do you invalidate semantic cache entries when an underlying HR policy document is edited?',
            'What queries should NEVER be served from a semantic cache?',
          ],
          commonMistakes: [
            'Setting semantic cache threshold to 0.85, causing "enable X" and "disable X" to collide.',
            'Keying the cache only by tenant_id while ignoring per-user RBAC document groups.',
          ],
        },
        {
          id: 'm11-c4-iq3',
          level: 'Advanced',
          question: 'How do you enforce real-time document-level permissions (e.g., Google Drive / SharePoint ACLs that change frequently) in a production RAG system without leaking revoked documents?',
          directAnswer:
            'Combine early-binding group ACL sync in the vector database (via webhooks/CDC) with late-binding permission verification against the authoritative ACL service on the final top-K candidates before generation.',
          explanation:
            'Early binding alone suffers from sync lag: if a manager revokes a contractor access to a confidential doc at 10:00 AM and the batch sync runs at 10:15 AM, there is a 15-minute data leak window. Late binding alone (filtering only after ANN) suffers from result starvation when a user can only access 1% of the corpus. Hybrid binding solves both: (1) Index coarse tenant_id + group ACLs in the vector DB via CDC webhooks so ANN retrieval operates almost exclusively on authorized chunks. (2) Right before passing the final top-5 chunks to the LLM, batch-check their doc_ids against the live authoritative permission service (cached for <30s or real-time) and drop any newly revoked doc.',
          realWorldContext:
            'Enterprise search leaders (Glean, Moveworks, Microsoft 365 Copilot) use this hybrid early+late binding ACL architecture to pass strict SOC 2 Type II and enterprise security audits.',
          followUps: [
            'How do you handle a user who belongs to 800 nested Active Directory security groups?',
            'What happens to audit logging when a user queries a document they do not have permission to see?',
          ],
          commonMistakes: [
            'Relying on nightly batch ACL syncs for sensitive HR/M&A documents.',
            'Passing user ACL groups from the client frontend instead of deriving them from a signed server-side identity token.',
          ],
        },
        {
          id: 'm11-c4-iq4',
          level: 'Senior',
          question: 'Design a CI/CD evaluation and deployment pipeline for a production RAG system serving 50 QPS across 500 enterprise tenants so you can safely ship chunking, embedding, reranker, and prompt changes every week.',
          directAnswer:
            'Run a tiered evaluation pyramid: fast deterministic IR gates (Recall@20, NDCG@5) + adversarial security/abstention tests on every PR, LLM-as-a-Judge RAGAS suites on staging, blue/green index aliasing for embedding changes, and online shadow/canary monitoring with user feedback loops.',
          explanation:
            'Architecture: (1) Golden Dataset (300–500 versioned queries covering single-hop, multi-hop, tables, unanswerable, and cross-tenant security probes). (2) PR Gate (<2 min): Deterministic retrieval evaluation (Recall@20, MRR, NDCG@5) + automated ACL isolation unit tests (assert Tenant A query never retrieves Tenant B chunks). (3) Merge/Staging Gate (~10 min): Full RAGAS suite (Faithfulness, Answer Relevancy, Context Recall) using a calibrated LLM judge with pinned temperature=0 and regression thresholds (block deploy if Faithfulness drops >2% or NDCG@5 drops >1.5%). (4) Index Migrations: Blue/green collection aliases with dual-write backfill whenever chunking or embedding models change. (5) Production Observability: Log latency breakdown (embed, ANN, rerank, TTFT), reranker score distributions (detect drift/unanswerable spikes), citation click-through, and thumbs-down traces fed back into the golden dataset weekly.',
          realWorldContext:
            'Without an automated PR/staging evaluation harness, RAG teams fall into "whack-a-mole engineering"—fixing one demo query while silently breaking 15% of production queries.',
          followUps: [
            'How do you detect silent retrieval drift in production when users do not click thumbs-down?',
            'How do you handle LLM-judge non-determinism so CI builds do not flake randomly?',
          ],
          commonMistakes: [
            'Updating prompts or chunk sizes directly in production without offline NDCG@5 and Faithfulness regression checks.',
            'Forgetting to include unanswerable and prompt-injection test cases in the golden evaluation set.',
          ],
        },
      ],
      quiz: [
        {
          id: 'm11-c4-q1',
          question: 'Which metric specifically rewards placing relevant documents higher in the top-K ranking while accounting for graded relevance levels?',
          options: ['Recall@K', 'NDCG@K', 'Cosine Similarity', 'Token Throughput'],
          correctIndex: 1,
          explanation:
            'NDCG@K (Normalized Discounted Cumulative Gain) supports graded relevance and applies a logarithmic discount to lower-ranked positions.',
        },
        {
          id: 'm11-c4-q2',
          question: 'What is the safest zero-blackout sequence for updating a modified document in a production vector database?',
          options: [
            'Delete all chunks for doc_id first, wait 5 minutes, then embed and insert new chunks',
            'Upsert new chunks tagged with version V+1 first, then atomically delete chunks where doc_id matches and version < V+1',
            'Overwrite random chunk IDs in place without tracking version numbers',
            'Drop the entire collection and rebuild from scratch on every edit',
          ],
          correctIndex: 1,
          explanation:
            'Upserting V+1 before deleting versions < V+1 ensures the document remains searchable throughout the update and cleans up orphaned chunks if the new document has fewer chunks.',
        },
        {
          id: 'm11-c4-q3',
          question: 'Where MUST tenant_id and RBAC/ACL filters be enforced in a production multi-tenant RAG system?',
          options: [
            'Inside the LLM system prompt ("Only mention Acme documents")',
            'In frontend React state before sending the request',
            'Server-side inside the vector database retrieval query using verified identity/JWT claims',
            'Only in the semantic cache layer',
          ],
          correctIndex: 2,
          explanation:
            'Prompt instructions are trivially bypassed via prompt injection, and client-side filters can be tampered with. Server-side retrieval filtering from verified auth claims is mandatory.',
        },
        {
          id: 'm11-c4-q4',
          question: 'In a RAG evaluation dataset, why should ~15–20% of test queries be intentionally unanswerable from the indexed corpus?',
          options: [
            'To inflate Recall@K scores',
            'To measure whether the system properly abstains rather than hallucinating when evidence is absent',
            'To reduce vector database storage',
            'Because RAGAS crashes without unanswerable queries',
          ],
          correctIndex: 1,
          explanation:
            'Unanswerable queries test whether reranker score thresholds and system prompts successfully prevent hallucinations when the corpus lacks the answer.',
        },
      ],
      flashcards: [
        {
          id: 'm11-c4-fc1',
          front: 'What is the formula for Mean Reciprocal Rank (MRR)?',
          back: 'MRR = (1 / |Q|) * sum(1 / rank_i), where rank_i is the position of the first relevant result for query i (0 if none found).',
          tag: 'IR Metrics',
        },
        {
          id: 'm11-c4-fc2',
          front: 'What is the difference between Early Binding and Late Binding for RAG document ACLs?',
          back: 'Early binding syncs ACLs into vector DB metadata for fast filtered ANN; Late binding verifies permissions against the live auth service at query time. Hybrid binding combines both for speed and real-time revocation safety.',
          tag: 'Security',
        },
        {
          id: 'm11-c4-fc3',
          front: 'How do you mitigate Position Bias when using an LLM-as-a-Judge for pairwise RAG evaluation?',
          back: 'Run each pairwise comparison twice with the A/B order swapped and average the scores (or require agreement across both orders).',
          tag: 'Evaluation',
        },
        {
          id: 'm11-c4-fc4',
          front: 'What two pitfalls must be avoided when adding a Semantic Cache to Multi-Tenant RAG?',
          back: '1) Cross-tenant/ACL leakage (always key by tenant_id + acl_hash), and 2) Semantic false positives like "enable MFA" vs "disable MFA" (use strict similarity threshold >= 0.96 and doc-update invalidation).',
          tag: 'Production Ops',
        },
      ],
    },
  ],
};
