import type { Module } from '../../types/curriculum';

export const module04SqlDb: Module = {
  id: 'm04-sql-db',
  number: 4,
  slug: 'sql-databases',
  title: 'SQL, Databases & Hybrid Vector Storage',
  shortTitle: 'SQL & Databases',
  description:
    'Master relational query engineering, PostgreSQL internals, Redis caching patterns, and hybrid SQL + pgvector retrieval architectures that power production GenAI applications.',
  phase: 'Foundations',
  difficulty: 'Intermediate',
  estimatedHours: 10,
  prerequisites: ['Python Fundamentals', 'Backend Engineering & APIs'],
  chapters: [
    {
      id: 'ch-04-01',
      moduleId: 'm04-sql-db',
      number: '4.1',
      title: 'SQL Mastery: Joins, CTEs, Window Functions & Query Optimization',
      subtitle:
        'From relational modeling and complex analytical queries to B-Tree indexing and EXPLAIN ANALYZE diagnostics.',
      difficulty: 'Intermediate',
      estimatedMinutes: 75,
      prerequisites: ['Basic programming logic', 'Set theory fundamentals'],
      topicsCovered: [
        'Relational model, Primary/Foreign keys & constraints',
        'GROUP BY, HAVING & execution order',
        'INNER, LEFT, FULL OUTER & CROSS joins',
        'Subqueries vs Common Table Expressions (CTEs)',
        'Window functions: ROW_NUMBER, RANK, DENSE_RANK, LAG, LEAD',
        'B-Tree indexing, composite index column order & covering indexes',
        'EXPLAIN ANALYZE execution plans',
        'Normalization (1NF–3NF) vs deliberate denormalization',
        'Stored procedures, PL/pgSQL functions & triggers',
      ],
      content: `## 1. Relational Model, Keys & Integrity Constraints

A relational database organizes data into **relations (tables)** composed of **tuples (rows)** and **attributes (columns)**. Unlike schemaless stores, relational databases enforce data integrity at the storage layer so bugs in application code cannot corrupt business state.

### Core Integrity Constraints
- **PRIMARY KEY (\`PK\`)**: Uniquely identifies each row (\`NOT NULL\` + \`UNIQUE\`). Prefer surrogate keys like \`BIGINT GENERATED ALWAYS AS IDENTITY\` or time-sortable \`UUIDv7\` over random \`UUIDv4\` to avoid B-Tree page-split fragmentation.
- **FOREIGN KEY (\`FK\`)**: Enforces referential integrity between tables, with cascading policies (\`ON DELETE CASCADE\`, \`RESTRICT\`, \`SET NULL\`).
- **CHECK & UNIQUE**: Enforce domain invariants (e.g., \`CHECK (tokens_used >= 0)\`) and natural-key uniqueness (e.g., \`UNIQUE (tenant_id, email)\`).
- **NOT NULL**: Eliminates three-valued logic (\`TRUE\`, \`FALSE\`, \`UNKNOWN\`) surprises caused by \`NULL\`.

\`\`\`sql
CREATE TABLE tenants (
    tenant_id   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name        TEXT NOT NULL UNIQUE,
    plan_tier   TEXT NOT NULL CHECK (plan_tier IN ('free', 'pro', 'enterprise')),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE llm_requests (
    request_id      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tenant_id       BIGINT NOT NULL REFERENCES tenants(tenant_id) ON DELETE RESTRICT,
    model_name      TEXT NOT NULL,
    prompt_tokens   INT NOT NULL CHECK (prompt_tokens >= 0),
    output_tokens   INT NOT NULL CHECK (output_tokens >= 0),
    latency_ms      INT NOT NULL CHECK (latency_ms > 0),
    cost_usd        NUMERIC(10, 6) NOT NULL CHECK (cost_usd >= 0),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
\`\`\`

---

## 2. Logical Query Execution Order, GROUP BY & HAVING

SQL is **declarative**—you describe *what* you want, not *how* to fetch it. Understanding the logical evaluation order prevents subtle bugs with aliases and filtering:

\`\`\`mermaid
flowchart LR
    A["1. FROM / JOIN"] --> B["2. WHERE"]
    B --> C["3. GROUP BY"]
    C --> D["4. HAVING"]
    D --> E["5. SELECT / Window Functions"]
    E --> F["6. DISTINCT"]
    F --> G["7. ORDER BY"]
    G --> H["8. LIMIT / OFFSET"]
\`\`\`

- **\`WHERE\`** filters individual rows *before* aggregation (can use indexes).
- **\`HAVING\`** filters groups *after* \`GROUP BY\` aggregation.

\`\`\`sql
SELECT
    t.plan_tier,
    r.model_name,
    COUNT(*) AS total_calls,
    ROUND(AVG(r.latency_ms), 1) AS avg_latency_ms,
    SUM(r.cost_usd) AS total_cost_usd
FROM llm_requests r
INNER JOIN tenants t ON t.tenant_id = r.tenant_id
WHERE r.created_at >= NOW() - INTERVAL '30 days'
GROUP BY t.plan_tier, r.model_name
HAVING COUNT(*) >= 100 AND SUM(r.cost_usd) > 5.00
ORDER BY total_cost_usd DESC;
\`\`\`

---

## 3. Joins Deep Dive

| Join Type | Rows Returned | Typical Production Use Case |
| :--- | :--- | :--- |
| **INNER JOIN** | Only rows with matching keys in both tables | Joining \`llm_requests\` with \`tenants\` for active billing |
| **LEFT (OUTER) JOIN** | All left rows + matched right rows (\`NULL\` if unmatched) | Finding tenants with zero requests (\`WHERE r.request_id IS NULL\`) |
| **FULL OUTER JOIN** | All rows from both tables, matched where possible | Reconciling billing ledger vs provider usage exports |
| **CROSS JOIN** | Cartesian product ($M \\times N$ rows) | Generating a dense calendar grid (every tenant $\\times$ every day) |
| **SELF JOIN** | Table joined to itself via aliases | Comparing consecutive events or traversing parent-child hierarchies |

> **Pitfall with LEFT JOIN**: Putting a filter on the right-hand table inside \`WHERE\` (e.g., \`WHERE r.model_name = 'gpt-4o'\`) silently converts a \`LEFT JOIN\` into an \`INNER JOIN\` because unmatched rows have \`NULL\` for \`r.model_name\`. Place right-table predicates inside the \`ON\` clause instead.

\`\`\`sql
-- Correct: keeps tenants with 0 gpt-4o calls in the last 7 days
SELECT t.tenant_id, t.name, COUNT(r.request_id) AS gpt4o_calls
FROM tenants t
LEFT JOIN llm_requests r
    ON r.tenant_id = t.tenant_id
    AND r.model_name = 'gpt-4o'
    AND r.created_at >= NOW() - INTERVAL '7 days'
GROUP BY t.tenant_id, t.name;
\`\`\`

---

## 4. Subqueries, CTEs & Window Functions

### CTEs (Common Table Expressions)
CTEs (\`WITH ...\`) break complex multi-stage pipelines into readable, modular blocks. Since PostgreSQL 12, non-recursive CTEs referenced once are **inlined** by the planner (allowing predicate pushdown), unless explicitly marked \`MATERIALIZED\`.

### Window Functions
Unlike \`GROUP BY\`, window functions compute aggregates across a partition of rows **without collapsing the row count**.

- **Ranking**: \`ROW_NUMBER()\` (unique 1,2,3), \`RANK()\` (ties get same rank, skips next: 1,1,3), \`DENSE_RANK()\` (ties get same rank, no gaps: 1,1,2).
- **Navigation**: \`LAG(col, 1)\` (previous row), \`LEAD(col, 1)\` (next row).
- **Running Aggregates**: \`SUM(cost_usd) OVER (PARTITION BY tenant_id ORDER BY day ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)\`.

\`\`\`sql
WITH daily_usage AS (
    SELECT
        tenant_id,
        DATE_TRUNC('day', created_at)::DATE AS usage_day,
        SUM(cost_usd) AS daily_cost,
        COUNT(*) AS daily_calls
    FROM llm_requests
    WHERE created_at >= NOW() - INTERVAL '30 days'
    GROUP BY tenant_id, DATE_TRUNC('day', created_at)::DATE
),
ranked_usage AS (
    SELECT
        tenant_id,
        usage_day,
        daily_cost,
        SUM(daily_cost) OVER (
            PARTITION BY tenant_id
            ORDER BY usage_day
            ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
        ) AS cumulative_cost,
        LAG(daily_cost) OVER (
            PARTITION BY tenant_id
            ORDER BY usage_day
        ) AS prev_day_cost,
        ROW_NUMBER() OVER (
            PARTITION BY tenant_id
            ORDER BY daily_cost DESC
        ) AS peak_cost_rank
    FROM daily_usage
)
SELECT
    tenant_id,
    usage_day,
    daily_cost,
    cumulative_cost,
    ROUND(
        100.0 * (daily_cost - prev_day_cost) / NULLIF(prev_day_cost, 0),
        2
    ) AS day_over_day_pct_change
FROM ranked_usage
WHERE peak_cost_rank <= 3
ORDER BY tenant_id, peak_cost_rank;
\`\`\`

---

## 5. B-Tree Indexing & EXPLAIN ANALYZE

A **B-Tree index** is a balanced, sorted multi-way search tree storing key values and physical tuple pointers (\`ctid\`). Lookups run in $O(\\log N)$ time—for 100 million rows, a B-Tree is typically only 4 levels deep.

### Composite Index Rules (Leftmost Prefix Rule)
An index on \`(tenant_id, created_at DESC)\` accelerates:
1. \`WHERE tenant_id = 42\`
2. \`WHERE tenant_id = 42 AND created_at >= NOW() - INTERVAL '7 days'\`
3. \`WHERE tenant_id = 42 ORDER BY created_at DESC LIMIT 20\`

It does **not** accelerate \`WHERE created_at >= NOW() - INTERVAL '7 days'\` alone (unless using an index skip scan, which PostgreSQL does not automatically perform like Oracle). **Rule of thumb**: put equality (\`=\`) columns first, range (\`>\`, \`<\`, \`BETWEEN\`) columns second, and sort/select columns in \`INCLUDE\` for **Index-Only Scans**.

\`\`\`sql
-- Covering composite index enabling Index-Only Scans for billing dashboards
CREATE INDEX idx_llm_req_tenant_created
ON llm_requests (tenant_id, created_at DESC)
INCLUDE (cost_usd, latency_ms);

-- Inspect real execution timing and buffer hits
EXPLAIN (ANALYZE, BUFFERS)
SELECT created_at, cost_usd, latency_ms
FROM llm_requests
WHERE tenant_id = 42
  AND created_at >= NOW() - INTERVAL '7 days'
ORDER BY created_at DESC
LIMIT 50;
\`\`\`

### Reading EXPLAIN ANALYZE Output
- **Seq Scan** vs **Index Scan** vs **Index Only Scan** vs **Bitmap Index Scan**: Seq Scan is fine on tiny tables or when reading >15% of rows; on large tables with selective predicates, it signals a missing or non-sargable index.
- **Estimated rows vs Actual rows**: Large discrepancies mean table statistics are stale—run \`ANALYZE table_name;\`.
- **Buffers: shared hit vs shared read**: \`hit\` means served from PostgreSQL shared memory; \`read\` means expensive disk I/O.
- **Non-sargable predicates**: Writing \`WHERE DATE(created_at) = '2026-01-15'\` disables a plain B-Tree index on \`created_at\`. Rewrite as a range: \`WHERE created_at >= '2026-01-15' AND created_at < '2026-01-16'\`.

---

## 6. Normalization & Stored Procedures

### Normal Forms (1NF to 3NF)
- **1NF**: Atomic column values (no comma-separated lists in a single text column).
- **2NF**: Every non-key column depends on the *entire* primary key (eliminates partial dependencies on composite keys).
- **3NF**: No transitive dependencies (non-key columns depend *only* on the primary key, not on other non-key columns).
- **Deliberate Denormalization**: In read-heavy analytics or RAG metadata tables, duplicating a frequently read attribute (e.g., \`tenant_id\` on \`document_chunks\`) avoids expensive multi-table joins during vector search.

### Stored Procedures & PL/pgSQL Functions
Stored procedures encapsulate multi-statement atomic workflows inside the database engine, reducing network round-trips.

\`\`\`sql
CREATE OR REPLACE PROCEDURE record_llm_usage(
    p_tenant_id BIGINT,
    p_model TEXT,
    p_prompt_tokens INT,
    p_output_tokens INT,
    p_latency_ms INT,
    p_cost_usd NUMERIC
)
LANGUAGE plpgsql
AS $$
BEGIN
    INSERT INTO llm_requests (
        tenant_id, model_name, prompt_tokens, output_tokens, latency_ms, cost_usd
    ) VALUES (
        p_tenant_id, p_model, p_prompt_tokens, p_output_tokens, p_latency_ms, p_cost_usd
    );
END;
$$;
\`\`\`
`,
      keyConcepts: [
        'Logical SQL execution order: FROM/JOIN -> WHERE -> GROUP BY -> HAVING -> SELECT/Windows -> ORDER BY -> LIMIT',
        'Window functions compute partitioned analytics without collapsing rows like GROUP BY',
        'Composite B-Tree indexes follow the leftmost prefix rule: equality columns before range columns',
        'Sargable predicates preserve index usage; wrapping indexed columns in functions prevents B-Tree lookups',
        'EXPLAIN (ANALYZE, BUFFERS) reveals actual execution time, row-estimation accuracy, and memory vs disk I/O',
        '3NF eliminates update anomalies; selective denormalization trades write overhead for read latency',
      ],
      quickRevision: [
        'Use WHERE before GROUP BY and HAVING after GROUP BY.',
        'Keep right-table filters inside the ON clause of a LEFT JOIN so unmatched rows are not dropped.',
        'ROW_NUMBER() produces unique ranks; RANK() skips numbers on ties; DENSE_RANK() does not skip.',
        'Add INCLUDE (col1, col2) to a B-Tree index to enable Index-Only Scans without bloating the tree keys.',
        'Avoid OFFSET pagination on large tables; use keyset pagination (WHERE created_at < $last_seen ORDER BY created_at DESC LIMIT 50).',
      ],
      commonMistakes: [
        'Filtering a LEFT JOIN right-hand table inside the WHERE clause, silently turning it into an INNER JOIN.',
        'Wrapping an indexed column in a function (e.g., LOWER(email) or DATE(created_at)) without a matching expression index.',
        'Using OFFSET 100000 for pagination, forcing the database to scan and discard 100,000 rows on every request.',
        'Creating an index on every single column independently instead of well-designed composite indexes, slowing down writes and wasting RAM.',
      ],
      realWorldApplications: [
        'Multi-tenant LLM token usage and billing dashboards powered by CTEs, window functions, and covering indexes.',
        'Deduplicating ingested RAG documents using ROW_NUMBER() OVER (PARTITION BY content_hash ORDER BY ingested_at DESC).',
        'Keyset-paginated chat history APIs serving millions of messages with sub-5ms P99 latency.',
        'Detecting latency regressions across model versions using LAG() and rolling 7-day moving averages.',
      ],
      interviewQuestions: [
        {
          id: 'iq-04-01-1',
          level: 'Beginner',
          question:
            'What is the difference between WHERE and HAVING, and why can you not use a SELECT column alias inside WHERE?',
          directAnswer:
            'WHERE filters individual rows before grouping, whereas HAVING filters aggregated groups after GROUP BY. You cannot reference a SELECT alias in WHERE because logically the database evaluates WHERE before SELECT.',
          explanation:
            'SQL engines evaluate clauses in a fixed logical order: FROM/JOIN -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY -> LIMIT. Because WHERE runs before GROUP BY, it cannot contain aggregate functions like SUM() or COUNT(), and it can leverage B-Tree indexes directly. Because SELECT runs after WHERE, any alias defined in SELECT does not yet exist when WHERE is evaluated (though ORDER BY, which runs after SELECT, can use aliases).',
          codeExample: `-- Valid: filter raw rows in WHERE, filter aggregates in HAVING
SELECT tenant_id, SUM(cost_usd) AS total_spend
FROM llm_requests
WHERE created_at >= CURRENT_DATE - INTERVAL '7 days'
GROUP BY tenant_id
HAVING SUM(cost_usd) > 100
ORDER BY total_spend DESC;`,
          codeLanguage: 'sql',
          realWorldContext:
            'When building cost-alerting queries for an AI platform, filtering by date in WHERE uses the timestamp index to prune millions of old rows before aggregating spend per tenant in HAVING.',
          followUps: [
            'If a predicate can be placed in either WHERE or HAVING (e.g., filtering on a GROUP BY key), which is better and why?',
            'How does PostgreSQL handle SELECT aliases inside GROUP BY or HAVING?',
          ],
          commonMistakes: [
            'Putting non-aggregate row filters in HAVING, forcing the engine to group unnecessary rows before discarding them.',
            'Trying to use aggregate functions directly inside WHERE.',
          ],
        },
        {
          id: 'iq-04-01-2',
          level: 'Intermediate',
          question:
            'Explain the difference between ROW_NUMBER(), RANK(), and DENSE_RANK(), and write a query to get the top 2 most expensive LLM models per tenant.',
          directAnswer:
            'ROW_NUMBER() assigns a unique sequential integer (1,2,3) even on ties; RANK() gives tied rows the same rank and skips subsequent numbers (1,1,3); DENSE_RANK() gives tied rows the same rank without gaps (1,1,2).',
          explanation:
            'Window functions cannot be filtered directly inside a WHERE clause because window evaluation happens during SELECT. The standard pattern is to compute the rank inside a CTE or subquery and filter in the outer query. Choose DENSE_RANK() when you want all models tied for top-2 spend; choose ROW_NUMBER() with a deterministic tie-breaker (like model_name ASC) when you want strictly at most 2 rows per tenant.',
          codeExample: `WITH model_spend AS (
    SELECT tenant_id, model_name, SUM(cost_usd) AS spend
    FROM llm_requests
    GROUP BY tenant_id, model_name
),
ranked AS (
    SELECT
        tenant_id,
        model_name,
        spend,
        ROW_NUMBER() OVER (
            PARTITION BY tenant_id
            ORDER BY spend DESC, model_name ASC
        ) AS rn
    FROM model_spend
)
SELECT tenant_id, model_name, spend
FROM ranked
WHERE rn <= 2;`,
          codeLanguage: 'sql',
          realWorldContext:
            'Top-N per group queries appear constantly in analytics, deduplication pipelines, and retrieving the latest evaluation score per prompt version.',
          followUps: [
            'How would you deduplicate a table keeping only the most recent row per natural key?',
            'What is the performance impact of PARTITION BY when there is no matching index?',
          ],
          commonMistakes: [
            'Omitting a deterministic tie-breaker in ORDER BY inside ROW_NUMBER(), leading to non-deterministic results across runs.',
            'Attempting to write WHERE ROW_NUMBER() OVER (...) <= 2 directly in the same SELECT block.',
          ],
        },
        {
          id: 'iq-04-01-3',
          level: 'Advanced',
          question:
            'How does composite B-Tree index column ordering work, and when does an Index-Only Scan happen in PostgreSQL?',
          directAnswer:
            'A composite B-Tree sorts entries lexicographically by its leading column first, then subsequent columns; therefore, equality predicates should precede range predicates. An Index-Only Scan occurs when every column required by the query exists in the index (or its INCLUDE clause) and the visibility map confirms the heap page is all-visible.',
          explanation:
            'In an index on (tenant_id, created_at), all entries for tenant_id = 5 are contiguous and sorted by created_at. If you reverse the columns to (created_at, tenant_id) and query WHERE tenant_id = 5 AND created_at > X, the engine must scan a huge range of timestamps across all tenants and filter tenant_id afterward. Adding non-key payload columns via INCLUDE (cost_usd) lets PostgreSQL satisfy the query without touching the main table heap—provided autovacuum keeps the visibility map up to date so PostgreSQL does not have to check tuple visibility in the heap.',
          codeExample: `CREATE INDEX idx_req_tenant_time_cover
ON llm_requests (tenant_id, created_at DESC)
INCLUDE (cost_usd);

EXPLAIN (ANALYZE, BUFFERS)
SELECT created_at, cost_usd
FROM llm_requests
WHERE tenant_id = 5 AND created_at >= NOW() - INTERVAL '1 day';`,
          codeLanguage: 'sql',
          realWorldContext:
            'High-QPS dashboards and API endpoints can drop P99 latency by 5–10x by replacing random heap fetches with Index-Only Scans.',
          followUps: [
            'Why might EXPLAIN ANALYZE show "Heap Fetches: 5000" during an Index-Only Scan?',
            'When would you use a partial index (CREATE INDEX ... WHERE status = \'pending\')?',
          ],
          commonMistakes: [
            'Putting a range column (like created_at) before an equality column (like tenant_id) in a composite index.',
            'Ignoring autovacuum lag, which causes Index-Only Scans to degrade into heap fetches for MVCC visibility checks.',
          ],
        },
        {
          id: 'iq-04-01-4',
          level: 'Senior',
          question:
            'A query that ran in 15ms yesterday suddenly takes 8 seconds today with no code changes. How do you diagnose and fix it using EXPLAIN ANALYZE?',
          directAnswer:
            'Run EXPLAIN (ANALYZE, BUFFERS) to compare estimated vs actual row counts, inspect join algorithms and scan types, check for stale statistics, index bloat, parameter sniffing/plan flips, or lock contention.',
          explanation:
            'Sudden query regressions without code deploys usually stem from a plan flip: crossing a data-volume threshold causes the planner to switch from Nested Loop + Index Scan to Hash Join or Seq Scan (or vice versa due to stale pg_statistic histograms). First, inspect estimated vs actual rows—if they diverge by >10x, run ANALYZE (and consider CREATE STATISTICS for correlated columns like tenant_id + model_name). Second, check Buffers for excessive shared reads (working set evicted from shared_buffers) or temp read/written (work_mem spilled sorts/hashes to disk). Third, check pg_stat_activity and pg_locks for blocking transactions or dead tuple bloat from stalled autovacuum.',
          codeExample: `-- Check for correlated column misestimates and create extended stats
CREATE STATISTICS st_tenant_model (dependencies, ndistinct)
ON tenant_id, model_name FROM llm_requests;
ANALYZE llm_requests;`,
          codeLanguage: 'sql',
          realWorldContext:
            'In multi-tenant SaaS, onboarding a single whale enterprise tenant can skew column distributions so dramatically that the planner picks a catastrophic nested loop plan.',
          followUps: [
            'How do correlated columns cause severe row misestimates in PostgreSQL?',
            'When should you increase work_mem at the session level vs globally?',
          ],
          commonMistakes: [
            'Immediately adding random indexes without reading EXPLAIN (ANALYZE, BUFFERS).',
            'Setting global work_mem too high (e.g., 2GB), risking OOM crashes when hundreds of concurrent connections execute sorts.',
          ],
        },
      ],
      quiz: [
        {
          id: 'q-04-01-1',
          question:
            'Which index best optimizes: SELECT cost_usd FROM llm_requests WHERE tenant_id = 7 AND created_at >= NOW() - INTERVAL \'7 days\'?',
          options: [
            'CREATE INDEX ON llm_requests (created_at, tenant_id)',
            'CREATE INDEX ON llm_requests (tenant_id, created_at) INCLUDE (cost_usd)',
            'CREATE INDEX ON llm_requests (cost_usd, tenant_id, created_at)',
            'Separate single-column indexes on tenant_id and created_at',
          ],
          correctIndex: 1,
          explanation:
            'Equality column (tenant_id) comes first, range column (created_at) second, and INCLUDE (cost_usd) enables an Index-Only Scan without bloating key comparisons.',
        },
        {
          id: 'q-04-01-2',
          question:
            'What happens if you add WHERE r.status = \'completed\' to a query that LEFT JOINs tenants t with llm_requests r?',
          options: [
            'Unmatched tenants are kept with status = NULL',
            'PostgreSQL throws a syntax error',
            'The LEFT JOIN effectively becomes an INNER JOIN, dropping tenants with no completed requests',
            'Only tenants with zero requests are returned',
          ],
          correctIndex: 2,
          explanation:
            'For unmatched rows, r.status is NULL, which fails the WHERE predicate r.status = \'completed\' and filters those rows out. Move the filter into the ON clause to preserve unmatched left rows.',
        },
        {
          id: 'q-04-01-3',
          question:
            'If three rows tie for 1st place in ORDER BY score DESC, what ranks do ROW_NUMBER(), RANK(), and DENSE_RANK() assign to the 4th row?',
          options: [
            '4, 4, 2',
            '4, 2, 2',
            '2, 4, 4',
            '4, 4, 4',
          ],
          correctIndex: 0,
          explanation:
            'ROW_NUMBER gives 1,2,3,4; RANK gives 1,1,1,4 (skips 2 and 3); DENSE_RANK gives 1,1,1,2 (no gaps).',
        },
      ],
      flashcards: [
        {
          id: 'fc-04-01-1',
          front: 'What is a sargable predicate in SQL?',
          back: 'A Search ARGument-able predicate that allows the database engine to use an index (e.g., created_at >= \'2026-01-01\' instead of YEAR(created_at) = 2026).',
          tag: 'Query Optimization',
        },
        {
          id: 'fc-04-01-2',
          front: 'Why is keyset (cursor) pagination preferred over OFFSET pagination for large tables?',
          back: 'OFFSET N must scan and discard N rows on every page (O(N)), whereas keyset pagination (WHERE id < last_id LIMIT k) uses a B-Tree seek in O(log N + k) time.',
          tag: 'Pagination',
        },
        {
          id: 'fc-04-01-3',
          front: 'What does INCLUDE do in a PostgreSQL CREATE INDEX statement?',
          back: 'It stores extra non-key columns in the leaf pages of the B-Tree so queries selecting those columns can be served via an Index-Only Scan without heap lookups.',
          tag: 'Indexing',
        },
      ],
    },
    {
      id: 'ch-04-02',
      moduleId: 'm04-sql-db',
      number: '4.2',
      title: 'Database Internals & Scaling: PostgreSQL, Redis & MongoDB',
      subtitle:
        'ACID transactions, MVCC, isolation anomalies, connection pooling, replication, sharding, and Redis patterns for GenAI.',
      difficulty: 'Advanced',
      estimatedMinutes: 80,
      prerequisites: ['4.1 SQL Mastery', 'Concurrency fundamentals'],
      topicsCovered: [
        'SQL vs NoSQL data models (PostgreSQL, MongoDB, Redis)',
        'ACID properties & Write-Ahead Logging (WAL)',
        'MVCC (Multi-Version Concurrency Control) & VACUUM',
        'Transaction isolation levels & concurrency anomalies',
        'Connection pooling with PgBouncer (Session vs Transaction mode)',
        'Read replicas, streaming replication & sharding',
        'Redis caching, semantic caching & sliding-window rate limiting for GenAI',
      ],
      content: `## 1. SQL vs NoSQL: Choosing the Right Storage Engine

Modern AI backends rarely use a single database. They combine a **relational system of record** (PostgreSQL) with an **in-memory cache/rate-limiter** (Redis) and occasionally a **document store** (MongoDB) for rapidly evolving nested payloads.

| Dimension | PostgreSQL (Relational + JSONB) | MongoDB (Document NoSQL) | Redis (In-Memory Key-Value / Structures) |
| :--- | :--- | :--- | :--- |
| **Data Model** | Tables, strict schema + \`JSONB\` + \`pgvector\` | BSON documents in collections | Strings, Hashes, Lists, Sorted Sets, Streams |
| **Transactions** | Full multi-table ACID with MVCC | Multi-document ACID (higher overhead) | Single-threaded atomic commands + Lua scripts |
| **Scaling Pattern** | Vertical + Read Replicas + Citus sharding | Built-in horizontal sharding + replica sets | Redis Cluster (16,384 hash slots) |
| **Latency** | 1–10 ms (SSD + shared_buffers) | 1–10 ms | Sub-millisecond (< 1 ms, RAM) |
| **GenAI Sweet Spot** | Users, billing, audit logs, hybrid RAG | Unstructured scraped docs, raw traces | LLM response cache, token rate limits, session state |

---

## 2. ACID, WAL & MVCC Internals

### ACID Guarantees
- **Atomicity**: All statements in a transaction succeed or none take effect.
- **Consistency**: Transactions move the database from one valid constraint-respecting state to another.
- **Isolation**: Concurrent transactions do not corrupt each other's intermediate views.
- **Durability**: Once \`COMMIT\` returns, data survives power loss via **Write-Ahead Logging (WAL)**—changes are sequentially appended and \`fsync\`ed to the WAL before dirty heap pages are flushed asynchronously.

### How MVCC Works in PostgreSQL
Instead of locking rows on reads, PostgreSQL implements **Multi-Version Concurrency Control (MVCC)**: readers never block writers, and writers never block readers.

- Every row version (tuple) stores hidden metadata: \`xmin\` (creating transaction ID) and \`xmax\` (deleting/updating transaction ID).
- An \`UPDATE\` does **not** overwrite in place—it marks the old tuple's \`xmax\` and inserts a brand-new tuple version.
- Old tuples become **dead tuples** once no active transaction can see them. **Autovacuum** reclaims dead tuple space and prevents Transaction ID (XID) wraparound.

\`\`\`mermaid
sequenceDiagram
    participant T1 as Tx 100 (Reader)
    participant DB as PostgreSQL Heap (MVCC)
    participant T2 as Tx 101 (Writer)
    T1->>DB: BEGIN (Snapshot: xid <= 100)
    T2->>DB: BEGIN; UPDATE credits SET balance = 50 WHERE id = 1; COMMIT
    Note over DB: Old tuple (balance=100, xmin=80, xmax=101)<br/>New tuple (balance=50, xmin=101, xmax=0)
    T1->>DB: SELECT balance FROM credits WHERE id = 1
    DB-->>T1: Returns 100 (in Repeatable Read) or 50 (in Read Committed)
\`\`\`

---

## 3. Transaction Isolation Levels

| Isolation Level | Dirty Read | Non-Repeatable Read | Phantom Read | Write Skew | PostgreSQL Implementation |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Read Uncommitted** | Prevented in PG | Possible | Possible | Possible | Treated as Read Committed |
| **Read Committed** (PG Default) | Prevented | Possible | Possible | Possible | Fresh snapshot per statement |
| **Repeatable Read** | Prevented | Prevented | Prevented in PG | Possible | Snapshot at first query of tx |
| **Serializable** | Prevented | Prevented | Prevented | Prevented | Serializable Snapshot Isolation (SSI) |

### Preventing Race Conditions on Credit Deduction
In a GenAI SaaS app, two concurrent LLM calls for the same tenant could both read \`balance = 10\` and deduct \`8\`, driving the balance negative under Read Committed. Use **atomic conditional updates** or **\`SELECT ... FOR UPDATE\`**:

\`\`\`sql
-- Atomic conditional deduction (no extra round-trip, safe under Read Committed)
UPDATE tenant_wallets
SET credits_remaining = credits_remaining - $1
WHERE tenant_id = $2
  AND credits_remaining >= $1
RETURNING credits_remaining;
\`\`\`

---

## 4. Connection Pooling, Replication & Sharding

### Why PgBouncer Is Mandatory for Python/FastAPI Services
PostgreSQL spawns a dedicated OS process per connection (~5–10 MB RAM each). Opening 2,000 connections from serverless workers or async Python pods causes severe context-switching and memory exhaustion.

**PgBouncer** multiplexes thousands of client connections onto a small pool (e.g., 50–100) of PostgreSQL server connections:
- **Session Pooling**: Server connection held for the entire client session.
- **Transaction Pooling** (Recommended): Server connection assigned only during an active transaction, then immediately returned to the pool. Note: avoid session-level prepared statements or \`SET\` state unless PgBouncer protocol-level prepared statements are enabled.

### Replication & Sharding
- **Streaming Replication**: Primary streams WAL records to **Read Replicas**. Offload analytics and read-heavy RAG lookups to replicas, while keeping critical writes and read-after-write flows on the primary (watch for **replication lag**).
- **Horizontal Sharding**: Partition tables across multiple nodes by \`tenant_id\` (e.g., Citus for PostgreSQL) when a single primary hits write IOPS or storage limits (>10 TB / >50k writes/sec).

---

## 5. Redis Patterns for GenAI Applications

LLM APIs are slow (0.5–15 seconds) and expensive. Redis solves two critical GenAI bottlenecks: **caching** and **token-aware rate limiting**.

\`\`\`python
import hashlib
import json
import time
import redis

r = redis.Redis(host="localhost", port=6379, decode_responses=True)

# 1. Exact-match LLM response cache with TTL
def get_or_cache_llm_response(model: str, prompt: str, call_llm_fn, ttl_sec: int = 3600) -> str:
    cache_key = "llm:v1:" + hashlib.sha256(f"{model}:{prompt}".encode()).hexdigest()
    cached = r.get(cache_key)
    if cached is not None:
        return json.loads(cached)["response"]

    response = call_llm_fn(model, prompt)
    r.setex(cache_key, ttl_sec, json.dumps({"response": response}))
    return response


# 2. Atomic Sliding-Window Token Rate Limiter using a Redis Lua script
RATE_LIMIT_LUA = """
local key = KEYS[1]
local now = tonumber(ARGV[1])
local window_ms = tonumber(ARGV[2])
local max_tokens = tonumber(ARGV[3])
local requested_tokens = tonumber(ARGV[4])
local req_id = ARGV[5]

redis.call('ZREMRANGEBYSCORE', key, 0, now - window_ms)
local entries = redis.call('ZRANGE', key, 0, -1)
local used = 0
for _, entry in ipairs(entries) do
    local sep = string.find(entry, ':')
    used = used + tonumber(string.sub(entry, sep + 1))
end

if used + requested_tokens > max_tokens then
    return {0, max_tokens - used}
end

redis.call('ZADD', key, now, req_id .. ':' .. requested_tokens)
redis.call('PEXPIRE', key, window_ms)
return {1, max_tokens - used - requested_tokens}
"""

rate_limit_script = r.register_script(RATE_LIMIT_LUA)

def allow_token_usage(tenant_id: str, tokens: int, max_per_min: int = 100_000) -> tuple[bool, int]:
    now_ms = int(time.time() * 1000)
    allowed, remaining = rate_limit_script(
        keys=[f"rl:tokens:{tenant_id}"],
        args=[now_ms, 60_000, max_per_min, tokens, f"{now_ms}-{tokens}"],
    )
    return bool(allowed), int(remaining)
\`\`\`
`,
      keyConcepts: [
        'Write-Ahead Logging (WAL) guarantees durability with sequential disk writes before heap pages flush',
        'MVCC allows non-blocking reads and writes via row versioning (xmin/xmax), requiring autovacuum to reclaim dead tuples',
        'Read Committed takes a fresh snapshot per statement; Repeatable Read holds one snapshot per transaction; Serializable prevents write skew',
        'PgBouncer in transaction pooling mode multiplexes thousands of app connections onto dozens of PostgreSQL processes',
        'Redis Lua scripts execute atomically on a single thread, eliminating check-then-act race conditions in rate limiters',
      ],
      quickRevision: [
        'PostgreSQL defaults to Read Committed; use atomic UPDATE ... WHERE balance >= cost or SELECT ... FOR UPDATE to prevent double-spend.',
        'Monitor autovacuum lag and dead tuple bloat on high-UPDATE tables.',
        'Always place PgBouncer between horizontally scaled FastAPI/serverless workers and PostgreSQL.',
        'Account for replication lag when routing reads to replicas immediately after a user write.',
        'Use Redis TTLs + maxmemory-policy (e.g., allkeys-lru) so caches never OOM.',
      ],
      commonMistakes: [
        'Opening a new PostgreSQL connection per HTTP request without pooling, crashing the DB under modest traffic.',
        'Assuming Read Committed prevents lost updates when reading a value into Python, computing a new value, and writing it back.',
        'Implementing Redis rate limiting with separate GET and INCR calls instead of an atomic Lua script, allowing burst race conditions.',
        'Caching mutable user-specific data without a cache invalidation or short TTL strategy.',
      ],
      realWorldApplications: [
        'Atomic token-credit wallets in PostgreSQL preventing negative balances during concurrent agent tool calls.',
        'Sub-millisecond Redis sliding-window TPM (tokens-per-minute) and RPM (requests-per-minute) rate limiters.',
        'Read-replica routing for heavy analytics dashboards while keeping transactional chat writes on the primary.',
        'Using MongoDB or PostgreSQL JSONB to store variable-schema LLM tool-call payloads and evaluation traces.',
      ],
      interviewQuestions: [
        {
          id: 'iq-04-02-1',
          level: 'Beginner',
          question:
            'What does ACID stand for, and how does Write-Ahead Logging (WAL) provide Durability?',
          directAnswer:
            'ACID stands for Atomicity, Consistency, Isolation, and Durability. WAL provides Durability by sequentially writing and fsyncing every committed change to an append-only log on disk before acknowledging COMMIT, allowing crash recovery even if dirty memory pages were not yet flushed.',
          explanation:
            'Updating random 8KB table pages on disk on every commit would destroy throughput due to random I/O. Instead, PostgreSQL modifies pages in RAM (shared_buffers) and appends a compact sequential record to the WAL. On COMMIT, only the WAL buffer is flushed to disk. If the server crashes, PostgreSQL replays the WAL from the last checkpoint to restore all committed transactions and discard uncommitted ones.',
          realWorldContext:
            'WAL is also the backbone of streaming replication and Point-in-Time Recovery (PITR)—shipping WAL segments to S3 lets you restore a production database to the exact second before an accidental DELETE.',
          followUps: [
            'What happens if you disable synchronous_commit in PostgreSQL?',
            'What is a checkpoint, and why do overly frequent checkpoints hurt write performance?',
          ],
          commonMistakes: [
            'Confusing Consistency in ACID (schema/constraint invariants) with Consistency in the CAP theorem (linearizable reads across replicas).',
          ],
        },
        {
          id: 'iq-04-02-2',
          level: 'Intermediate',
          question:
            'How does PostgreSQL MVCC work, and what happens if autovacuum cannot keep up on a high-UPDATE table?',
          directAnswer:
            'MVCC creates a new tuple version on every UPDATE rather than overwriting in place, tagging rows with xmin and xmax transaction IDs. If autovacuum falls behind, dead tuples accumulate causing table/index bloat, slower scans, and eventually Transaction ID wraparound shutdown.',
          explanation:
            'Because readers see a consistent snapshot based on xmin/xmax without acquiring row locks, PostgreSQL achieves high read/write concurrency. However, old tuple versions remain on disk until VACUUM marks their space reusable. On high-churn tables (like job queues or session heartbeats), dead tuples inflate table size, degrade cache hit ratios, and prevent Index-Only Scans (stale visibility map). Tuning per-table autovacuum_vacuum_scale_factor (e.g., 0.02 instead of 0.2) keeps large tables healthy.',
          codeExample: `-- Tune autovacuum aggressively for a high-churn queue table
ALTER TABLE agent_jobs SET (
    autovacuum_vacuum_scale_factor = 0.02,
    autovacuum_analyze_scale_factor = 0.01
);`,
          codeLanguage: 'sql',
          realWorldContext:
            'Teams using PostgreSQL as a background job queue for document ingestion often hit severe latency spikes until they tune autovacuum and use HOT (Heap-Only Tuple) updates.',
          followUps: [
            'What is a HOT (Heap-Only Tuple) update, and how does fillfactor enable it?',
            'Why does a long-running idle-in-transaction session block VACUUM from reclaiming dead tuples?',
          ],
          commonMistakes: [
            'Disabling autovacuum to "save CPU", which inevitably leads to severe bloat and emergency XID wraparound outages.',
          ],
        },
        {
          id: 'iq-04-02-3',
          level: 'Advanced',
          question:
            'Explain Write Skew and give a concrete example where Repeatable Read fails to prevent it.',
          directAnswer:
            'Write Skew occurs when two concurrent transactions read overlapping data, make disjoint writes based on what they read, and together violate a business invariant. Repeatable Read (Snapshot Isolation) does not detect it because neither transaction modifies the same row.',
          explanation:
            'Suppose a team has a rule: "At least one on-call engineer must remain active." Both Alice and Bob are active. Transaction A checks COUNT(*) = 2 and sets Alice inactive. Concurrently, Transaction B checks COUNT(*) = 2 (from its snapshot) and sets Bob inactive. Both commit because they updated different rows—leaving zero on-call engineers. Preventing Write Skew requires either SERIALIZABLE isolation (which detects read-write dependency cycles and aborts one transaction with serialization error 40001 for retry) or explicit locking (SELECT ... FOR UPDATE on a shared parent row).',
          codeExample: `-- Retryable Serializable transaction in PostgreSQL
BEGIN TRANSACTION ISOLATION LEVEL SERIALIZABLE;
SELECT COUNT(*) FROM on_call WHERE active = TRUE;
-- If count >= 2:
UPDATE on_call SET active = FALSE WHERE engineer_id = 'alice';
COMMIT; -- Fails with SQLSTATE 40001 on write skew; app retries`,
          codeLanguage: 'sql',
          realWorldContext:
            'Write skew appears in budget caps across multiple sub-accounts, double-booking prevention, and enforcing concurrent active agent limits per tenant.',
          followUps: [
            'Why must application code always implement retry logic when using SERIALIZABLE isolation?',
            'How does SELECT ... FOR UPDATE compare to optimistic concurrency control (version column)?',
          ],
          commonMistakes: [
            'Assuming Repeatable Read eliminates all concurrency anomalies.',
            'Using SERIALIZABLE without catching SQLSTATE 40001 serialization failures in the client.',
          ],
        },
        {
          id: 'iq-04-02-4',
          level: 'Senior',
          question:
            'Design the database and caching tier for a multi-tenant GenAI API handling 10,000 req/sec with strict per-tenant token rate limits, billing accuracy, and sub-50ms overhead.',
          directAnswer:
            'Use Redis Cluster with atomic Lua sliding-window limiters for sub-ms rate limiting and response caching, PgBouncer (transaction pooling) in front of PostgreSQL for durable tenant metadata and billing, and asynchronous batched ingestion (Kafka/SQS -> worker) for high-volume usage logs.',
          explanation:
            'Writing 10,000 individual rows/sec synchronously to PostgreSQL on the hot API path will saturate write IOPS and add tail latency. Instead: (1) Edge/API checks Redis Lua token-bucket/sliding-window limiter (<1ms) and optional semantic/exact cache. (2) After streaming the LLM response, the API emits a usage event to a durable queue (Kafka/Redis Streams) and decrements a Redis pre-funded credit counter if hard real-time caps are required. (3) Consumer workers batch-insert usage events into partitioned PostgreSQL tables (partitioned by month) using COPY or multi-row INSERTs, reconciling billing atomically. (4) Read-heavy dashboard queries route to PostgreSQL read replicas.',
          realWorldContext:
            'This exact architecture separates the low-latency inference hot path from durable OLTP billing and analytical reporting in production LLM gateways.',
          followUps: [
            'How do you handle a Redis node failover without letting tenants wildly exceed rate limits or blocking all traffic?',
            'How would you partition the llm_requests table in PostgreSQL once it exceeds 500M rows?',
          ],
          commonMistakes: [
            'Doing synchronous single-row PostgreSQL INSERTs and SUM() quota checks on every incoming API request at 10k RPS.',
            'Forgetting connection pooling (PgBouncer) between horizontally scaled API pods and PostgreSQL.',
          ],
        },
      ],
      quiz: [
        {
          id: 'q-04-02-1',
          question:
            'Why is PgBouncer in transaction pooling mode recommended for serverless or high-concurrency Python backends talking to PostgreSQL?',
          options: [
            'It replaces PostgreSQL\'s query planner with a faster C++ planner',
            'It multiplexes thousands of short-lived client connections onto a small, bounded pool of PostgreSQL server processes',
            'It automatically shards tables across multiple PostgreSQL instances',
            'It eliminates the need for database indexes',
          ],
          correctIndex: 1,
          explanation:
            'PostgreSQL allocates a dedicated OS process per connection. PgBouncer transaction pooling lets thousands of app workers share a small pool of backend processes, preventing RAM exhaustion and CPU thrashing.',
        },
        {
          id: 'q-04-02-2',
          question:
            'Which concurrency anomaly can still occur under PostgreSQL\'s Repeatable Read isolation level?',
          options: [
            'Dirty Read',
            'Non-Repeatable Read',
            'Write Skew',
            'All three can occur',
          ],
          correctIndex: 2,
          explanation:
            'PostgreSQL\'s Repeatable Read (Snapshot Isolation) prevents Dirty Reads, Non-Repeatable Reads, and Phantom Reads, but allows Write Skew when two transactions update disjoint rows based on a shared snapshot.',
        },
        {
          id: 'q-04-02-3',
          question:
            'Why should a Redis sliding-window rate limiter be implemented as a Lua script rather than separate client commands?',
          options: [
            'Lua scripts run on multiple CPU cores simultaneously',
            'Lua scripts execute atomically in Redis, preventing race conditions between checking usage and recording the new request',
            'Redis does not support Sorted Sets outside Lua',
            'Lua scripts bypass Redis persistence',
          ],
          correctIndex: 1,
          explanation:
            'Separate ZREMRANGEBYSCORE, ZRANGE, and ZADD calls from concurrent clients interleave and allow bursts past the limit. A Lua script executes atomically in a single step.',
        },
      ],
      flashcards: [
        {
          id: 'fc-04-02-1',
          front: 'What is the purpose of Write-Ahead Logging (WAL) in PostgreSQL?',
          back: 'Changes are sequentially appended and fsynced to the WAL before heap pages are flushed, ensuring ACID durability, crash recovery, and streaming replication.',
          tag: 'DB Internals',
        },
        {
          id: 'fc-04-02-2',
          front: 'What is a dead tuple in PostgreSQL MVCC?',
          back: 'An obsolete row version left behind by an UPDATE or DELETE that is no longer visible to any active transaction and must be reclaimed by VACUUM.',
          tag: 'MVCC',
        },
        {
          id: 'fc-04-02-3',
          front: 'What is the difference between PgBouncer Session Pooling and Transaction Pooling?',
          back: 'Session pooling binds a DB connection for the entire client session; Transaction pooling binds it only for the duration of a single transaction, enabling much higher concurrency.',
          tag: 'Scaling',
        },
      ],
    },
    {
      id: 'ch-04-03',
      moduleId: 'm04-sql-db',
      number: '4.3',
      title: 'AI & Hybrid Databases: pgvector, Metadata Storage & Retrieval Optimization',
      subtitle:
        'Designing production RAG schemas with PostgreSQL + pgvector, HNSW vs IVFFlat tuning, filtered ANN tradeoffs, and conversation memory.',
      difficulty: 'Advanced',
      estimatedMinutes: 75,
      prerequisites: ['4.1 SQL Mastery', '4.2 Database Internals'],
      topicsCovered: [
        'Storing embeddings with pgvector (vector, halfvec, binary quantization)',
        'Distance operators: Cosine (<=>), Inner Product (<#>), L2 (<->)',
        'HNSW vs IVFFlat index internals and tuning parameters',
        'Hybrid Search: Combining PostgreSQL Full-Text Search (BM25/ts_rank) with Vector Search via RRF',
        'Filtered ANN search tradeoffs (pre-filtering vs post-filtering vs iterative index scans)',
        'Production schemas for multi-turn conversation history and document metadata',
      ],
      content: `## 1. Why PostgreSQL + pgvector for GenAI?

Dedicated vector databases (Pinecone, Qdrant, Milvus) shine at billion-scale distributed workloads. However, for 90% of enterprise GenAI apps (100k to 50M chunks), **PostgreSQL with \`pgvector\`** eliminates dual-write synchronization bugs by keeping **ACID metadata, tenant permissions, full-text indexes, and dense vectors in one transactional engine**.

### Distance Operators in pgvector
| Operator | Metric | Index Operator Class | Best Used When |
| :--- | :--- | :--- | :--- |
| \`<=>\` | Cosine distance ($1 - \\cos\\theta$) | \`vector_cosine_ops\` | Text embeddings (OpenAI, Cohere, BGE) |
| \`<#>\` | Negative inner product | \`vector_ip_ops\` | Unit-normalized embeddings (fastest dot product) |
| \`<->\` | Euclidean (L2) distance | \`vector_l2_ops\` | Magnitude carries meaning (image/metric spaces) |

> **Memory Tip**: Storing 1536-dim \`float32\` (\`vector(1536)\`) takes 6 KB per row. Using \`halfvec(1536)\` (\`float16\`) cuts RAM and HNSW index size by **50%** with virtually zero recall loss.

---

## 2. HNSW vs IVFFlat Indexes

Exact nearest-neighbor search scans every vector ($O(N \\cdot d)$). Approximate Nearest Neighbor (ANN) indexes trade a tiny fraction of recall (e.g., 98% instead of 100%) for 100x faster queries.

| Feature | HNSW (Hierarchical Navigable Small World) | IVFFlat (Inverted File Flat) |
| :--- | :--- | :--- |
| **Data Structure** | Multi-layer proximity graph | k-means Voronoi clusters (lists) |
| **Build Speed & RAM** | Slower build, higher RAM usage | Fast build, lower RAM usage |
| **Query Speed / Recall** | Best latency-to-recall ratio | Good, degrades if data drifts from centroids |
| **Empty Table Creation** | Can be created on an empty table | Must be created *after* loading representative data |
| **Key Build Params** | \`m\` (edges/node, default 16), \`ef_construction\` (64–200) | \`lists\` ($\\approx \\sqrt{N}$ for $N < 1\\text{M}$) |
| **Key Query Params** | \`hnsw.ef_search\` (higher = better recall, slower) | \`ivfflat.probes\` (number of lists scanned) |

\`\`\`sql
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE document_chunks (
    chunk_id     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tenant_id    BIGINT NOT NULL,
    doc_id       BIGINT NOT NULL,
    category     TEXT NOT NULL,
    content      TEXT NOT NULL,
    metadata     JSONB NOT NULL DEFAULT '{}'::jsonb,
    fts_vector   TSVECTOR GENERATED ALWAYS AS (to_tsvector('english', content)) STORED,
    embedding    HALFVEC(1536) NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- HNSW index for fast cosine similarity
CREATE INDEX idx_chunks_embedding_hnsw
ON document_chunks USING hnsw (embedding halfvec_cosine_ops)
WITH (m = 16, ef_construction = 128);

-- GIN index for lexical full-text search
CREATE INDEX idx_chunks_fts_gin
ON document_chunks USING gin (fts_vector);

-- B-Tree index for tenant isolation and metadata filtering
CREATE INDEX idx_chunks_tenant_cat
ON document_chunks (tenant_id, category);
\`\`\`

---

## 3. Hybrid Search: SQL Full-Text + Vector with Reciprocal Rank Fusion (RRF)

Dense embeddings excel at semantic similarity ("how to reset billing" $\\leftrightarrow$ "update payment method") but struggle with exact acronyms, error codes (\`ERR_504_GATEWAY\`), and product SKUs. **Hybrid Search** merges lexical search and vector search using **Reciprocal Rank Fusion (RRF)**:

$$\\text{RRF}(d) = \\frac{1}{k + \\text{rank}_{\\text{vector}}(d)} + \\frac{1}{k + \\text{rank}_{\\text{lexical}}(d)}, \\quad k = 60$$

\`\`\`mermaid
flowchart TD
    Q["User Query + Tenant Filter"] --> V["Vector Search (HNSW halfvec_cosine_ops)"]
    Q --> L["Lexical Search (GIN tsvector / ts_rank_cd)"]
    V --> R1["Top 40 Semantic Candidates + Rank"]
    L --> R2["Top 40 Lexical Candidates + Rank"]
    R1 --> F["FULL OUTER JOIN + RRF Score Fusion"]
    R2 --> F
    F --> OUT["Top 10 Hybrid Chunks to Reranker / LLM"]
\`\`\`

\`\`\`sql
WITH vector_search AS (
    SELECT
        chunk_id,
        ROW_NUMBER() OVER (ORDER BY embedding <=> $1::halfvec) AS v_rank
    FROM document_chunks
    WHERE tenant_id = $2
    ORDER BY embedding <=> $1::halfvec
    LIMIT 40
),
lexical_search AS (
    SELECT
        chunk_id,
        ROW_NUMBER() OVER (
            ORDER BY ts_rank_cd(fts_vector, websearch_to_tsquery('english', $3)) DESC
        ) AS l_rank
    FROM document_chunks
    WHERE tenant_id = $2
      AND fts_vector @@ websearch_to_tsquery('english', $3)
    LIMIT 40
)
SELECT
    c.chunk_id,
    c.content,
    c.metadata,
    COALESCE(1.0 / (60 + v.v_rank), 0.0) +
    COALESCE(1.0 / (60 + l.l_rank), 0.0) AS rrf_score
FROM vector_search v
FULL OUTER JOIN lexical_search l ON v.chunk_id = l.chunk_id
JOIN document_chunks c ON c.chunk_id = COALESCE(v.chunk_id, l.chunk_id)
ORDER BY rrf_score DESC
LIMIT 10;
\`\`\`

---

## 4. The Filtered ANN Tradeoff

Combining \`WHERE tenant_id = 42 AND category = 'legal'\` with \`ORDER BY embedding <=> $1 LIMIT 10\` is notoriously tricky:

1. **Post-filtering**: Traverse the HNSW graph globally for top-40 candidates, then apply \`WHERE\`. If tenant 42 owns only 0.5% of the table, you may end up with **0 results** (severe recall collapse!).
2. **Pre-filtering**: Use the B-Tree index on \`(tenant_id, category)\` to fetch matching rows, then compute exact vector distances. Fast if the filter matches < 5,000 rows, slow if it matches 500,000 rows.
3. **Iterative Index Scans (pgvector 0.8+)**: Enable \`SET hnsw.iterative_scan = relaxed_order;\` so pgvector automatically keeps traversing the HNSW graph until enough rows satisfy the \`WHERE\` filter.
4. **Physical Partitioning**: For multi-tenant SaaS, \`PARTITION BY LIST (tenant_id)\` or \`PARTITION BY HASH (tenant_id)\` gives each partition its own compact HNSW index, guaranteeing tenant isolation and high recall.

---

## 5. Conversation History & Agent State Schema

Production GenAI apps need structured storage for multi-turn threads, tool calls, token accounting, and branching checkpoints:

\`\`\`sql
CREATE TABLE conversations (
    conversation_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       BIGINT NOT NULL,
    user_id         BIGINT NOT NULL,
    title           TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE messages (
    message_id      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    conversation_id UUID NOT NULL REFERENCES conversations(conversation_id) ON DELETE CASCADE,
    seq_num         INT NOT NULL,
    role            TEXT NOT NULL CHECK (role IN ('system', 'user', 'assistant', 'tool')),
    content         TEXT,
    tool_calls      JSONB,
    citations       JSONB,
    token_count     INT NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (conversation_id, seq_num)
);

CREATE INDEX idx_messages_conv_seq ON messages (conversation_id, seq_num DESC);
\`\`\`
`,
      keyConcepts: [
        'pgvector keeps ACID metadata, tenant ACLs, full-text search, and vector embeddings in a single transactional database',
        'HNSW offers superior query latency and recall over IVFFlat and supports incremental inserts on empty tables',
        'halfvec (float16) halves memory footprint and HNSW index size with negligible recall degradation',
        'Hybrid search combines dense vector similarity with lexical search (tsvector/BM25) using Reciprocal Rank Fusion (RRF)',
        'Filtered ANN search suffers recall collapse under post-filtering; solve it with pgvector iterative scans or tenant partitioning',
      ],
      quickRevision: [
        'Use <=> for cosine distance, <#> for negative inner product, <-> for L2 distance.',
        'Always match the query distance operator to the index operator class (e.g., <=> requires vector_cosine_ops or halfvec_cosine_ops).',
        'Set hnsw.iterative_scan = relaxed_order (pgvector 0.8+) when combining selective WHERE filters with HNSW.',
        'Use RRF (1/(60 + rank)) to merge vector and lexical scores without fragile min-max score normalization.',
        'Model conversation history with (conversation_id, seq_num) unique ordering and JSONB for tool calls/citations.',
      ],
      commonMistakes: [
        'Creating an HNSW index with vector_l2_ops but querying with <=> (cosine distance), causing PostgreSQL to ignore the index and run a Seq Scan.',
        'Using naive post-filtering on a multi-tenant table without iterative scans or partitioning, returning fewer than LIMIT k results.',
        'Creating an IVFFlat index on an empty table before data is loaded, resulting in useless centroids.',
        'Storing full 1536-dim float32 vectors in RAM when halfvec or binary quantization + rescoring fits 2x–32x more data in memory.',
      ],
      realWorldApplications: [
        'Enterprise RAG search engines enforcing row-level tenant ACLs inside the same SQL transaction as vector retrieval.',
        'Hybrid support-ticket search combining exact error-code matching (GIN tsvector) with semantic intent matching (HNSW).',
        'Multi-turn AI copilot memory stores supporting audit trails, citations, and deterministic message ordering.',
      ],
      interviewQuestions: [
        {
          id: 'iq-04-03-1',
          level: 'Beginner',
          question:
            'Why do production RAG systems use Hybrid Search instead of pure vector search?',
          directAnswer:
            'Pure vector search captures semantic meaning well but often misses exact keywords, rare acronyms, product SKUs, and error codes. Hybrid search combines dense vector retrieval with lexical search (BM25/tsvector) so both semantic intent and exact terms rank highly.',
          explanation:
            'Dense embedding models compress text into a fixed-size vector, inevitably smoothing over rare proper nouns, IDs, or exact version numbers (e.g., "CVE-2025-1042"). Lexical search excels at exact token matches using inverted indexes. Merging both candidate lists via Reciprocal Rank Fusion (RRF) gives robust recall across both conceptual questions and exact-match lookups without needing to calibrate incompatible score scales.',
          realWorldContext:
            'Developer documentation copilots and legal/medical search tools consistently see 10–20% higher retrieval recall after adding lexical + RRF hybrid search.',
          followUps: [
            'Why is RRF preferred over simply summing cosine similarity and BM25 scores?',
            'Where does a cross-encoder reranker fit after hybrid retrieval?',
          ],
          commonMistakes: [
            'Adding raw BM25 scores (unbounded positive numbers) directly to cosine similarity (0 to 1) without normalization or rank fusion.',
          ],
        },
        {
          id: 'iq-04-03-2',
          level: 'Intermediate',
          question:
            'Compare HNSW and IVFFlat indexes in pgvector. When would you choose one over the other?',
          directAnswer:
            'HNSW builds a multi-layer proximity graph offering faster queries, higher recall, and support for empty-table creation, at the cost of higher memory and slower build times. IVFFlat clusters vectors into lists, using less RAM and building faster, but requires pre-loaded data and has lower recall/speed tradeoffs.',
          explanation:
            'For most production RAG systems, HNSW is the default choice because query latency is consistently low and recall remains high as new documents are incrementally inserted. IVFFlat is mainly useful when RAM is severely constrained or when you rebuild an entire static index periodically. In HNSW, increasing m and ef_construction improves recall at build time, while increasing hnsw.ef_search at query time trades latency for higher recall.',
          codeExample: `-- Tuning HNSW query-time recall inside a transaction
BEGIN;
SET LOCAL hnsw.ef_search = 100;
SELECT chunk_id, content
FROM document_chunks
ORDER BY embedding <=> $1::halfvec
LIMIT 10;
COMMIT;`,
          codeLanguage: 'sql',
          realWorldContext:
            'When memory budgets tighten on a 10M-vector PostgreSQL instance, switching from float32 HNSW to halfvec HNSW keeps HNSW\'s speed while cutting RAM in half.',
          followUps: [
            'Why does pgvector silently fall back to a Sequential Scan if the operator class mismatches the query operator?',
            'How does binary quantization + rescoring reduce memory usage by 32x?',
          ],
          commonMistakes: [
            'Building an IVFFlat index before inserting rows, causing all vectors to land in degenerate clusters.',
            'Leaving hnsw.ef_search at the default 40 while asking for LIMIT 100.',
          ],
        },
        {
          id: 'iq-04-03-3',
          level: 'Advanced',
          question:
            'Explain the filtered ANN problem in multi-tenant RAG with pgvector and how to solve it.',
          directAnswer:
            'When combining a selective metadata filter (e.g., tenant_id) with an HNSW index, naive post-filtering scans only ef_search global neighbors and discards non-matching rows, causing empty or low-recall results. Solve it with pgvector 0.8+ iterative index scans, B-Tree pre-filtering for small tenants, or table partitioning by tenant_id.',
          explanation:
            'An HNSW graph indexes all rows together without awareness of WHERE predicates. If tenant A has 0.1% of the rows and ef_search is 40, the top 40 global neighbors may contain zero rows from tenant A. Enabling hnsw.iterative_scan = relaxed_order instructs pgvector to continue walking the graph until LIMIT k matching rows are found. For large multi-tenant systems with strict isolation, partitioning document_chunks by tenant_id (or hash-partitioning + separate partitions for whale tenants) ensures each HNSW index is small, isolated, and cache-friendly.',
          codeExample: `SET LOCAL hnsw.iterative_scan = relaxed_order;
SET LOCAL hnsw.max_scan_tuples = 20000;

SELECT chunk_id, content
FROM document_chunks
WHERE tenant_id = 42 AND category = 'contracts'
ORDER BY embedding <=> $1::halfvec
LIMIT 10;`,
          codeLanguage: 'sql',
          realWorldContext:
            'Multi-tenant enterprise RAG platforms routinely experience "missing documents" bug reports caused purely by HNSW post-filtering recall collapse.',
          followUps: [
            'What is the difference between strict_order and relaxed_order in pgvector iterative scans?',
            'When does PostgreSQL\'s planner choose a B-Tree scan + exact distance sort instead of the HNSW index?',
          ],
          commonMistakes: [
            'Assuming that creating a B-Tree index on tenant_id automatically makes an HNSW index tenant-aware.',
          ],
        },
        {
          id: 'iq-04-03-4',
          level: 'Senior',
          question:
            'At what scale does PostgreSQL + pgvector stop being sufficient, and how would you migrate to or pair it with a dedicated vector database?',
          directAnswer:
            'pgvector comfortably handles up to ~10–50M vectors on a well-provisioned node (especially with halfvec/binary quantization and partitioning). Beyond ~50–100M vectors, high write QPS, or multi-region low-latency requirements, pair PostgreSQL (system of record) with a distributed vector engine (Qdrant/Milvus/Pinecone) synced via transactional outbox + CDC.',
          explanation:
            'HNSW graphs must mostly fit in RAM to avoid catastrophic random disk I/O during graph traversal. Even with halfvec (3 KB/vector + graph edges), 100M vectors requires >400 GB RAM on a single primary. When migrating to a dedicated vector DB, keep PostgreSQL as the source of truth for documents, permissions, and chunks. Use the Transactional Outbox pattern (or Debezium CDC on WAL) so document updates and deletes are reliably propagated to the vector DB with idempotent upserts—preventing ghost chunks from deleted or unauthorized documents.',
          realWorldContext:
            'Large-scale enterprise search platforms start on pgvector for speed of shipping and ACID simplicity, then introduce Qdrant/Milvus via CDC only when corpus size or tenant count outgrows single-node RAM.',
          followUps: [
            'How do you enforce fine-grained document ACLs (e.g., Google Drive permissions) in a dedicated vector DB without leaking unauthorized chunks?',
            'How do you perform zero-downtime embedding model migrations (e.g., 1536-dim to 3072-dim)?',
          ],
          commonMistakes: [
            'Writing to PostgreSQL and Pinecone in two separate HTTP calls without an outbox/retry queue, causing permanent data drift on partial failures.',
          ],
        },
      ],
      quiz: [
        {
          id: 'q-04-03-1',
          question:
            'What happens if you create an HNSW index with vector_l2_ops and query with ORDER BY embedding <=> $1 LIMIT 10?',
          options: [
            'pgvector automatically converts cosine distance to L2 distance and uses the index',
            'PostgreSQL ignores the HNSW index and performs a Sequential Scan',
            'PostgreSQL raises a runtime error',
            'The query returns random rows',
          ],
          correctIndex: 1,
          explanation:
            'The <=> operator is cosine distance and requires vector_cosine_ops (or halfvec_cosine_ops). A mismatch causes the planner to ignore the index.',
        },
        {
          id: 'q-04-03-2',
          question:
            'How does switching from vector(1536) to halfvec(1536) impact storage and memory in pgvector?',
          options: [
            'It doubles storage size for higher precision',
            'It reduces vector storage and HNSW index memory by roughly 50% with minimal recall loss',
            'It disables HNSW indexing',
            'It reduces dimensionality from 1536 to 768',
          ],
          correctIndex: 1,
          explanation:
            'halfvec stores each dimension as 16-bit float (float16) instead of 32-bit float, keeping all 1536 dimensions while halving memory footprint.',
        },
        {
          id: 'q-04-03-3',
          question:
            'Why is Reciprocal Rank Fusion (RRF) widely used in hybrid SQL + vector search?',
          options: [
            'It trains a neural network inside PostgreSQL',
            'It merges ranked lists from incompatible scoring scales (e.g., cosine distance and ts_rank) using only rank positions',
            'It replaces the need for any database indexes',
            'It guarantees 100% exact nearest neighbor recall',
          ],
          correctIndex: 1,
          explanation:
            'RRF computes 1 / (k + rank) for each retrieval method, avoiding brittle score normalization between lexical and vector scores.',
        },
      ],
      flashcards: [
        {
          id: 'fc-04-03-1',
          front: 'What are the three main pgvector distance operators?',
          back: '<=> (Cosine distance), <#> (Negative Inner Product), and <-> (Euclidean / L2 distance).',
          tag: 'pgvector',
        },
        {
          id: 'fc-04-03-2',
          front: 'What is the Reciprocal Rank Fusion (RRF) formula?',
          back: 'RRF(d) = sum over retrievers of 1 / (k + rank(d)), typically with k = 60.',
          tag: 'Hybrid Search',
        },
        {
          id: 'fc-04-03-3',
          front: 'How does pgvector 0.8+ solve HNSW post-filtering recall collapse?',
          back: 'Iterative index scans (SET hnsw.iterative_scan = relaxed_order), which continue traversing the HNSW graph until enough rows pass the WHERE filter.',
          tag: 'Filtered ANN',
        },
      ],
    },
  ],
};
