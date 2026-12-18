import type { Module } from '../../types/curriculum';

export const module02Dsa: Module = {
  id: 'm02-dsa',
  number: 2,
  slug: 'data-structures-algorithms',
  title: 'Data Structures & Algorithms for AI Engineers',
  shortTitle: 'DSA for AI',
  description:
    'Master algorithmic complexity, hashing, sliding windows, heaps, tries, graphs, sorting, and dynamic programming—grounded directly in LLM tokenizers, top-k vector retrieval, beam search, and agent orchestration.',
  phase: 'Foundations',
  difficulty: 'Intermediate',
  estimatedHours: 12,
  prerequisites: ['Module 1: Python Engineering & Internals'],
  chapters: [
    {
      id: 'm02-c01',
      moduleId: 'm02-dsa',
      number: '2.1',
      title: 'Complexity Analysis, Arrays, Hashing, Two Pointers & Sliding Window',
      subtitle: 'Big-O bounds, hash tables, prefix sums, and linear-time windowing for token streams and caches',
      difficulty: 'Intermediate',
      estimatedMinutes: 60,
      prerequisites: ['1.1 Python Fundamentals & CPython Internals'],
      topicsCovered: [
        'Big-O, Amortized Analysis & Space-Time Trade-offs',
        'Arrays, Dynamic Resizing & Immutable String Building',
        'Hash Tables, Sets, Dicts & Collision Resolution',
        'Prefix Sums for O(1) Range Queries',
        'Two Pointers (Opposite-End & Fast/Slow)',
        'Sliding Window (Fixed & Variable) for Token Windowing & Rate Limits',
      ],
      content: `## Why DSA Matters in GenAI Engineering

Every major component of an AI stack rests on classical algorithmic primitives:
- **Transformer Self-Attention** has \`O(N^2)\` time and memory complexity in sequence length \`N\`, which is why **Sliding Window Attention** (Mistral) and **KV-Cache Ring Buffers** exist.
- **Semantic & Exact Caching** relies on \`O(1)\` hash lookups and LRU eviction.
- **RAG Chunking** with token overlap is a textbook **Sliding Window** over a token array.

### Complexity Cheat Sheet for AI Engineers

| Complexity | Name | Max \`n\` (~10ms in Python) | Classic AI / System Example |
| --- | --- | --- | --- |
| \`O(1)\` | Constant | Any | Hash-table lookup, KV-cache index, array element access |
| \`O(log n)\` | Logarithmic | \`10^18\` | Binary search on sorted timestamps, HNSW graph traversal (approx.) |
| \`O(n)\` | Linear | \`~10^6\` | Single-pass sliding window chunking, dot product over \`n\` dims |
| \`O(n log n)\` | Linearithmic | \`~10^5\` | Sorting retrieval scores (Timsort), Reciprocal Rank Fusion |
| \`O(n^2)\` | Quadratic | \`~2,000\` | Full self-attention \`QK^T\`, pairwise cosine similarity matrix |
| \`O(2^n)\` | Exponential | \`~20\` | Exhaustive subset search without pruning or DP |

### Sliding Window & Two Pointers Pattern

A naive nested loop inspecting all contiguous subarrays takes \`O(n^2)\`. The **Sliding Window** maintains a window \`[left, right]\` where \`right\` expands and \`left\` shrinks whenever an invariant (like \`window_tokens <= max_tokens\`) is violated. Because each pointer moves forward at most \`n\` times, total work is strictly \`O(n)\`.

\`\`\`mermaid
flowchart LR
    A["Expand right pointer: add token[right]"] --> B{"Window valid? (tokens <= budget)"}
    B -- Yes --> C["Record best window / emit chunk"]
    B -- No --> D["Shrink left pointer: remove token[left]"]
    D --> B
    C --> A
\`\`\`

### Prefix Sums for \`O(1)\` Subarray Queries

Given token counts per sentence \`counts = [12, 8, 25, 14]\`, building a prefix sum array \`prefix = [0, 12, 20, 45, 59]\` in \`O(n)\` lets you compute the exact token count of any contiguous range \`[i, j]\` in \`O(1)\`:
\`tokens(i..j) = prefix[j + 1] - prefix[i]\`.

### Runnable Example: Sliding Window Token Budget, Prefix Sums & Hash-Based Deduplication

\`\`\`python
from collections import defaultdict


def longest_context_window(sentence_tokens: list[int], max_budget: int) -> tuple[int, int]:
    """
    Find the longest contiguous span of sentences [l, r] whose total tokens <= max_budget.
    Time: O(n), Space: O(1).
    """
    left = 0
    current_sum = 0
    best_span = (0, -1)

    for right, tok in enumerate(sentence_tokens):
        current_sum += tok
        while current_sum > max_budget and left <= right:
            current_sum -= sentence_tokens[left]
            left += 1
        if right - left > best_span[1] - best_span[0]:
            best_span = (left, right)
    return best_span


def build_prefix_sums(values: list[int]) -> list[int]:
    """Prefix sums for O(1) range sum queries."""
    prefix = [0] * (len(values) + 1)
    for i, val in enumerate(values):
        prefix[i + 1] = prefix[i] + val
    return prefix


def group_near_duplicate_prompts(prompts: list[str]) -> list[list[str]]:
    """Group prompts sharing the exact same bag-of-words signature in O(N * K)."""
    buckets: dict[tuple[str, ...], list[str]] = defaultdict(list)
    for p in prompts:
        signature = tuple(sorted(set(p.lower().split())))
        buckets[signature].append(p)
    return list(buckets.values())


if __name__ == "__main__":
    sent_tokens = [40, 120, 80, 60, 50, 200, 30]
    l, r = longest_context_window(sent_tokens, max_budget=250)
    prefix = build_prefix_sums(sent_tokens)
    print(f"Best span: [{l}, {r}] -> total tokens = {prefix[r + 1] - prefix[l]}")

    prompts = [
        "Explain RAG architecture",
        "architecture RAG explain",
        "What is LoRA fine-tuning",
    ]
    print("Grouped prompts:", group_near_duplicate_prompts(prompts))
\`\`\``,
      keyConcepts: [
        'Sliding window reduces O(n^2) contiguous subarray problems to O(n) whenever window validity is monotonic.',
        'Prefix sums precompute cumulative totals in O(n) to answer arbitrary range-sum queries in O(1).',
        'Hash tables (dict/set) trade O(n) extra space for O(1) average lookup, frequency counting, and deduplication.',
        'String concatenation in a Python loop (`s += chunk`) can degrade to O(n^2); always collect in a list and `"".join(parts)` for O(n).',
        'Two pointers on sorted arrays or opposite ends eliminate nested loops in O(n) time and O(1) extra space.',
      ],
      quickRevision: [
        'Use `"".join(chunks)` instead of `+=` when assembling streamed LLM tokens.',
        'Use `collections.Counter` for frequency histograms and `defaultdict(list)` for hash grouping.',
        'Sliding window requires non-negative contributions for monotonic shrinking; if negative numbers exist, use Prefix Sum + HashMap instead!',
        'Amortized O(1) for `list.append()` holds because dynamic arrays double/over-allocate capacity geometrically.',
        'Two-sum with HashMap is O(n) time / O(n) space; on a sorted array, Two Pointers is O(n) time / O(1) space.',
      ],
      commonMistakes: [
        'Applying a standard shrinking sliding window when array elements can be negative (shrinking `left` may increase the sum instead of decreasing it).',
        'Concatenating thousands of streamed tokens with `text += token` instead of appending to a list and joining.',
        'Forgetting off-by-one indexing in prefix sums (`prefix` has length `n + 1` with `prefix[0] = 0`).',
        'Assuming hash lookups are worst-case O(1) — pathological hash collisions degrade to O(n).',
      ],
      realWorldApplications: [
        'Splitting long documents into overlapping token windows (e.g., 512 tokens with 64-token overlap) for RAG.',
        'Implementing sliding-window rate limiters (requests in the last 60 seconds) in AI gateways.',
        'Exact-match prompt caching using SHA-256 hash keys in Redis/dict for O(1) cache hits.',
        'Trimming conversation history to fit a strict LLM context window budget using prefix sums or two pointers.',
      ],
      interviewQuestions: [
        {
          id: 'm02-c01-iq1',
          level: 'Beginner',
          question: 'Why is building a string by concatenating `s += token` in a loop potentially O(n^2), and how do you make it O(n)?',
          directAnswer:
            'Python strings are immutable, so `s += token` allocates a new string and copies all existing characters on each step (`1 + 2 + ... + n = O(n^2)`). Appending tokens to a list and calling `"".join(tokens)` runs in guaranteed O(n) time.',
          explanation:
            'While CPython has a fragile peephole optimization that mutates a string in-place if its refcount is 1, any second reference (e.g., logging or caching) disables it immediately. `"".join(parts)` computes the exact total length in one pass, allocates one buffer, and copies each piece once.',
          codeExample: `# O(n) guaranteed across all Python runtimes
tokens = ["Hello", " ", "world", "!"]
output = "".join(tokens)`,
          codeLanguage: 'python',
          realWorldContext:
            'Streaming 4,000 tokens from an LLM response and concatenating them with `+=` while also yielding intermediate chunks (refcount > 1) triggers O(n^2) copying.',
          followUps: [
            'When does CPython’s in-place string concatenation optimization break?',
          ],
          commonMistakes: [
            'Assuming `s += chunk` is always O(1) because quick benchmarks without aliasing hit CPython’s refcount==1 optimization.',
          ],
        },
        {
          id: 'm02-c01-iq2',
          level: 'Intermediate',
          question: 'Given an array of integers (which may include negative numbers) and target `k`, how do you count subarrays summing to `k` in O(n)? Why does Sliding Window fail here?',
          directAnswer:
            'Sliding Window fails because negative numbers break monotonicity (expanding right can decrease the sum, shrinking left can increase it). Instead, use Prefix Sum + HashMap: track frequencies of seen prefix sums and add `seen[curr_prefix - k]` at each step.',
          explanation:
            'A subarray `(i, j]` sums to `k` iff `prefix[j] - prefix[i] == k`, i.e., `prefix[i] == prefix[j] - k`. Initializing `seen = {0: 1}` handles subarrays starting at index 0, giving O(n) time and O(n) space.',
          codeExample: `from collections import Counter

def subarray_sum_count(nums: list[int], k: int) -> int:
    seen = Counter({0: 1})
    prefix = 0
    total = 0
    for x in nums:
        prefix += x
        total += seen[prefix - k]
        seen[prefix] += 1
    return total`,
          codeLanguage: 'python',
          realWorldContext:
            'Detecting net reward/cost anomalies or zero-sum token balance windows in agent trajectory logs.',
          followUps: [
            'How would you modify this to return the *longest* subarray summing to `k`?',
          ],
          commonMistakes: [
            'Forgetting to initialize `seen = {0: 1}`, missing all valid subarrays starting at index 0.',
          ],
        },
        {
          id: 'm02-c01-iq3',
          level: 'Advanced',
          question: 'How does an O(1) LRU Cache work under the hood, and how would you implement one from scratch in Python?',
          directAnswer:
            'Combine a HashMap (`key -> Node`) for O(1) lookup with a Doubly Linked List maintaining recency order (head = most recent, tail = least recent) for O(1) move-to-front and eviction.',
          explanation:
            'A plain HashMap has no recency order; a plain Linked List has O(n) lookup. Storing node pointers inside the HashMap bridges both worlds. In Python, `collections.OrderedDict` already implements this exact HashMap + Doubly Linked List structure via `move_to_end()` and `popitem(last=False)`.',
          codeExample: `from collections import OrderedDict

class LRUCache:
    def __init__(self, capacity: int) -> None:
        self.cap = capacity
        self.data: OrderedDict[str, str] = OrderedDict()

    def get(self, key: str) -> str | None:
        if key not in self.data:
            return None
        self.data.move_to_end(key)
        return self.data[key]

    def put(self, key: str, value: str) -> None:
        if key in self.data:
            self.data.move_to_end(key)
        self.data[key] = value
        if len(self.data) > self.cap:
            self.data.popitem(last=False)`,
          codeLanguage: 'python',
          realWorldContext:
            'Prompt-prefix caches, embedding caches, and vLLM KV-cache block eviction policies rely directly on LRU / LFU cache mechanics.',
          followUps: [
            'How would you add a TTL (time-to-live) to this LRU cache without scanning all keys?',
          ],
          commonMistakes: [
            'Using a Python `list` to track recency (`list.remove(key)` is O(n), violating the O(1) requirement).',
          ],
        },
        {
          id: 'm02-c01-iq4',
          level: 'Senior',
          question: 'Design a sliding-window token rate limiter that enforces at most `M` tokens per rolling 60-second window per tenant with O(1) amortized operations.',
          directAnswer:
            'Use a per-tenant `collections.deque` storing `(timestamp, token_count)` pairs along with a running `window_tokens` sum. On each request, pop expired entries from the left (`now - ts >= 60`) while subtracting their counts; admit if `window_tokens + req_tokens <= M`.',
          explanation:
            'Each request is pushed once to the right of the deque and popped at most once from the left, making time complexity amortized O(1). For millions of RPS across distributed nodes, replace exact per-request logs with fixed sub-window buckets (Sliding Window Counter) in Redis.',
          codeExample: `from collections import deque
import time

class SlidingWindowTokenLimiter:
    def __init__(self, max_tokens: int, window_sec: float = 60.0) -> None:
        self.max_tokens = max_tokens
        self.window_sec = window_sec
        self.events: deque[tuple[float, int]] = deque()
        self.current_tokens = 0

    def allow(self, tokens: int) -> bool:
        now = time.monotonic()
        while self.events and now - self.events[0][0] >= self.window_sec:
            _, expired = self.events.popleft()
            self.current_tokens -= expired
        if self.current_tokens + tokens > self.max_tokens:
            return False
        self.events.append((now, tokens))
        self.current_tokens += tokens
        return True`,
          codeLanguage: 'python',
          realWorldContext:
            'LLM API gateways (LiteLLM, Portkey, OpenAI edge proxies) enforce TPM (Tokens Per Minute) quotas using sliding-window counters to prevent boundary-burst abuse.',
          followUps: [
            'How do you handle the fact that LLM output tokens are only known *after* generation finishes?',
          ],
          commonMistakes: [
            'Using a fixed 1-minute tumbling window, which allows 2x burst traffic at the 0:59–1:01 boundary.',
          ],
        },
      ],
      quiz: [
        {
          id: 'm02-c01-q1',
          question: 'What is the time complexity of querying the sum of any subarray `[l, r]` after building a prefix sum array?',
          options: ['O(n)', 'O(log n)', 'O(1)', 'O(r - l)'],
          correctIndex: 2,
          explanation: 'Using `prefix[r + 1] - prefix[l]` computes any range sum in O(1) time.',
        },
        {
          id: 'm02-c01-q2',
          question: 'Which two data structures combine to implement an O(1) `get` and `put` LRU Cache?',
          options: [
            'Stack and Binary Search Tree',
            'HashMap and Doubly Linked List',
            'Min-Heap and Array',
            'Trie and Queue',
          ],
          correctIndex: 1,
          explanation:
            'The HashMap provides O(1) key lookup to node references, and the Doubly Linked List provides O(1) node promotion and tail eviction.',
        },
        {
          id: 'm02-c01-q3',
          question: 'When does a standard shrinking Sliding Window algorithm FAIL to find the target subarray sum?',
          options: [
            'When the array is unsorted',
            'When the array contains duplicate positive integers',
            'When the array contains negative integers',
            'When the target sum is larger than the maximum element',
          ],
          correctIndex: 2,
          explanation:
            'Negative integers break the monotonic relationship between window size and window sum.',
        },
      ],
      flashcards: [
        {
          id: 'm02-c01-fc1',
          front: 'What is the amortized time complexity of `list.append()` in Python and why?',
          back: 'O(1) amortized, because CPython over-allocates extra pointer capacity geometrically on resize so most appends require no reallocation.',
          tag: 'Complexity',
        },
        {
          id: 'm02-c01-fc2',
          front: 'What is the Prefix Sum formula for the sum of elements from index `l` to `r` inclusive?',
          back: '`prefix[r + 1] - prefix[l]`, where `prefix[0] = 0` and `prefix[i + 1] = prefix[i] + arr[i]`.',
          tag: 'Prefix Sums',
        },
        {
          id: 'm02-c01-fc3',
          front: 'How does `collections.deque` differ from `list` for queue operations?',
          back: '`deque.popleft()` is O(1) (doubly-linked block list), whereas `list.pop(0)` is O(n) due to shifting all remaining pointers.',
          tag: 'Data Structures',
        },
      ],
    },
    {
      id: 'm02-c02',
      moduleId: 'm02-dsa',
      number: '2.2',
      title: 'Trees, Heaps, Tries & Graphs',
      subtitle: 'Hierarchical structures, priority queues for top-k retrieval, tries for tokenizers, and graph traversal',
      difficulty: 'Intermediate',
      estimatedMinutes: 65,
      prerequisites: ['2.1 Complexity Analysis, Arrays, Hashing, Two Pointers & Sliding Window'],
      topicsCovered: [
        'Linked Lists, Stacks & Queues (Monotonic Stacks, Deques)',
        'Binary Trees, BSTs & Recursive Traversals (Pre/In/Post/Level)',
        'Heaps / Priority Queues (heapq) & Top-K Retrieval in O(n log k)',
        'Tries (Prefix Trees) for Tokenizers & Autocomplete',
        'Graphs: Adjacency Lists, BFS, DFS & Topological Sort (DAGs)',
        'Union-Find (Disjoint Set Union) with Path Compression',
      ],
      content: `## Non-Linear Data Structures Powering Modern AI

Once data has hierarchy, priority, shared prefixes, or relationships, linear structures are no longer enough:
- **Heaps (Priority Queues)** power **Top-K vector retrieval**, **Beam Search**, and **Task Schedulers** in \`O(n log k)\` instead of \`O(n log n)\`.
- **Tries (Prefix Trees)** power **subword tokenizers** (WordPiece/SentencePiece longest-prefix matching), **KV-cache prefix sharing (RadixAttention in SGLang)**, and guardrails/PII dictionaries.
- **Graphs (DAGs, BFS/DFS, Topological Sort)** power **Agent Workflows (LangGraph)**, **HNSW Vector Indexes**, **Knowledge Graphs (GraphRAG)**, and **PyTorch Autograd Computation Graphs**.

\`\`\`mermaid
flowchart TD
    ROOT["Trie Root ''"] --> A["'t'"]
    ROOT --> B["'a'"]
    A --> A1["'o' -> 'k' -> 'e' -> 'n' (*)"]
    A --> A2["'r' -> 'a' -> 'n' -> 's' (*)"]
    B --> B1["'g' -> 'e' -> 'n' -> 't' (*)"]
\`\`\`

### Choosing the Right Structure

| Structure | Key Operation Complexity | Python Built-in / Pattern | Direct GenAI Application |
| --- | --- | --- | --- |
| **Min/Max Heap** | Push/Pop \`O(log k)\`, Peek \`O(1)\` | \`heapq\` (min-heap; negate keys for max-heap) | Top-K RAG retrieval, Beam Search frontier |
| **Trie (Radix Tree)** | Insert/Search \`O(L)\` (word length \`L\`) | Nested \`dict\` or \`TrieNode\` | BPE/WordPiece lookup, SGLang RadixAttention KV-cache |
| **Graph (Adj List)** | BFS/DFS \`O(V + E)\` | \`dict[node, list[neighbor]]\` | HNSW search, LangGraph agent DAGs, Autograd |
| **Union-Find (DSU)** | Union/Find \`O(alpha(n)) ~ O(1)\` | \`parent[]\` + \`rank[]\` | Entity resolution & clustering in Knowledge Graphs |

### Runnable Example: Top-K Retrieval with \`heapq\`, Prefix Trie & Kahn's Topological Sort

\`\`\`python
from collections import defaultdict, deque
import heapq


def top_k_documents(scored_docs: list[tuple[float, str]], k: int) -> list[tuple[float, str]]:
    """
    Maintain a size-k min-heap to find top-k highest-scoring docs in O(n log k).
    Much faster than sorting all n docs when n >> k (e.g., n=1M, k=10).
    """
    min_heap: list[tuple[float, str]] = []
    for score, doc_id in scored_docs:
        if len(min_heap) < k:
            heapq.heappush(min_heap, (score, doc_id))
        elif score > min_heap[0][0]:
            heapq.heapreplace(min_heap, (score, doc_id))
    return sorted(min_heap, reverse=True)


class TokenTrie:
    """Prefix tree supporting O(L) longest-prefix matching for tokenization."""
    def __init__(self) -> None:
        self.root: dict[str, object] = {}

    def insert(self, token: str, token_id: int) -> None:
        node = self.root
        for ch in token:
            node = node.setdefault(ch, {})  # type: ignore[assignment]
        node["#"] = token_id

    def longest_prefix_match(self, text: str, start: int = 0) -> tuple[str, int] | None:
        node = self.root
        best: tuple[str, int] | None = None
        for i in range(start, len(text)):
            ch = text[i]
            if ch not in node:
                break
            node = node[ch]  # type: ignore[assignment]
            if "#" in node:
                best = (text[start : i + 1], node["#"])  # type: ignore[index]
        return best


def topological_sort_dag(nodes: list[str], edges: list[tuple[str, str]]) -> list[str]:
    """Kahn's BFS Topological Sort for executing an AI workflow DAG in O(V + E)."""
    graph: dict[str, list[str]] = defaultdict(list)
    indegree: dict[str, int] = {n: 0 for n in nodes}
    for src, dst in edges:
        graph[src].append(dst)
        indegree[dst] += 1

    queue = deque([n for n in nodes if indegree[n] == 0])
    order: list[str] = []
    while queue:
        curr = queue.popleft()
        order.append(curr)
        for nxt in graph[curr]:
            indegree[nxt] -= 1
            if indegree[nxt] == 0:
                queue.append(nxt)

    if len(order) != len(nodes):
        raise ValueError("Cycle detected in workflow DAG!")
    return order


if __name__ == "__main__":
    docs = [(0.72, "d1"), (0.95, "d2"), (0.61, "d3"), (0.88, "d4"), (0.91, "d5")]
    print("Top-3:", top_k_documents(docs, k=3))

    trie = TokenTrie()
    for tid, tok in enumerate(["trans", "transform", "transformer", "token"]):
        trie.insert(tok, tid)
    print("Longest match:", trie.longest_prefix_match("transformers_lib"))

    dag_order = topological_sort_dag(
        ["embed", "retrieve", "rerank", "generate"],
        [("embed", "retrieve"), ("retrieve", "rerank"), ("rerank", "generate")],
    )
    print("Execution order:", dag_order)
\`\`\``,
      keyConcepts: [
        'Finding top-k elements from n items using a size-k min-heap runs in O(n log k) time and O(k) space.',
        'Python’s heapq is a min-heap; simulate a max-heap by negating numeric priorities or wrapping objects.',
        'Tries match prefixes in O(L) time independent of vocabulary size, powering tokenizers and RadixAttention KV-caches.',
        'BFS finds shortest paths in unweighted graphs (using a deque); DFS explores deep paths and detects cycles.',
        'Kahn’s Topological Sort orders a DAG in O(V + E) and detects cycles if output length < |V|.',
        'Union-Find with path compression + union by rank handles dynamic connectivity in near-O(1) time.',
      ],
      quickRevision: [
        'Use `heapq.heapify(arr)` to build a heap in O(n) time (faster than n pushes which is O(n log n)).',
        'In a BST, inorder traversal (`Left -> Root -> Right`) yields elements in sorted ascending order.',
        'Always track a `visited` set in graph BFS/DFS—mark nodes visited when *enqueuing* in BFS to avoid duplicate queue entries.',
        'If a graph has weighted non-negative edges, use Dijkstra’s algorithm (Min-Heap) instead of BFS.',
        'Watch out for Python’s default recursion limit (1000) in deep DFS — convert to an explicit stack when graph depth is large.',
      ],
      commonMistakes: [
        'Marking nodes as visited on `popleft()` instead of on `append()` in BFS, causing exponential duplicate enqueues on dense graphs.',
        'Pushing `(score, obj)` into `heapq` when `obj` is not comparable — if two scores tie, Python compares `obj` and raises `TypeError` (fix: push `(score, tie_breaker_idx, obj)`).',
        'Sorting all 1,000,000 scores in O(n log n) just to get top-5 instead of using a size-5 heap in O(n log k).',
        'Forgetting cycle detection in agent/pipeline DAGs, leading to infinite execution loops.',
      ],
      realWorldApplications: [
        'HNSW (Hierarchical Navigable Small World) vector indexes perform greedy graph traversal with priority queues.',
        'SGLang RadixAttention stores shared prompt KV-cache blocks in a Radix Tree (compressed Trie) for massive prefix-cache reuse.',
        'LangGraph, Airflow, and PyTorch Autograd rely on DAG topological sorting and cycle detection.',
        'Deduplicating and clustering entity mentions in Knowledge Graphs (GraphRAG) using Union-Find.',
      ],
      interviewQuestions: [
        {
          id: 'm02-c02-iq1',
          level: 'Beginner',
          question: 'When should you use BFS vs DFS on a graph or tree?',
          directAnswer:
            'Use BFS (queue) to find the shortest path in an unweighted graph or process nodes level-by-level; use DFS (recursion/stack) for path existence, cycle detection, topological sorting, or exhaustive backtracking.',
          explanation:
            'BFS explores all nodes at distance `d` before distance `d + 1`, guaranteeing the shortest hop count in unweighted graphs, at the cost of O(width) memory. DFS uses O(depth) memory and naturally fits recursive tree/graph decompositions.',
          realWorldContext:
            'In Knowledge Graph RAG (GraphRAG), 2-hop neighborhood retrieval around an entity uses bounded BFS (`depth <= 2`) so the LLM only receives the closest relevant facts.',
          followUps: [
            'Why does BFS fail to find the shortest path in a graph with varying edge weights?',
          ],
          commonMistakes: [
            'Using DFS to find the shortest path in an unweighted graph without exploring all paths.',
          ],
        },
        {
          id: 'm02-c02-iq2',
          level: 'Intermediate',
          question: 'Why does `heapq.heappush(h, (score, doc_dict))` occasionally crash with `TypeError: "<" not supported between instances of "dict" and "dict"`?',
          directAnswer:
            'When two items have the exact same `score`, Python breaks tuple ties by comparing the second element (`doc_dict`). Because dicts do not implement `<`, Python raises `TypeError`.',
          explanation:
            'Always insert a unique monotonic tie-breaker (e.g., `(score, idx, doc_dict)`) or a `@dataclass(order=True)` with `field(compare=False)` on the payload so the heap never compares unorderable payloads.',
          codeExample: `import heapq
from dataclasses import dataclass, field

@dataclass(order=True)
class RankedDoc:
    score: float
    payload: dict = field(compare=False)

h = []
heapq.heappush(h, RankedDoc(0.9, {"id": "a"}))
heapq.heappush(h, RankedDoc(0.9, {"id": "b"}))  # Safe!`,
          codeLanguage: 'python',
          realWorldContext:
            'In RAG re-ranking or hybrid search (BM25 + dense), identical rounded scores happen constantly and crash naive `heapq` pipelines in production.',
          followUps: [
            'Why is `heapq.heapify(list)` O(n) instead of O(n log n)?',
          ],
          commonMistakes: [
            'Testing `heapq` only with distinct float scores and missing the tie-breaker crash until production.',
          ],
        },
        {
          id: 'm02-c02-iq3',
          level: 'Advanced',
          question: 'How does a Radix Tree (compressed Trie) improve upon a standard Trie, and why do LLM serving engines like SGLang use it for KV-cache management?',
          directAnswer:
            'A Radix Tree compresses single-child chains of nodes into a single edge storing a sequence of tokens/characters, reducing memory overhead and pointer chasing while still supporting O(L) prefix matching.',
          explanation:
            'When multiple LLM requests share a long system prompt or multi-turn conversation history, storing KV-cache page pointers in a Radix Tree lets the inference engine instantly match the longest cached token prefix in O(prompt_len) and reuse those GPU KV blocks without recomputing prefill.',
          realWorldContext:
            'Prefix caching via RadixAttention can cut Time-To-First-Token (TTFT) by 5–10x in agentic workflows that repeatedly send the same 10k-token system prompt + tool definitions.',
          followUps: [
            'How do you combine a Radix Tree with LRU eviction when GPU VRAM fills up?',
          ],
          commonMistakes: [
            'Confusing a Trie (prefix lookup) with a HashMap (exact full-key lookup only — cannot find longest shared prefix in O(L)).',
          ],
        },
        {
          id: 'm02-c02-iq4',
          level: 'Senior',
          question: 'How would you merge `k` sorted streams of retrieval results (e.g., from `k` sharded vector database partitions) into a single global top-`N` ranked list efficiently?',
          directAnswer:
            'Use a k-way merge with a size-`k` max-heap (negated scores in Python `heapq`) initialized with the head element of each shard. Pop the top element `N` times and push the next element from that same shard: O((k + N) log k) time and O(k) memory.',
          explanation:
            'Concatenating all shard results and sorting takes O(M log M) where M is total candidates across all shards. A k-way heap merge only touches `k + N` items total—critical when fanning out queries across 32 vector shards to return only the global top 20 chunks.',
          codeExample: `import heapq

def merge_top_n(shards: list[list[tuple[float, str]]], n: int) -> list[tuple[float, str]]:
    # Each shard is pre-sorted descending by score
    heap: list[tuple[float, int, int, str]] = []
    for shard_idx, shard in enumerate(shards):
        if shard:
            score, doc_id = shard[0]
            heapq.heappush(heap, (-score, shard_idx, 0, doc_id))

    result: list[tuple[float, str]] = []
    while heap and len(result) < n:
        neg_score, shard_idx, elem_idx, doc_id = heapq.heappop(heap)
        result.append((-neg_score, doc_id))
        nxt = elem_idx + 1
        if nxt < len(shards[shard_idx]):
            s2, d2 = shards[shard_idx][nxt]
            heapq.heappush(heap, (-s2, shard_idx, nxt, d2))
    return result`,
          codeLanguage: 'python',
          realWorldContext:
            'Distributed vector databases (Milvus, Qdrant, Elasticsearch, Vespa) execute this exact k-way heap merge at the coordinator node during scatter-gather queries.',
          followUps: [
            'How does Reciprocal Rank Fusion (RRF) change the merge when shard scores are on incompatible scales (e.g., BM25 vs Cosine)?',
          ],
          commonMistakes: [
            'Pulling all results from all shards into memory and calling `sorted()` instead of streaming via a k-way heap.',
          ],
        },
      ],
      quiz: [
        {
          id: 'm02-c02-q1',
          question: 'What is the time complexity of finding the top `k` largest elements from an unsorted stream of `n` elements using a min-heap of size `k`?',
          options: ['O(n log n)', 'O(n log k)', 'O(k log n)', 'O(n * k)'],
          correctIndex: 1,
          explanation:
            'Each of the `n` elements performs at most one O(log k) heap replacement on a heap of size `k`, yielding O(n log k).',
        },
        {
          id: 'm02-c02-q2',
          question: 'In Kahn’s Topological Sort algorithm, how do you detect that the directed graph contains a cycle?',
          options: [
            'The queue starts with more than one node',
            'A node has out-degree 0',
            'The number of sorted output nodes is strictly less than the total number of nodes',
            'The graph has more edges than vertices',
          ],
          correctIndex: 2,
          explanation:
            'Nodes inside a cycle never reach in-degree 0, so they are never enqueued and the sorted output has fewer than |V| nodes.',
        },
        {
          id: 'm02-c02-q3',
          question: 'What is the lookup time complexity of searching for a string of length `L` in a Trie containing `N` words?',
          options: ['O(N)', 'O(log N)', 'O(L)', 'O(N * L)'],
          correctIndex: 2,
          explanation:
            'Trie lookup traverses one edge per character in the query string, taking O(L) time independent of total vocabulary size N.',
        },
      ],
      flashcards: [
        {
          id: 'm02-c02-fc1',
          front: 'What is the time complexity of `heapq.heapify(arr)`?',
          back: 'O(n) via bottom-up sift-down (Floyd’s algorithm), faster than n individual pushes which take O(n log n).',
          tag: 'Heaps',
        },
        {
          id: 'm02-c02-fc2',
          front: 'What two optimizations make Union-Find (Disjoint Set Union) run in nearly O(1) amortized time?',
          back: 'Path Compression (flattening parent pointers during `find`) and Union by Rank/Size (attaching the shorter tree under the taller tree).',
          tag: 'Graphs',
        },
        {
          id: 'm02-c02-fc3',
          front: 'Why is a Trie preferred over a HashMap for tokenizer longest-prefix matching?',
          back: 'A Trie shares common prefixes and checks every prefix incrementally in a single O(L) pass without slicing and hashing O(L^2) substrings.',
          tag: 'Tries',
        },
      ],
    },
    {
      id: 'm02-c03',
      moduleId: 'm02-dsa',
      number: '2.3',
      title: 'Sorting, Searching, Recursion, Greedy & Dynamic Programming',
      subtitle: 'Binary search, Timsort, backtracking, greedy decoding, beam search, and DP memoization/tabulation',
      difficulty: 'Advanced',
      estimatedMinutes: 65,
      prerequisites: ['2.2 Trees, Heaps, Tries & Graphs'],
      topicsCovered: [
        'Binary Search (Exact, Lower/Upper Bound, Search on Answer Space)',
        'Sorting Internals: Merge Sort, Quick Sort & Python Timsort',
        'Recursion, Backtracking & State-Space Pruning',
        'Greedy Algorithms & Greedy vs Beam Search Decoding in LLMs',
        'Dynamic Programming: Memoization (Top-Down) vs Tabulation (Bottom-Up)',
        'Edit Distance (Levenshtein) & Sequence Alignment',
      ],
      content: `## Algorithmic Paradigms Behind Decoding, Evaluation & Optimization

Sorting, searching, greedy heuristics, and dynamic programming are not just interview staples—they appear directly inside LLM decoding algorithms, token alignment, and evaluation metrics:
- **Greedy Decoding** picks the highest-probability token at each step (\`O(T * V)\`), while **Beam Search** keeps the top-\`B\` partial sequences (a pruned breadth-first search with a heap).
- **Edit Distance (Levenshtein DP)** measures OCR/ASR errors (Word Error Rate / Character Error Rate) and fuzzy prompt/entity matching.
- **Binary Search on Answer Space** finds optimal batch sizes, quantization thresholds, or minimum chunk counts in \`O(log R)\` evaluations.

### Sorting Algorithms Comparison

| Algorithm | Best | Average | Worst | Space | Stable? | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| **Timsort (Python \`sort()\`)** | \`O(n)\` | \`O(n log n)\` | \`O(n log n)\` | \`O(n)\` | Yes | Hybrid Merge + Insertion Sort; exploits real-world presorted runs |
| **Merge Sort** | \`O(n log n)\` | \`O(n log n)\` | \`O(n log n)\` | \`O(n)\` | Yes | Guaranteed worst-case; ideal for external disk sorting |
| **Quick Sort** | \`O(n log n)\` | \`O(n log n)\` | \`O(n^2)\` | \`O(log n)\` | No | Cache-friendly in-place; randomized pivot avoids worst case |

### Dynamic Programming: Two Equivalent Views

DP applies when a problem exhibits **Optimal Substructure** (optimal solution combines optimal subproblem solutions) and **Overlapping Subproblems** (the same states are recomputed repeatedly).

\`\`\`mermaid
flowchart LR
    P["DP Problem"] --> TD["Top-Down (Memoization)"]
    P --> BU["Bottom-Up (Tabulation)"]
    TD --> TD1["Recursion + @lru_cache"]
    TD --> TD2["Computes only reachable states"]
    BU --> BU1["Iterative loops filling DP table"]
    BU --> BU2["Zero recursion overhead + easy O(n) space compression"]
\`\`\`

### Runnable Example: Binary Search on Answer, Beam Search Decoding & Levenshtein Edit Distance DP

\`\`\`python
from bisect import bisect_left
import heapq
import math


def min_chunks_binary_search(word_counts: list[int], max_chunks: int) -> int:
    """
    Binary Search on Answer Space: find the minimum max-tokens-per-chunk
    such that sentences can be partitioned into <= max_chunks contiguous chunks.
    Time: O(n log(sum(word_counts))).
    """
    lo, hi = max(word_counts), sum(word_counts)

    def can_pack(limit: int) -> bool:
        chunks, curr = 1, 0
        for w in word_counts:
            if curr + w > limit:
                chunks += 1
                curr = w
            else:
                curr += w
        return chunks <= max_chunks

    while lo < hi:
        mid = lo + (hi - lo) // 2
        if can_pack(mid):
            hi = mid
        else:
            lo = mid + 1
    return lo


def edit_distance(a: str, b: str) -> int:
    """
    Space-optimized Bottom-Up DP for Levenshtein Edit Distance.
    Time: O(len(a) * len(b)), Space: O(min(len(a), len(b))).
    """
    if len(a) < len(b):
        a, b = b, a
    prev = list(range(len(b) + 1))
    for i, ch_a in enumerate(a, start=1):
        curr = [i] + [0] * len(b)
        for j, ch_b in enumerate(b, start=1):
            cost = 0 if ch_a == ch_b else 1
            curr[j] = min(
                prev[j] + 1,      # delete
                curr[j - 1] + 1,  # insert
                prev[j - 1] + cost,  # substitute
            )
        prev = curr
    return prev[-1]


def beam_search_demo(step_probs: list[dict[str, float]], beam_width: int = 2) -> list[tuple[float, list[str]]]:
    """Toy Beam Search over log-probabilities showing pruned search with heapq."""
    beams: list[tuple[float, list[str]]] = [(0.0, [])]  # (log_prob, tokens)
    for token_dist in step_probs:
        candidates: list[tuple[float, list[str]]] = []
        for log_p, seq in beams:
            for tok, prob in token_dist.items():
                candidates.append((log_p + math.log(prob), seq + [tok]))
        beams = heapq.nlargest(beam_width, candidates, key=lambda x: x[0])
    return beams


if __name__ == "__main__":
    print("Min chunk capacity:", min_chunks_binary_search([100, 200, 150, 300, 120], max_chunks=3))
    print("Edit distance ('kitten' -> 'sitting'):", edit_distance("kitten", "sitting"))

    # Binary search using stdlib bisect on sorted cumulative probabilities (nucleus/top-p sampling!)
    cdf = [0.25, 0.55, 0.80, 0.95, 1.00]
    print("Sampled token index for u=0.62:", bisect_left(cdf, 0.62))

    steps = [{"The": 0.6, "A": 0.4}, {"cat": 0.7, "dog": 0.3}, {"sat": 0.8, "ran": 0.2}]
    print("Top beams:", [(round(lp, 3), seq) for lp, seq in beam_search_demo(steps, beam_width=2)])
\`\`\``,
      keyConcepts: [
        'Binary search applies to ANY monotonic predicate f(x) -> bool, not just sorted arrays ("Binary Search on Answer").',
        'Python’s built-in sort() uses Timsort: O(n log n) worst-case, O(n) on nearly-sorted data, and guaranteed stable.',
        'Greedy algorithms make locally optimal choices; they are optimal only when the greedy-choice property holds.',
        'Dynamic Programming trades memory for time on problems with optimal substructure and overlapping subproblems.',
        'Bottom-up DP often allows rolling-array space optimization (e.g., O(m*n) -> O(min(m, n)) in Edit Distance).',
      ],
      quickRevision: [
        'Use `bisect.bisect_left` / `bisect_right` in Python for bug-free binary search on sorted lists.',
        'Because Timsort is stable, sorting by secondary key first and primary key second preserves tie-break order.',
        'In Beam Search, sum log-probabilities (`math.log(p)`) instead of multiplying raw probabilities to avoid floating-point underflow!',
        'Always define: (1) DP state, (2) recurrence transition, (3) base cases, and (4) evaluation order.',
        'Use `lo + (hi - lo) // 2` and verify loop termination (`lo < hi` with `hi = mid` vs `lo = mid + 1`) to avoid infinite loops.',
      ],
      commonMistakes: [
        'Multiplying token probabilities across a 100-token sequence in Beam Search, causing floating-point underflow to `0.0`.',
        'Infinite loops in binary search caused by setting `lo = mid` instead of `lo = mid + 1` when `mid` rounds down.',
        'Using top-down `@lru_cache` recursion on inputs of size 10,000 and hitting `RecursionError` instead of using bottom-up tabulation.',
        'Assuming a greedy choice is globally optimal without verifying the greedy-choice property (e.g., greedy token decoding can miss a higher-probability full sentence).',
      ],
      realWorldApplications: [
        'Beam Search and Nucleus (Top-p) Sampling (`bisect_left` on CDF) in LLM text generation.',
        'Viterbi DP decoding in speech recognition (ASR) and sequence tagging (NER/CRF).',
        'Levenshtein Edit Distance for evaluating OCR/ASR accuracy (WER/CER) and fuzzy matching.',
        'Binary search on answer space for balanced document chunking and GPU batch-size auto-tuning.',
      ],
      interviewQuestions: [
        {
          id: 'm02-c03-iq1',
          level: 'Beginner',
          question: 'Why is Python’s `list.sort()` (Timsort) described as "stable", and why does stability matter?',
          directAnswer:
            'A stable sort preserves the relative order of elements that compare equal. This lets you sort by multiple criteria cleanly (e.g., preserve original document order when two chunks have identical relevance scores).',
          explanation:
            'Timsort identifies naturally occurring ascending/descending runs, sorts tiny runs with insertion sort, and merges runs using a galloping merge sort. It runs in O(n) on already-sorted data and O(n log n) worst case.',
          realWorldContext:
            'In RAG re-ranking, stability ensures deterministic tie-breaking across repeated queries so evaluation metrics do not jitter randomly.',
          followUps: [
            'What is the difference between `list.sort()` and `sorted(iterable)`?',
          ],
          commonMistakes: [
            'Thinking `list.sort()` returns the sorted list (it sorts in-place and returns `None`).',
          ],
        },
        {
          id: 'm02-c03-iq2',
          level: 'Intermediate',
          question: 'What is "Binary Search on Answer Space", and when can you apply it?',
          directAnswer:
            'Instead of searching inside an array of elements, you binary search over the numeric range of possible answers `[lo, hi]` using a monotonic feasibility predicate `can_achieve(mid) -> bool`.',
          explanation:
            'Whenever a condition transitions cleanly from `False, False, ..., True, True` (monotonicity), you can find the minimum valid threshold in `O(T * log(hi - lo))` where `T` is the cost of checking feasibility.',
          realWorldContext:
            'Finding the smallest chunk-size cap to fit a corpus into `K` prompts, or finding the maximum safe GPU batch size before OOM during inference benchmarking.',
          followUps: [
            'How do you avoid infinite loops when writing `while lo < hi:`?',
          ],
          commonMistakes: [
            'Using binary search on a non-monotonic predicate (e.g., a U-shaped loss curve).',
          ],
        },
        {
          id: 'm02-c03-iq3',
          level: 'Advanced',
          question: 'Compare Memoization (Top-Down DP) vs Tabulation (Bottom-Up DP). When do you prefer each?',
          directAnswer:
            'Memoization uses recursion + caching to compute only reachable states lazily; tabulation fills a table iteratively from base cases, avoiding recursion overhead and enabling space optimization.',
          explanation:
            'Memoization is faster to write and skips unreachable states (great for sparse state spaces like game trees). Tabulation avoids Python’s 1000-frame recursion limit, has better CPU cache locality, and lets you compress 2D `O(m*n)` tables down to `O(min(m, n))` rolling arrays.',
          realWorldContext:
            'Computing Levenshtein Edit Distance or Dynamic Time Warping over long transcripts (length > 5,000) crashes with `RecursionError` under memoization but runs effortlessly in O(n) RAM with bottom-up tabulation.',
          followUps: [
            'How do you reconstruct the actual optimal path (not just the optimal score) in DP?',
          ],
          commonMistakes: [
            'Applying space compression before verifying whether you need to reconstruct the full path via backtracking.',
          ],
        },
        {
          id: 'm02-c03-iq4',
          level: 'Senior',
          question: 'Why does Beam Search in LLMs optimize cumulative log-probabilities with length normalization rather than greedy decoding or raw probability products?',
          directAnswer:
            'Greedy decoding commits irreversibly to locally high-probability tokens and can miss globally superior sequences; raw probability products underflow to 0.0; and unnormalized log-probabilities bias heavily toward shorter sequences because every additional token adds a negative log-prob.',
          explanation:
            'Summing `log P(y_t | y_<t)` turns multiplication into numerically stable addition. Dividing by `length^alpha` (typically `alpha` in `[0.6, 1.0]`) prevents the beam from prematurely favoring EOS tokens. Beam search trades `B`-times more KV-cache memory and compute for higher sequence-level likelihood.',
          realWorldContext:
            'Critical in machine translation, code generation, and constrained structured decoding where a slightly less likely opening token unlocks a much cleaner complete output.',
          followUps: [
            'Why is sampling (temperature + top-p) usually preferred over Beam Search for open-ended creative chat?',
          ],
          commonMistakes: [
            'Forgetting that Beam Search tends to produce repetitive, generic text in open-ended dialogue compared to nucleus (top-p) sampling.',
          ],
        },
      ],
      quiz: [
        {
          id: 'm02-c03-q1',
          question: 'What is the worst-case time complexity of Python’s built-in Timsort?',
          options: ['O(n)', 'O(n log n)', 'O(n^2)', 'O(log n)'],
          correctIndex: 1,
          explanation: 'Timsort guarantees O(n log n) worst-case time complexity while achieving O(n) on already-sorted data.',
        },
        {
          id: 'm02-c03-q2',
          question: 'What are the two defining properties of a problem solvable by Dynamic Programming?',
          options: [
            'Sorted input and O(1) lookup',
            'Optimal substructure and overlapping subproblems',
            'Acyclic graph and negative edge weights',
            'Monotonic predicate and greedy choice',
          ],
          correctIndex: 1,
          explanation:
            'DP works when optimal solutions compose from optimal subproblems AND subproblems repeat so caching saves exponential recomputation.',
        },
        {
          id: 'm02-c03-q3',
          question: 'Why do LLM beam search implementations sum `log(p)` instead of multiplying `p`?',
          options: [
            'Logarithms make probabilities positive',
            'To prevent floating-point underflow when multiplying many small probabilities',
            'Because `math.log` is faster than multiplication on CPUs',
            'To force greedy decoding',
          ],
          correctIndex: 1,
          explanation:
            'Multiplying hundreds of probabilities `< 1.0` rapidly underflows IEEE-754 floats to `0.0`; summing log-probabilities stays numerically stable.',
        },
      ],
      flashcards: [
        {
          id: 'm02-c03-fc1',
          front: 'What is the space-optimized complexity of Levenshtein Edit Distance between strings of lengths m and n?',
          back: 'Time: O(m * n), Space: O(min(m, n)) using two rolling rows.',
          tag: 'Dynamic Programming',
        },
        {
          id: 'm02-c03-fc2',
          front: 'Which Python standard library module provides O(log n) binary search?',
          back: '`bisect` (`bisect_left` and `bisect_right`).',
          tag: 'Searching',
        },
        {
          id: 'm02-c03-fc3',
          front: 'Why does unnormalized Beam Search favor shorter sequences?',
          back: 'Every token probability is in (0, 1], so its log-probability is <= 0; longer sequences accumulate more negative terms unless length-normalized.',
          tag: 'LLM Decoding',
        },
      ],
    },
  ],
};
