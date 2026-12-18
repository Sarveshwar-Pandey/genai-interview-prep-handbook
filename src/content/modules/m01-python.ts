import type { Module } from '../../types/curriculum';

export const module01Python: Module = {
  id: 'm01-python',
  number: 1,
  slug: 'python-programming',
  title: 'Python Engineering & Internals for GenAI',
  shortTitle: 'Python Engineering',
  description:
    'Master CPython internals, functional patterns, modern OOP, Pydantic v2, AsyncIO concurrency, memory management, and production patterns for high-throughput AI and LLM workloads.',
  phase: 'Foundations',
  difficulty: 'Beginner',
  estimatedHours: 14,
  prerequisites: ['Basic programming familiarity (variables, loops, functions)'],
  chapters: [
    {
      id: 'm01-c01',
      moduleId: 'm01-python',
      number: '1.1',
      title: 'Python Fundamentals & CPython Internals',
      subtitle: 'Bytecode compilation, PVM execution, memory layout, mutability, and core data structures',
      difficulty: 'Beginner',
      estimatedMinutes: 55,
      prerequisites: ['None'],
      topicsCovered: [
        'CPython Compilation Pipeline & Bytecode',
        'Python Virtual Machine (PVM) Stack Execution',
        'Object Header, Reference Counting & PyObject',
        'Dynamic vs Strong Typing',
        'Mutable vs Immutable Objects & Interning',
        'Core Data Structures (list, tuple, dict, set)',
        'Comprehensions, Slicing & Memory Complexity',
      ],
      content: `## How CPython Actually Executes Your Code

Python is frequently mischaracterized as a purely interpreted language. In reality, **CPython** (the reference implementation) first compiles source code (\`.py\`) into platform-independent **bytecode** (\`.pyc\` cached in \`__pycache__\`), and then executes that bytecode inside a stack-based **Python Virtual Machine (PVM)**.

\`\`\`mermaid
flowchart LR
    A["Source Code (.py)"] --> B["Lexer / Tokenizer"]
    B --> C["PEG Parser -> AST"]
    C --> D["Bytecode Compiler (.pyc)"]
    D --> E["PVM Evaluation Loop (_PyEval_EvalFrameDefault)"]
    E --> F["C Runtime & Heap Objects (PyObject)"]
\`\`\`

You can inspect the exact bytecode generated for any function using the standard library \`dis\` module. Understanding bytecode explains why local variable lookups (\`LOAD_FAST\`) are significantly faster than global lookups (\`LOAD_GLOBAL\`), and why list comprehensions outperform manual \`.append()\` loops.

### Everything Is a Heap-Allocated \`PyObject\`

In CPython, even an integer like \`42\` is a full C struct on the heap containing at minimum:
- \`ob_refcnt\`: 64-bit reference count (tracking how many references point to this object)
- \`ob_type\`: pointer to its type object (\`PyTypeObject\`, e.g., \`int\`, \`str\`, \`list\`)
- Payload data (arbitrary-precision digits for \`int\`, compact UTF-8/UCS buffer for \`str\`, etc.)

Because every value carries its own type pointer, Python is **dynamically typed** (types are bound to objects at runtime, not variable names) and **strongly typed** (implicit unsafe coercions like \`"5" + 3\` raise \`TypeError\` instead of silently concatenating or adding).

### Mutable vs Immutable & CPython Optimizations

| Property | Immutable (\`int\`, \`float\`, \`str\`, \`tuple\`, \`frozenset\`, \`bytes\`) | Mutable (\`list\`, \`dict\`, \`set\`, \`bytearray\`) |
| --- | --- | --- |
| In-place modification | Not allowed; operations create new objects | Allowed; \`id(obj)\` remains identical |
| Hashable (usable as \`dict\` key / \`set\` item) | Yes (for \`tuple\`, only if all elements are hashable) | No (\`__hash__ = None\`) |
| Safe to share across references | Yes — no aliasing side effects | Risky — mutations affect all aliases |
| CPython Interning / Caching | Small ints \`[-5, 256]\` and identifier strings cached | Fresh allocation (with free-list recycling for lists/dicts) |

> **Pitfall:** \`is\` compares object identity (\`id(a) == id(b)\`), while \`==\` compares value equality (\`a.__eq__(b)\`). Relying on \`a is b\` for integers or strings breaks outside interned ranges (e.g., \`257 is 257\` can be \`False\` across separate compilation units).

### Core Data Structures Under the Hood

| Structure | Internal Implementation | Lookup | Append / Insert | Typical GenAI Use Case |
| --- | --- | --- | --- | --- |
| \`list\` | Dynamic array of \`PyObject*\` pointers (over-allocates ~12.5%) | \`O(1)\` by index, \`O(n)\` membership | \`O(1)\` amortized append, \`O(n)\` insert(0) | Token ID sequences, message history |
| \`tuple\` | Fixed-size contiguous array of \`PyObject*\` pointers | \`O(1)\` by index | Immutable | Cache keys, tensor shapes, coordinates |
| \`dict\` | Compact open-addressing hash table (insertion-ordered since 3.7) | \`O(1)\` average | \`O(1)\` average | JSON payloads, vocab-to-ID maps, prompt templates |
| \`set\` | Open-addressing hash table storing keys only | \`O(1)\` average | \`O(1)\` average | Deduplicating document IDs, stopword filtering |

### Runnable Example: Inspecting Bytecode, Memory, Slicing & Comprehensions

\`\`\`python
import dis
import sys
from typing import Any


def build_squares_loop(n: int) -> list[int]:
    result: list[int] = []
    for i in range(n):
        result.append(i * i)
    return result


def build_squares_comp(n: int) -> list[int]:
    return [i * i for i in range(n)]


def inspect_internals() -> None:
    # 1. Compare memory footprint of tuple vs list
    sample_list = [1, 2, 3, 4, 5]
    sample_tuple = (1, 2, 3, 4, 5)
    print(f"list bytes: {sys.getsizeof(sample_list)}, tuple bytes: {sys.getsizeof(sample_tuple)}")

    # 2. Mutability & aliasing demonstration
    a = [10, 20, 30]
    b = a            # Alias, NOT a copy
    c = a[:]         # Shallow copy via slicing
    b.append(40)
    print(f"a={a}, b={b}, c={c}, a is b={a is b}, a is c={a is c}")

    # 3. Strided slicing (creates a new list; O(k) where k is slice length)
    tokens = ["<s>", "What", "is", "RAG", "?", "</s>"]
    reversed_tokens = tokens[::-1]
    body_tokens = tokens[1:-1]
    print(f"body={body_tokens}, reversed={reversed_tokens}")

    # 4. Dict & Set comprehensions for vocabulary mapping
    vocab = ["<pad>", "<unk>", "agent", "vector", "agent"]
    token_to_id: dict[str, int] = {tok: idx for idx, tok in enumerate(dict.fromkeys(vocab))}
    unique_lengths: set[int] = {len(tok) for tok in token_to_id}
    print(f"token_to_id={token_to_id}, unique_lengths={unique_lengths}")

    # 5. Inspect bytecode difference
    print("\\n--- Comprehension Bytecode ---")
    dis.dis(build_squares_comp)


if __name__ == "__main__":
    inspect_internals()
\`\`\`

Notice how \`dict.fromkeys(vocab)\` deduplicates while preserving insertion order in \`O(n)\` time—a staple idiom when deduplicating retrieved RAG chunks before assembling a prompt.`,
      keyConcepts: [
        'CPython compiles .py source to AST and then to bytecode (.pyc) executed by the stack-based PVM.',
        'Every Python value is a heap-allocated PyObject with ob_refcnt and ob_type headers.',
        'Python is dynamically typed (runtime type binding) and strongly typed (no unsafe implicit coercions).',
        'dict uses a compact open-addressing hash table preserving insertion order with O(1) average lookup.',
        'List comprehensions avoid repeated LOAD_METHOD / CALL overhead of list.append() inside loops.',
        'Slicing a list creates a shallow copy in O(k) time and O(k) memory for slice length k.',
      ],
      quickRevision: [
        'Use == for value equality, is only for singletons like None, True, False.',
        'Tuples consume less memory than lists because lists over-allocate pointer arrays for amortized O(1) append.',
        'Never use a mutable object (list, dict, set) as a dict key or default function argument.',
        'dict.fromkeys(iterable) deduplicates items in O(n) while preserving order.',
        'LOAD_FAST (local scope) is faster than LOAD_GLOBAL (module scope) in CPython bytecode.',
      ],
      commonMistakes: [
        'Using `is` instead of `==` to compare strings or integers, causing subtle bugs outside CPython interned caches.',
        'Assuming `b = a` copies a list or dict when it only binds a new name to the same object reference.',
        'Using `x in my_list` inside a loop (O(n*m)) instead of converting `my_list` to a `set` first (O(n + m)).',
        'Mutating a list while iterating over it directly, leading to skipped elements.',
      ],
      realWorldApplications: [
        'Building token-to-ID and ID-to-token vocabulary dictionaries for BPE tokenizers.',
        'Deduplicating retrieved vector-search chunks while preserving rank order using `dict.fromkeys`.',
        'Optimizing hot preprocessing loops in data pipelines by binding globals to locals and using comprehensions.',
        'Understanding memory overhead of Python lists of floats vs contiguous NumPy/PyTorch tensors.',
      ],
      interviewQuestions: [
        {
          id: 'm01-c01-iq1',
          level: 'Beginner',
          question: 'What is the difference between `is` and `==` in Python, and why does `a = 256; b = 256; a is b` return True while `257` might return False?',
          directAnswer:
            '`==` checks value equality by invoking `__eq__`, whereas `is` checks object identity by comparing memory addresses (`id(a) == id(b)`). Small integers from -5 to 256 are pre-allocated singletons in CPython.',
          explanation:
            'CPython pre-allocates an array of small integer objects in the range [-5, 256] at interpreter startup to save memory and allocation time. Any expression evaluating to an integer in that range returns a pointer to the same `PyLongObject`. Outside that range, new objects are allocated dynamically (though the compiler may fold constants within the same code block).',
          codeExample: `a = 256
b = int("256")
print(a == b, a is b)  # True True

x = 257
y = int("257")
print(x == y, x is y)  # True False`,
          codeLanguage: 'python',
          realWorldContext:
            'Using `is` for string or numeric comparisons in API response handlers causes intermittent production bugs that pass unit tests when constants are interned in the same module.',
          followUps: [
            'When should you intentionally use `is`?',
            'How does `sys.intern()` work for strings?',
          ],
          commonMistakes: [
            'Claiming `is` is a faster version of `==`.',
            'Forgetting that constant folding inside a single function can make `257 is 257` evaluate to True in interactive tests.',
          ],
        },
        {
          id: 'm01-c01-iq2',
          level: 'Intermediate',
          question: 'How does Python `dict` maintain O(1) lookup AND preserve insertion order since Python 3.7?',
          directAnswer:
            'CPython uses a compact two-array hash table: a sparse `indices` array mapping hash slots to row indices, and a dense `entries` array storing `(hash, key, value)` tuples in exact insertion order.',
          explanation:
            'Before Python 3.6, dicts stored a single sparse table of 24-byte entries, wasting ~33% memory and scrambling order. The compact dict design (PEP 468 / Raymond Hettinger) separates the sparse hash index table (using 1, 2, 4, or 8 bytes per index depending on size) from the dense entries array. Appending new keys simply appends to `entries`, preserving insertion order while cutting memory usage by 20-25%.',
          codeExample: `d = {"model": "gpt-4o", "temp": 0.2, "max_tokens": 512}
# Iteration walks the dense entries array directly in insertion order
print(list(d.keys()))  # ['model', 'temp', 'max_tokens']`,
          codeLanguage: 'python',
          realWorldContext:
            'Deterministic JSON serialization for LLM tool-call schemas and prompt-caching prefix stability relies directly on deterministic dictionary key ordering.',
          followUps: [
            'How does CPython handle hash collisions in dicts?',
            'What happens to the dense array when a key is deleted?',
          ],
          commonMistakes: [
            'Saying Python dicts use separate chaining (linked lists) — CPython uses open addressing with pseudo-random probing.',
            'Thinking `OrderedDict` is still required just to preserve insertion order.',
          ],
        },
        {
          id: 'm01-c01-iq3',
          level: 'Advanced',
          question: 'Why is a Python list of 1 million floats drastically larger in memory than a NumPy `float64` array of 1 million floats?',
          directAnswer:
            'A NumPy `float64` array stores 8 bytes per element contiguously (~8 MB), whereas a Python `list` stores an array of 8-byte pointers (~8 MB) PLUS 1 million separate heap-allocated `PyFloatObject` structs (24 bytes each, ~24 MB), totaling ~32+ MB with poor CPU cache locality.',
          explanation:
            'Every element in a Python list is a generic `PyObject*` pointer. Accessing `lst[i]` requires pointer chasing to scattered heap addresses, causing L1/L2 CPU cache misses and preventing SIMD vectorization. NumPy arrays store raw unboxed C doubles in contiguous memory, enabling AVX/SIMD instructions and BLAS acceleration.',
          codeExample: `import sys
py_list = [float(i) for i in range(100_000)]
approx_bytes = sys.getsizeof(py_list) + sum(sys.getsizeof(x) for x in py_list)
print(f"Python list total: {approx_bytes / 1e6:.2f} MB")  # ~3.2 MB vs 0.8 MB in NumPy`,
          codeLanguage: 'python',
          realWorldContext:
            'Storing 1536-dimensional embeddings as Python lists of floats instead of NumPy/Arrow/binary buffers quadruples RAM usage in vector ingestion pipelines and kills cosine-similarity throughput.',
          followUps: [
            'How does `sys.getsizeof()` mislead developers when measuring container memory?',
            'What is the memory overhead of `array.array("d")` vs NumPy?',
          ],
          commonMistakes: [
            'Calling `sys.getsizeof(my_list)` and thinking it includes the size of the referenced elements (it only measures the pointer array header).',
          ],
        },
        {
          id: 'm01-c01-iq4',
          level: 'Senior',
          question: 'Explain what happens when you mutate a list inside a tuple: `t = ([1, 2], "a"); t[0] += [3]`. Why does it raise a TypeError YET still mutate the list?',
          directAnswer:
            '`+=` invokes `list.__iadd__`, which mutates the list in-place and returns the same list object, and THEN the bytecode executes `STORE_SUBSCR` to assign the result back into `t[0]`, which fails because tuples do not support item assignment.',
          explanation:
            'Augmented assignment `t[0] += [3]` compiles to three steps: (1) load `t[0]`, (2) execute `BINARY_OP +=` (calling `__iadd__`, mutating `[1, 2]` to `[1, 2, 3]` in-place), and (3) store the returned reference back into `t[0]`. Step 2 succeeds before Step 3 raises `TypeError: tuple object does not support item assignment`.',
          codeExample: `t = ([1, 2], "a")
try:
    t[0] += [3]
except TypeError as e:
    print(f"Caught: {e}")
print(t)  # ([1, 2, 3], 'a') — mutated despite exception!`,
          codeLanguage: 'python',
          realWorldContext:
            'Demonstrates why shallow immutability (tuples containing mutable lists/dicts) is unsafe for caching keys, concurrent shared state, or retryable workflow checkpoints.',
          followUps: [
            'How do you make a deeply immutable configuration structure in Python?',
            'Why does `t[0].extend([3])` not raise an exception?',
          ],
          commonMistakes: [
            'Assuming that because an exception was raised, the operation was atomic and rolled back.',
          ],
        },
      ],
      quiz: [
        {
          id: 'm01-c01-q1',
          question: 'Which statement accurately describes Python’s type system?',
          options: [
            'Statically typed and weakly typed',
            'Dynamically typed and strongly typed',
            'Dynamically typed and weakly typed',
            'Statically typed and strongly typed',
          ],
          correctIndex: 1,
          explanation:
            'Types are checked at runtime on objects (dynamic), and Python refuses implicit unsafe coercions like `"3" + 4` (strong).',
        },
        {
          id: 'm01-c01-q2',
          question: 'What is the time complexity of checking `token in container` when `container` is a `list` vs a `set` of size n?',
          options: [
            'O(1) for list, O(n) for set',
            'O(log n) for list, O(1) for set',
            'O(n) for list, O(1) average for set',
            'O(n) for both',
          ],
          correctIndex: 2,
          explanation:
            'Lists require linear scan O(n), while sets use open-addressing hash tables for O(1) average-case membership testing.',
        },
        {
          id: 'm01-c01-q3',
          question: 'What does `sys.getsizeof([1, 2, 3])` return?',
          options: [
            'Total deep memory including all integer objects',
            'Only the size of the list object header and its internal pointer array',
            'The number of elements multiplied by 8 bytes',
            'The size of the bytecode for creating the list',
          ],
          correctIndex: 1,
          explanation:
            '`sys.getsizeof` is shallow: for containers, it reports only the container struct and its internal pointer buffer, not the referenced objects.',
        },
      ],
      flashcards: [
        {
          id: 'm01-c01-fc1',
          front: 'What are the two mandatory header fields in every CPython PyObject?',
          back: '`ob_refcnt` (reference count for memory management) and `ob_type` (pointer to the object’s PyTypeObject).',
          tag: 'CPython Internals',
        },
        {
          id: 'm01-c01-fc2',
          front: 'Why is `dict.fromkeys(items)` preferred over `list(set(items))` for deduplication?',
          back: '`dict.fromkeys(items)` preserves original insertion order in O(n) time, whereas `set` discards order.',
          tag: 'Data Structures',
        },
        {
          id: 'm01-c01-fc3',
          front: 'What integer range does CPython pre-allocate as singletons?',
          back: 'Integers from -5 to 256 inclusive.',
          tag: 'Memory',
        },
      ],
    },
    {
      id: 'm01-c02',
      moduleId: 'm01-python',
      number: '1.2',
      title: 'Functions, Closures, Decorators & Generators',
      subtitle: 'LEGB scope, first-class functions, higher-order patterns, lazy evaluation, and iterator protocols',
      difficulty: 'Intermediate',
      estimatedMinutes: 60,
      prerequisites: ['1.1 Python Fundamentals & CPython Internals'],
      topicsCovered: [
        '*args, **kwargs & Positional/Keyword-Only Parameters',
        'LEGB Scope Resolution & nonlocal/global',
        'Closures & Late-Binding Pitfalls',
        'Decorators (Parameterized, Stacked, functools.wraps)',
        'Functional Primitives (lambda, map, filter, reduce)',
        'Iterator Protocol (__iter__, __next__) & Generators (yield)',
      ],
      content: `## Functions as First-Class Objects

In Python, functions are heap-allocated objects (\`PyFunctionObject\`). You can assign them to variables, pass them as arguments, return them from other functions, and attach attributes to them. This single design choice powers closures, decorators, callbacks, and tool registries in AI agent frameworks.

### Parameter Passing & Signature Precision

Modern Python APIs use \`/\` (positional-only) and \`*\` (keyword-only) markers to prevent brittle call sites:

\`\`\`python
def call_llm(
    prompt: str,
    /,
    *,
    model: str = "gpt-4o-mini",
    temperature: float = 0.0,
    **extra_kwargs: object,
) -> dict[str, object]:
    """prompt is positional-only; model & temperature are keyword-only."""
    return {"prompt": prompt, "model": model, "temperature": temperature, **extra_kwargs}
\`\`\`

### LEGB Scope Resolution & Closures

When CPython resolves a variable name, it searches four scopes in strict order:
1. **Local (L)**: Inside the current function.
2. **Enclosing (E)**: In any enclosing outer functions (captured in \`__closure__\` cells).
3. **Global (G)**: Module-level namespace.
4. **Built-in (B)**: Python’s \`builtins\` module (\`len\`, \`sum\`, \`Exception\`).

A **closure** occurs when a nested function captures variables from an enclosing scope and outlives the outer function’s execution. CPython stores captured variables in \`cell\` objects so they survive after the outer stack frame is destroyed.

\`\`\`mermaid
flowchart TD
    A["Name Lookup: x"] --> B{"In Local (L)?"}
    B -- Yes --> R["Return Local Value"]
    B -- No --> C{"In Enclosing (E) closure cell?"}
    C -- Yes --> R2["Return Closure Cell Value"]
    C -- No --> D{"In Global (G) module dict?"}
    D -- Yes --> R3["Return Global Value"]
    D -- No --> E{"In Builtins (B)?"}
    E -- Yes --> R4["Return Builtin"]
    E -- No --> ERR["Raise NameError"]
\`\`\`

### Decorators: Metaprogramming Without Boilerplate

A decorator is simply a callable that takes a function and returns a wrapped function. Always apply \`@functools.wraps(func)\` on the wrapper so \`__name__\`, \`__doc__\`, and type annotations are preserved (critical for LLM tool-calling frameworks like LangChain, PydanticAI, and FastAPI that inspect function signatures and docstrings!).

### Iterators vs Iterables & Generators (\`yield\`)

| Concept | Protocol | Behavior | Memory Footprint |
| --- | --- | --- | --- |
| **Iterable** | Implements \`__iter__()\` (or \`__getitem__\`) | Can produce a fresh iterator on demand (\`list\`, \`str\`, \`dict\`) | Depends on container |
| **Iterator** | Implements \`__iter__()\` AND \`__next__()\` | Stateful cursor; exhausted after one pass; raises \`StopIteration\` | \`O(1)\` state |
| **Generator** | Function containing \`yield\` | Automatically implements the iterator protocol; suspends frame state between yields | \`O(1)\` per item |

### Runnable Example: Retry Decorator, Closure & Streaming Generator

\`\`\`python
from collections.abc import Callable, Iterator
from functools import reduce, wraps
import time
from typing import ParamSpec, TypeVar

P = ParamSpec("P")
R = TypeVar("R")


def retry_with_backoff(
    max_attempts: int = 3,
    base_delay: float = 0.05,
) -> Callable[[Callable[P, R]], Callable[P, R]]:
    """Parameterized decorator preserving function metadata and type signature."""
    def decorator(func: Callable[P, R]) -> Callable[P, R]:
        @wraps(func)
        def wrapper(*args: P.args, **kwargs: P.kwargs) -> R:
            last_error: Exception | None = None
            for attempt in range(1, max_attempts + 1):
                try:
                    return func(*args, **kwargs)
                except RuntimeError as exc:
                    last_error = exc
                    if attempt == max_attempts:
                        break
                    time.sleep(base_delay * (2 ** (attempt - 1)))
            assert last_error is not None
            raise last_error
        return wrapper
    return decorator


def make_token_counter(prefix: str) -> Callable[[str], int]:
    """Closure maintaining private state via nonlocal."""
    total_tokens = 0

    def count(text: str) -> int:
        nonlocal total_tokens
        tokens = len(text.split())
        total_tokens += tokens
        print(f"[{prefix}] +{tokens} (cumulative: {total_tokens})")
        return total_tokens

    return count


def stream_chunks(lines: list[str], max_words: int) -> Iterator[str]:
    """Lazy generator yielding bounded text chunks in O(1) extra memory."""
    buffer: list[str] = []
    for line in lines:
        for word in line.split():
            buffer.append(word)
            if len(buffer) >= max_words:
                yield " ".join(buffer)
                buffer.clear()
    if buffer:
        yield " ".join(buffer)


if __name__ == "__main__":
    counter = make_token_counter("rag-ingest")
    counter("Vector databases index high dimensional embeddings")
    counter("Hybrid search combines BM25 and dense vectors")

    docs = ["Python generators suspend execution frames", "saving gigabytes during LLM pretraining"]
    chunks = list(stream_chunks(docs, max_words=4))
    print("Chunks:", chunks)

    # Functional composition example
    lengths = list(map(len, filter(lambda c: "LLM" not in c, chunks)))
    total_chars = reduce(lambda acc, x: acc + x, lengths, 0)
    print("Filtered char count:", total_chars)
\`\`\``,
      keyConcepts: [
        'LEGB (Local, Enclosing, Global, Built-in) defines Python’s exact variable name resolution order.',
        'Closures capture enclosing variables via cell objects, not by copying values at definition time (late binding).',
        'Always decorate wrapper functions with @functools.wraps(func) to preserve __name__, __doc__, and __wrapped__.',
        'Generators suspend their execution frame on yield, enabling O(1)-memory streaming pipelines.',
        'Every iterator is an iterable (iter(it) is it), but iterables like list are not iterators.',
      ],
      quickRevision: [
        'Never use mutable defaults like `def f(items=[]):` — default values are evaluated once at function definition time.',
        'Use `nonlocal` to rebind an enclosing closure variable; `global` to rebind a module variable.',
        'Fix late-binding closure bugs in loops by binding a default arg: `lambda x, i=i: x + i`.',
        'Use `yield from sub_iterable` to delegate iteration cleanly to nested generators.',
        'Prefer comprehensions/generator expressions over `map`/`filter` with `lambda` for readability.',
      ],
      commonMistakes: [
        'Using mutable default arguments (`def append_msg(msg, history=[]):`), causing state leakage across unrelated calls.',
        'Forgetting `@functools.wraps(func)` on decorators, breaking FastAPI/LangChain tool introspection and stack traces.',
        'Trying to iterate over a generator twice — once exhausted, a second loop silently yields zero items.',
        'Creating closures inside a `for` loop that all reference the final loop variable value (late binding).',
      ],
      realWorldApplications: [
        'Implementing `@tool`, `@retry`, `@cache`, and `@trace` decorators in LLM orchestration frameworks.',
        'Streaming Server-Sent Events (SSE) tokens from an LLM API directly to a web client via generators.',
        'Reading multi-terabyte JSONL pretraining corpora line-by-line with `yield` without OOM crashes.',
        'Building stateful rate-limiter or circuit-breaker wrappers using closures.',
      ],
      interviewQuestions: [
        {
          id: 'm01-c02-iq1',
          level: 'Beginner',
          question: 'Why is `def add_message(msg, history=[]): history.append(msg); return history` a classic Python bug?',
          directAnswer:
            'Default parameter values are evaluated once when the `def` statement executes, not each time the function is called. Every call without an explicit `history` argument mutates the exact same list object.',
          explanation:
            'CPython stores default arguments in `func.__defaults__`. If a default is mutable, mutations persist across calls. The idiomatic fix is using `None` as a sentinel and allocating a fresh list inside the function body.',
          codeExample: `def add_message(msg: str, history: list[str] | None = None) -> list[str]:
    if history is None:
        history = []
    history.append(msg)
    return history`,
          codeLanguage: 'python',
          realWorldContext:
            'In multi-user chat backends, a mutable default `messages=[]` leaks one user’s conversation history into another user’s LLM prompt — a severe privacy vulnerability.',
          followUps: [
            'Where does CPython store default argument values?',
            'Are there any intentional use cases for mutable defaults (e.g., memoization)?',
          ],
          commonMistakes: [
            'Saying defaults are stored as global variables instead of on the function object (`__defaults__`).',
          ],
        },
        {
          id: 'm01-c02-iq2',
          level: 'Intermediate',
          question: 'Explain the late-binding closure bug in `[lambda x: x * i for i in range(4)]` and how to fix it.',
          directAnswer:
            'Closures look up enclosing variables when the inner function is *called*, not when it is *defined*. All 4 lambdas share the same cell for `i`, which equals `3` after the loop finishes, so every lambda multiplies by 3.',
          explanation:
            'In Python, loops do not create a new scope per iteration. Each lambda captures a reference to the single variable `i`. To bind the value eagerly per iteration, pass it as a default argument (`lambda x, i=i: x * i`) or use `functools.partial`.',
          codeExample: `from functools import partial

# Buggy: all return 30 when called with 10
buggy = [lambda x: x * i for i in range(4)]

# Fixed via default arg or partial
fixed = [lambda x, factor=i: x * factor for i in range(4)]
fixed_partial = [partial(lambda factor, x: x * factor, i) for i in range(4)]
print([fn(10) for fn in fixed])  # [0, 10, 20, 30]`,
          codeLanguage: 'python',
          realWorldContext:
            'Dynamically registering multiple agent tools or async callbacks in a loop frequently triggers late-binding bugs where every tool invokes the last handler.',
          followUps: [
            'How does `func.__closure__` expose captured cells?',
          ],
          commonMistakes: [
            'Thinking Python copies enclosing variable values when creating a closure.',
          ],
        },
        {
          id: 'm01-c02-iq3',
          level: 'Advanced',
          question: 'What is the difference between a generator function and a regular function returning a list, and how does `yield` pause execution at the CPython level?',
          directAnswer:
            'A regular function computes all results eagerly and destroys its stack frame on `return`. A generator function returns a `generator` object that preserves its heap-allocated execution frame (`PyFrameObject`), instruction pointer (`f_lasti`), and local variables across `yield` suspensions.',
          explanation:
            'When `next(gen)` is called, CPython resumes evaluating bytecode from `f_lasti` until the next `YIELD_VALUE` instruction, returning the yielded object while keeping the frame alive. This enables infinite sequences, O(1) memory pipelines, and bidirectional communication via `.send()` and `.throw()`.',
          codeExample: `def running_avg():
    total, count = 0.0, 0
    avg = 0.0
    while True:
        val = yield avg
        total += val
        count += 1
        avg = total / count

coro = running_avg()
next(coro)            # Prime generator
print(coro.send(10))  # 10.0
print(coro.send(20))  # 15.0`,
          codeLanguage: 'python',
          realWorldContext:
            'Generators form the foundation of streaming LLM token decoders, PyTorch `IterableDataset` workers, and historical Python coroutines.',
          followUps: [
            'What does `yield from` do beyond a simple `for x in sub: yield x` loop?',
            'How does `gen.close()` trigger cleanup inside a `try/finally` block?',
          ],
          commonMistakes: [
            'Forgetting that `yield from` also forwards `.send()`, `.throw()`, and return values, not just yielded values.',
          ],
        },
        {
          id: 'm01-c02-iq4',
          level: 'Senior',
          question: 'How would you design a single decorator that works both with and without arguments (`@trace` and `@trace(level="DEBUG")`) AND supports both sync and async functions?',
          directAnswer:
            'Accept an optional `func=None` parameter to detect bare vs parameterized usage, and inspect `inspect.iscoroutinefunction(func)` to return either an `async def` wrapper or a sync `def` wrapper.',
          explanation:
            'When used as `@trace`, Python passes the decorated function directly as the first positional argument. When used as `@trace(level="DEBUG")`, `func` is `None` and the decorator returns an inner decorator. Checking `inspect.iscoroutinefunction` ensures awaited coroutines are not broken by a synchronous wrapper.',
          codeExample: `import inspect
from functools import wraps

def trace(func=None, *, level: str = "INFO"):
    def decorator(fn):
        if inspect.iscoroutinefunction(fn):
            @wraps(fn)
            async def async_wrapper(*args, **kwargs):
                print(f"[{level}] async call {fn.__name__}")
                return await fn(*args, **kwargs)
            return async_wrapper
        @wraps(fn)
        def sync_wrapper(*args, **kwargs):
            print(f"[{level}] sync call {fn.__name__}")
            return fn(*args, **kwargs)
        return sync_wrapper
    return decorator(func) if func is not None else decorator`,
          codeLanguage: 'python',
          realWorldContext:
            'Observability SDKs like LangSmith, OpenTelemetry, and Arize Phoenix use this exact dual-mode sync/async decorator pattern for `@traceable` instrumentation.',
          followUps: [
            'How does `contextvars` interact with async tracing decorators?',
          ],
          commonMistakes: [
            'Wrapping an `async def` function in a sync wrapper that times only coroutine creation instead of `await` execution.',
          ],
        },
      ],
      quiz: [
        {
          id: 'm01-c02-q1',
          question: 'What happens if you omit `@functools.wraps(func)` in a decorator?',
          options: [
            'The decorated function raises a TypeError at runtime',
            'The decorated function loses its original __name__, __doc__, and __wrapped__ metadata',
            'Closures inside the decorator stop working',
            'The function can no longer accept **kwargs',
          ],
          correctIndex: 1,
          explanation:
            'Without `@wraps`, the decorated function’s metadata points to the inner `wrapper` function, breaking introspection, docs, and tool schemas.',
        },
        {
          id: 'm01-c02-q2',
          question: 'In Python’s LEGB scope rule, what does the "E" stand for?',
          options: ['External', 'Execution', 'Enclosing', 'Environment'],
          correctIndex: 2,
          explanation:
            'LEGB stands for Local, Enclosing (outer function scopes), Global (module scope), and Built-in.',
        },
        {
          id: 'm01-c02-q3',
          question: 'What happens when you iterate over an already-exhausted generator object a second time?',
          options: [
            'It automatically restarts from the beginning',
            'It raises RuntimeError',
            'It immediately terminates and yields nothing',
            'It returns the last yielded value repeatedly',
          ],
          correctIndex: 2,
          explanation:
            'An exhausted generator raises `StopIteration` immediately on the next `next()` call, so a `for` loop exits with zero iterations.',
        },
      ],
      flashcards: [
        {
          id: 'm01-c02-fc1',
          front: 'What is the difference between an Iterable and an Iterator?',
          back: 'An Iterable implements `__iter__()` and returns an Iterator. An Iterator implements both `__iter__()` (returning `self`) and `__next__()` (returning the next item or raising `StopIteration`).',
          tag: 'Iterators',
        },
        {
          id: 'm01-c02-fc2',
          front: 'How do you enforce keyword-only arguments in a Python function signature?',
          back: 'Place a bare `*` before the keyword-only parameters: `def fn(a, *, temperature=0.0):`.',
          tag: 'Functions',
        },
        {
          id: 'm01-c02-fc3',
          front: 'Why does `nonlocal` exist alongside `global`?',
          back: '`global` rebinds variables in the module scope; `nonlocal` rebinds variables in an enclosing (nested) function scope.',
          tag: 'Scope',
        },
      ],
    },
    {
      id: 'm01-c03',
      moduleId: 'm01-python',
      number: '1.3',
      title: 'Object-Oriented Programming & Modern Python Design',
      subtitle: 'MRO, ABCs vs Protocols, composition, magic methods, dataclasses, and descriptors',
      difficulty: 'Intermediate',
      estimatedMinutes: 60,
      prerequisites: ['1.2 Functions, Closures, Decorators & Generators'],
      topicsCovered: [
        'Classes, Instance vs Class Attributes & __slots__',
        'Inheritance, C3 Linearization (MRO) & Cooperative super()',
        'ABCs (Nominal Typing) vs typing.Protocol (Structural Typing)',
        'Composition over Inheritance in AI Pipelines',
        'Dunder / Magic Methods (__repr__, __eq__, __call__, __enter__)',
        'Dataclasses (frozen, slots, field factories)',
        'Descriptors & @property Protocol',
      ],
      content: `## Modern Python OOP: Clean Abstractions Without Java Boilerplate

Modern Python favors **dataclasses**, **structural typing (\`Protocol\`)**, and **composition** over deep inheritance hierarchies. In GenAI systems, you constantly swap vector stores, embedding models, and LLM providers—clean interfaces make those swaps trivial and type-safe.

### Method Resolution Order (C3 Linearization) & Cooperative \`super()\`

When a class uses multiple inheritance, Python computes a deterministic **Method Resolution Order (MRO)** via the **C3 linearization algorithm** (inspectable via \`Cls.__mro__\`). Importantly, \`super()\` does **not** mean "call my parent class"—it means "call the next class in the runtime instance’s MRO."

\`\`\`mermaid
flowchart BT
    D["HybridRetriever"] --> B["DenseMixin"]
    D --> C["BM25Mixin"]
    B --> A["BaseRetriever"]
    C --> A
    A --> O["object"]
\`\`\`

For the diamond above, \`HybridRetriever.__mro__\` is:
\`HybridRetriever -> DenseMixin -> BM25Mixin -> BaseRetriever -> object\`.
Using \`super()\` in every class guarantees \`BaseRetriever.__init__\` runs **exactly once**.

### ABCs vs \`typing.Protocol\`

| Feature | \`abc.ABC\` (Nominal Subtyping) | \`typing.Protocol\` (Structural / Duck Typing) |
| --- | --- | --- |
| Coupling | Implementations must explicitly inherit from the base class | Any class with matching methods/signatures satisfies the protocol |
| Runtime enforcement | Raises \`TypeError\` on instantiation if abstract methods are missing | Static type-checker enforced (optional \`@runtime_checkable\`) |
| Third-party classes | Cannot retrofit without wrapper/virtual subclassing | Works seamlessly with third-party SDK classes |
| Best use case | Shared base implementation + strict template methods | Pluggable interfaces (LLM clients, Retrievers, Embedders) |

### Descriptors & \`@property\`

A **descriptor** is any object implementing \`__get__\`, \`__set__\`, or \`__delete__\`. Descriptors are the hidden engine behind \`@property\`, \`@classmethod\`, \`@staticmethod\`, bound methods, and \`__slots__\`.

### Runnable Example: Protocol, Dataclass with \`slots\`, Descriptor & Composition

\`\`\`python
from dataclasses import dataclass, field
from typing import Protocol


class BoundedFloat:
    """Data descriptor enforcing a numeric range (e.g., LLM temperature)."""
    def __init__(self, low: float, high: float) -> None:
        self.low = low
        self.high = high
        self.private_name = ""

    def __set_name__(self, owner: type, name: str) -> None:
        self.private_name = f"_{name}"

    def __get__(self, instance: object, owner: type | None = None) -> float:
        if instance is None:
            return self.low
        return getattr(instance, self.private_name)

    def __set__(self, instance: object, value: float) -> None:
        if not (self.low <= value <= self.high):
            raise ValueError(f"{self.private_name[1:]} must be in [{self.low}, {self.high}]")
        setattr(instance, self.private_name, float(value))


class Embedder(Protocol):
    """Structural interface: any class with .embed() qualifies."""
    def embed(self, text: str) -> list[float]: ...


@dataclass(frozen=True, slots=True)
class DocumentChunk:
    doc_id: str
    text: str
    metadata: dict[str, str] = field(default_factory=dict)


class SimpleHashEmbedder:
    """Satisfies Embedder without inheriting from it."""
    def embed(self, text: str) -> list[float]:
        return [float(len(text)), float(sum(ord(c) for c in text) % 97)]


class GenerationConfig:
    temperature = BoundedFloat(0.0, 2.0)

    def __init__(self, model: str, temperature: float = 0.2) -> None:
        self.model = model
        self.temperature = temperature

    def __repr__(self) -> str:
        return f"GenerationConfig(model={self.model!r}, temperature={self.temperature})"


class RAGPipeline:
    """Composition over inheritance: inject Embedder and Config."""
    def __init__(self, embedder: Embedder, config: GenerationConfig) -> None:
        self.embedder = embedder
        self.config = config

    def __call__(self, chunk: DocumentChunk) -> dict[str, object]:
        vec = self.embedder.embed(chunk.text)
        return {"doc_id": chunk.doc_id, "model": self.config.model, "vector": vec}


if __name__ == "__main__":
    cfg = GenerationConfig("gpt-4o", temperature=0.3)
    pipeline = RAGPipeline(embedder=SimpleHashEmbedder(), config=cfg)
    chunk = DocumentChunk(doc_id="doc-1", text="Descriptors power @property in Python")
    print(pipeline(chunk))
\`\`\`

Notice \`@dataclass(frozen=True, slots=True)\`: \`slots=True\` eliminates the per-instance \`__dict__\`, cutting memory usage by ~40-50% when holding millions of \`DocumentChunk\` objects in memory.`,
      keyConcepts: [
        'C3 linearization computes a deterministic MRO; super() delegates to the next class in MRO, not necessarily the direct parent.',
        'typing.Protocol enables structural (duck) typing without forcing inheritance coupling.',
        'Dataclasses with slots=True remove per-instance __dict__, drastically reducing RAM for large object graphs.',
        'Descriptors (__get__, __set__, __set_name__) underpin @property, methods, @classmethod, and ORM fields.',
        'Composition (injecting dependencies like Embedder/VectorStore) scales far better than deep inheritance trees.',
      ],
      quickRevision: [
        'Always use `field(default_factory=list)` for mutable dataclass defaults.',
        'Implement `__repr__` for unambiguous developer debugging and `__str__` for user-facing formatting.',
        'Class attributes are shared across all instances; mutating a mutable class attribute affects every instance.',
        'Data descriptors (defining `__set__` or `__delete__`) take precedence over instance `__dict__` lookup.',
        'Implementing `__call__` lets stateful objects (like PyTorch `nn.Module` or RAG pipelines) behave like functions.',
      ],
      commonMistakes: [
        'Defining mutable lists/dicts directly as class attributes instead of initializing them in `__init__` or `field(default_factory=...)`.',
        'Assuming `super()` calls the lexical parent class rather than the next class in the dynamic MRO.',
        'Overriding `__eq__` without understanding that Python automatically sets `__hash__ = None`, making instances unhashable.',
        'Using deep 5-level inheritance hierarchies when dependency injection via `Protocol` is cleaner and easier to test.',
      ],
      realWorldApplications: [
        'PyTorch `nn.Module` uses `__call__`, descriptors, and composition to build neural network layers and hooks.',
        'Swapping OpenAI, Anthropic, and local vLLM clients cleanly behind a single `LLMClient(Protocol)`.',
        'Using `@dataclass(slots=True)` for millions of chunk/node records in knowledge-graph and RAG ingestion.',
        'Using descriptors in ORMs (SQLAlchemy) and validation libraries to intercept attribute reads/writes.',
      ],
      interviewQuestions: [
        {
          id: 'm01-c03-iq1',
          level: 'Beginner',
          question: 'What is the difference between a class attribute and an instance attribute in Python?',
          directAnswer:
            'A class attribute is stored on the class object’s `__dict__` and shared across all instances, whereas an instance attribute is stored in each individual instance’s `__dict__` (or `__slots__`).',
          explanation:
            'Attribute lookup checks the instance first, then walks the class MRO. Rebinding `self.x = 5` creates/updates an instance attribute shadowing the class attribute, whereas mutating a mutable class attribute (`self.items.append(1)`) modifies the shared list for all instances.',
          codeExample: `class Agent:
    shared_tools: list[str] = []  # Class attribute (DANGEROUS if mutated!)
    def __init__(self, name: str):
        self.name = name           # Instance attribute
        self.tools: list[str] = [] # Safe per-instance list`,
          codeLanguage: 'python',
          realWorldContext:
            'Accidentally putting a mutable `memory = []` at class level causes all agent instances in a multi-agent workflow to share the same memory buffer.',
          followUps: [
            'How does `__slots__` change where instance attributes are stored?',
          ],
          commonMistakes: [
            'Confusing shadowing (`self.x = 1`) with in-place mutation (`self.x.append(1)`).',
          ],
        },
        {
          id: 'm01-c03-iq2',
          level: 'Intermediate',
          question: 'When would you choose `typing.Protocol` over `abc.ABC`?',
          directAnswer:
            'Use `typing.Protocol` when you want decoupled structural subtyping (duck typing) that works with third-party or lightweight classes without inheritance; use `abc.ABC` when you want shared base implementation and runtime instantiation checks.',
          explanation:
            'With `Protocol`, any object implementing the required methods satisfies the interface statically (checked by mypy/pyright). With `ABC`, subclasses must explicitly inherit from the base class, which creates tight coupling across packages.',
          codeExample: `from typing import Protocol

class Retriever(Protocol):
    def search(self, query: str, k: int = 5) -> list[str]: ...

# Works with any class having .search(query, k) — zero inheritance needed`,
          codeLanguage: 'python',
          realWorldContext:
            'In enterprise GenAI platforms, `Protocol` lets you mock vector databases and LLM SDKs in unit tests with simple stub classes without inheriting heavy vendor base classes.',
          followUps: [
            'What are the limitations of `@runtime_checkable` on a `Protocol`?',
          ],
          commonMistakes: [
            'Assuming `@runtime_checkable` validates parameter types and return types at runtime (it only checks attribute/method existence).',
          ],
        },
        {
          id: 'm01-c03-iq3',
          level: 'Advanced',
          question: 'Explain Python’s attribute lookup order when `obj.attr` is accessed, including data vs non-data descriptors.',
          directAnswer:
            'Python checks: (1) data descriptors on `type(obj)` MRO (`__get__` + `__set__`/`__delete__`), (2) `obj.__dict__`, (3) non-data descriptors (like functions/methods) and class attributes on `type(obj)` MRO, and finally (4) `__getattr__` if defined.',
          explanation:
            'Because data descriptors outrank `obj.__dict__`, `@property` cannot be accidentally shadowed by assigning directly to `obj.__dict__`. Conversely, methods are non-data descriptors, so an instance attribute in `obj.__dict__` can shadow a method on the class.',
          codeExample: `class Demo:
    @property
    def x(self) -> int:
        return 42

d = Demo()
d.__dict__["x"] = 99
print(d.x)  # Still 42! Data descriptor beats instance __dict__`,
          codeLanguage: 'python',
          realWorldContext:
            'Understanding descriptor precedence is essential when debugging `@cached_property` (non-data descriptor that caches into `obj.__dict__` after first access) vs `@property` (data descriptor).',
          followUps: [
            'Why is `functools.cached_property` implemented as a non-data descriptor?',
          ],
          commonMistakes: [
            'Thinking `obj.__dict__` is always checked first.',
          ],
        },
        {
          id: 'm01-c03-iq4',
          level: 'Senior',
          question: 'Why does defining `__eq__` on a custom class make it unhashable, and how does `@dataclass(frozen=True)` solve this?',
          directAnswer:
            'Python enforces the hash invariant: if `a == b`, then `hash(a) == hash(b)` must hold. When you override `__eq__`, the inherited identity-based `object.__hash__` would violate this invariant, so Python sets `__hash__ = None`.',
          explanation:
            'If a mutable object were hashable and mutated while inside a `dict` or `set`, its hash bucket would no longer match its hash, corrupting lookups. `@dataclass(frozen=True)` prevents attribute reassignment and automatically generates a value-based `__hash__` over all fields.',
          codeExample: `from dataclasses import dataclass

@dataclass(frozen=True, slots=True)
class CacheKey:
    model: str
    prompt_hash: str

cache: dict[CacheKey, str] = {CacheKey("gpt-4o", "abc123"): "cached response"}`,
          codeLanguage: 'python',
          realWorldContext:
            'Semantic and exact LLM response caches require immutable, hashable composite keys (model, temperature, prompt_hash) so lookups remain O(1) and bug-free.',
          followUps: [
            'What happens if a frozen dataclass contains a `list` field and you try to hash it?',
          ],
          commonMistakes: [
            'Setting `unsafe_hash=True` on mutable dataclasses and then mutating them after inserting into a `dict` or `set`.',
          ],
        },
      ],
      quiz: [
        {
          id: 'm01-c03-q1',
          question: 'What does `slots=True` on a `@dataclass` primarily optimize?',
          options: [
            'It compiles the class to C bytecode',
            'It eliminates per-instance __dict__, reducing memory usage and speeding up attribute access',
            'It makes all fields immutable',
            'It enables automatic JSON serialization',
          ],
          correctIndex: 1,
          explanation:
            '`__slots__` replaces the dynamic per-instance dictionary with fixed-offset C struct slots, cutting memory footprint substantially.',
        },
        {
          id: 'm01-c03-q2',
          question: 'Which algorithm does Python use to compute Method Resolution Order (MRO)?',
          options: ['Depth-First Search', 'Breadth-First Search', 'C3 Linearization', 'Topological Sort'],
          correctIndex: 2,
          explanation:
            'Python uses C3 linearization to preserve local precedence order and monotonicity in multiple inheritance.',
        },
        {
          id: 'm01-c03-q3',
          question: 'Which dunder method makes an instance callable like a function (`obj(x)`)?',
          options: ['__exec__', '__invoke__', '__call__', '__run__'],
          correctIndex: 2,
          explanation:
            'Implementing `__call__(self, ...)` lets an object instance be invoked with function-call syntax.',
        },
      ],
      flashcards: [
        {
          id: 'm01-c03-fc1',
          front: 'What distinguishes a data descriptor from a non-data descriptor?',
          back: 'A data descriptor defines `__set__` or `__delete__` (in addition to `__get__`) and takes precedence over `obj.__dict__`. A non-data descriptor only defines `__get__`.',
          tag: 'Descriptors',
        },
        {
          id: 'm01-c03-fc2',
          front: 'How do you inspect the MRO of a class `MyClass`?',
          back: 'Access `MyClass.__mro__` or call `MyClass.mro()`.',
          tag: 'OOP',
        },
        {
          id: 'm01-c03-fc3',
          front: 'Why is `functools.cached_property` fast after the first access?',
          back: 'It is a non-data descriptor: on first access it computes the value and stores it in `obj.__dict__`, so subsequent accesses hit `obj.__dict__` directly without invoking `__get__`.',
          tag: 'Descriptors',
        },
      ],
    },
    {
      id: 'm01-c04',
      moduleId: 'm01-python',
      number: '1.4',
      title: 'Advanced Python: Pydantic v2, Typing, GC, GIL & AsyncIO',
      subtitle: 'Runtime validation, context managers, garbage collection, concurrency models, and profiling',
      difficulty: 'Advanced',
      estimatedMinutes: 70,
      prerequisites: ['1.3 Object-Oriented Programming & Modern Python Design'],
      topicsCovered: [
        'Exceptions, Custom Hierarchies & Context Managers (with / contextlib)',
        'Type Hints, Generics & Pydantic v2 (Rust-powered validation)',
        'Logging, Regex & Testing with pytest',
        'Memory Management: Refcounting, Cyclic GC, Shallow vs Deep Copy',
        'GIL, Threading vs Multiprocessing vs AsyncIO Event Loop',
        'Profiling (cProfile, tracemalloc)',
      ],
      content: `## Production-Grade Python: Safety, Concurrency & Memory

Building GenAI backends means juggling hundreds of concurrent LLM network calls, validating unpredictable JSON outputs from models, managing gigabytes of embeddings, and isolating CPU-heavy preprocessing from I/O-bound APIs.

### Context Managers & Deterministic Cleanup

Context managers (\`__enter__\` / \`__exit__\`, or \`@contextmanager\`) guarantee resource release (DB connections, file handles, GPU memory locks, HTTP sessions) even when exceptions occur.

### Pydantic v2: Runtime Schema Validation for LLMs

Python’s static type hints (\`mypy\`, \`pyright\`) are **ignored at runtime**. **Pydantic v2** (backed by \`pydantic-core\` written in Rust) enforces types, constraints, and JSON Schema generation at runtime—making it the backbone of FastAPI, Structured Outputs (OpenAI/Anthropic), and Agent tool schemas.

### Memory Management: Reference Counting + Cyclic GC

CPython uses a **two-layer memory management system**:
1. **Reference Counting (Primary)**: Every object’s \`ob_refcnt\` increments on reference creation and decrements on deletion. When it hits \`0\`, memory is freed immediately.
2. **Generational Cyclic Garbage Collector (Secondary)**: Reference counting cannot free **reference cycles** (e.g., \`a.child = b; b.parent = a\`). The cyclic GC periodically scans container objects across 3 generations (Gen 0, Gen 1, Gen 2) to detect and reclaim unreachable cycles.

### Concurrency in Python: Choosing the Right Model

\`\`\`mermaid
flowchart TD
    Q["What is the bottleneck?"] --> IO["I/O-Bound (LLM APIs, DB, HTTP)"]
    Q --> CPU["CPU-Bound (Tokenization, Parsing, Math)"]
    IO --> HIGH{"High concurrency (>100 tasks)?"}
    HIGH -- Yes --> ASYNC["asyncio (Single-thread event loop, non-blocking I/O)"]
    HIGH -- No --> THREAD["threading / ThreadPoolExecutor (GIL released during I/O)"]
    CPU --> CEXT{"C/Rust extension releases GIL? (NumPy/PyTorch)"}
    CEXT -- Yes --> THREAD2["ThreadPoolExecutor or native library parallelism"]
    CEXT -- No --> MP["multiprocessing / ProcessPoolExecutor (Separate GIL per process)"]
\`\`\`

| Model | Execution Unit | GIL Impact | Best For | Pitfall |
| --- | --- | --- | --- | --- |
| \`asyncio\` | Cooperative coroutines on 1 OS thread | Single-threaded (no GIL contention) | 100s–10,000s of concurrent LLM HTTP calls, WebSockets | Blocking calls (\`time.sleep\`, sync \`requests\`) freeze the entire event loop |
| \`threading\` | Preemptive OS threads in 1 process | Only 1 thread runs Python bytecode at a time; GIL released on I/O | Legacy blocking I/O SDKs, moderate concurrency | Race conditions on shared mutable state; no speedup for pure-Python CPU loops |
| \`multiprocessing\` | Separate OS processes | Independent GIL per process | Pure-Python CPU work (PDF parsing, chunking, regex) | High memory overhead + \`pickle\` serialization cost across IPC |

> **Note on Python 3.13+ Free-Threaded Builds (PEP 703):** Experimental no-GIL builds (\`python3.13t\`) allow true multi-core Python threading, though ecosystem C-extension support is still maturing. In production today, understand the standard GIL rules deeply.

### Runnable Example: Pydantic v2, Context Manager, Copy Semantics & AsyncIO

\`\`\`python
import asyncio
from contextlib import contextmanager
import copy
import logging
import re
import time
from typing import Iterator
from pydantic import BaseModel, Field, field_validator

logging.basicConfig(level=logging.INFO, format="%(levelname)s | %(message)s")
logger = logging.getLogger("genai.runtime")


class ToolCallPayload(BaseModel):
    tool_name: str = Field(pattern=r"^[a-z][a-z0-9_]{1,40}$")
    query: str = Field(min_length=1, max_length=500)
    top_k: int = Field(default=5, ge=1, le=50)

    @field_validator("query")
    @classmethod
    def sanitize_query(cls, v: str) -> str:
        # Collapse excessive whitespace using regex
        return re.sub(r"\\s+", " ", v).strip()


@contextmanager
def timed_block(label: str) -> Iterator[None]:
    start = time.perf_counter()
    try:
        yield
    finally:
        elapsed_ms = (time.perf_counter() - start) * 1000
        logger.info("%s completed in %.2f ms", label, elapsed_ms)


async def fake_llm_call(prompt: str, delay: float) -> str:
    await asyncio.sleep(delay)  # Non-blocking I/O yield to event loop
    return f"Response({prompt})"


async def main() -> None:
    # 1. Pydantic v2 runtime validation + JSON Schema export
    payload = ToolCallPayload(tool_name="vector_search", query="  RAG   chunking  ", top_k=8)
    print("Validated:", payload.model_dump())

    # 2. Shallow vs Deep Copy
    nested = {"messages": [{"role": "user", "content": "hi"}]}
    shallow = copy.copy(nested)
    deep = copy.deepcopy(nested)
    nested["messages"][0]["content"] = "mutated"
    print("Shallow saw mutation:", shallow["messages"][0]["content"])
    print("Deep stayed isolated:", deep["messages"][0]["content"])

    # 3. Concurrent AsyncIO execution
    with timed_block("3 concurrent LLM calls"):
        results = await asyncio.gather(
            fake_llm_call("p1", 0.10),
            fake_llm_call("p2", 0.12),
            fake_llm_call("p3", 0.08),
        )
    print("Results:", results)


if __name__ == "__main__":
    asyncio.run(main())
\`\`\``,
      keyConcepts: [
        'CPython manages memory via immediate reference counting plus a 3-generation cyclic garbage collector.',
        'The GIL serializes Python bytecode execution per process, but is released during blocking I/O and C extensions like NumPy/PyTorch.',
        'AsyncIO uses cooperative multitasking on a single event loop—ideal for high-concurrency LLM API calls.',
        'Pydantic v2 validates untrusted JSON/LLM outputs in Rust and generates JSON Schemas for Structured Outputs.',
        'Shallow copy duplicates only the outer container; deep copy recursively duplicates nested mutable objects.',
      ],
      quickRevision: [
        'Never call `time.sleep()` or sync `requests.get()` inside an `async def` coroutine — use `asyncio.sleep()` and `httpx.AsyncClient`.',
        'Offload blocking sync functions inside AsyncIO using `await asyncio.to_thread(sync_fn, arg)`.',
        'Use `time.perf_counter()` (monotonic, high-resolution) for benchmarking, never `time.time()`.',
        'Use `cProfile` for CPU hotspots and `tracemalloc` for tracking Python memory leaks.',
        'Always catch specific exceptions (`except (httpx.TimeoutException, ValueError):`), never bare `except:`.',
      ],
      commonMistakes: [
        'Calling synchronous `requests.post()` inside a FastAPI `async def` endpoint, blocking all concurrent users on the event loop.',
        'Using `threading` to speed up a pure-Python CPU loop and seeing zero speedup (or slowdown) due to GIL contention.',
        'Using `copy.copy()` on nested prompt/conversation dicts and accidentally mutating shared message lists.',
        'Using `print()` instead of structured `logging` in production services, losing timestamps, levels, and trace IDs.',
      ],
      realWorldApplications: [
        'Validating structured JSON outputs from LLMs with Pydantic v2 (`model_validate_json`) and auto-retrying on `ValidationError`.',
        'Serving thousands of concurrent streaming chat connections in FastAPI + Uvicorn using AsyncIO.',
        'Parallelizing CPU-heavy PDF OCR/chunking across CPU cores with `ProcessPoolExecutor`.',
        'Hunting memory leaks in long-running agent workers using `tracemalloc` snapshots.',
      ],
      interviewQuestions: [
        {
          id: 'm01-c04-iq1',
          level: 'Beginner',
          question: 'What is the difference between `copy.copy()` (shallow copy) and `copy.deepcopy()`?',
          directAnswer:
            '`copy.copy()` creates a new outer container referencing the exact same nested objects, while `copy.deepcopy()` recursively copies all nested objects into independent memory.',
          explanation:
            'If a dict contains a list of chat messages, a shallow copy shares that inner list: appending to the copy mutates the original. Deep copy recursively clones nested containers and uses a `memo` dict to handle cyclic references safely.',
          codeExample: `import copy
orig = {"tags": ["rag", "llm"]}
s = copy.copy(orig)
d = copy.deepcopy(orig)
s["tags"].append("mutated")
print(orig["tags"])  # ['rag', 'llm', 'mutated']
print(d["tags"])     # ['rag', 'llm']`,
          codeLanguage: 'python',
          realWorldContext:
            'Cloning a base agent state dictionary before branching parallel tool executions requires `deepcopy` (or immutable structures) so sibling branches do not corrupt each other.',
          followUps: [
            'How does `deepcopy` avoid infinite recursion on self-referential objects?',
          ],
          commonMistakes: [
            'Thinking `dict.copy()` or `list[:]` creates a deep copy.',
          ],
        },
        {
          id: 'm01-c04-iq2',
          level: 'Intermediate',
          question: 'What is the Global Interpreter Lock (GIL), and why does `threading` still help for I/O-bound workloads?',
          directAnswer:
            'The GIL is a mutex in CPython ensuring only one thread executes Python bytecode at a time to protect reference-count operations. However, CPython releases the GIL during blocking OS I/O (sockets, files) and many C-extension calls, allowing other threads to run.',
          explanation:
            'When Thread A waits for an OpenAI HTTP response over a socket, it releases the GIL so Thread B can parse JSON or initiate another request. For pure-Python CPU computation, threads fight over the GIL and cannot utilize multiple cores.',
          realWorldContext:
            'Explains why `ThreadPoolExecutor` speeds up parallel database/API calls by 10x, why NumPy matrix multiplications scale across cores, and why pure-Python tokenization needs `ProcessPoolExecutor`.',
          followUps: [
            'What is PEP 703 (free-threaded Python) and what trade-off does it introduce?',
            'When would you pick `asyncio` over `ThreadPoolExecutor` for I/O?',
          ],
          commonMistakes: [
            'Claiming the GIL makes Python multithreading completely thread-safe (compound operations like `x += 1` are still NOT atomic across bytecode switches!).',
          ],
        },
        {
          id: 'm01-c04-iq3',
          level: 'Advanced',
          question: 'What happens if you call a blocking synchronous library (like `requests.get` or a heavy CPU loop) inside an `async def` FastAPI route?',
          directAnswer:
            'It blocks the single AsyncIO event loop thread, stalling every other concurrent request, WebSocket, and heartbeat until the blocking call finishes.',
          explanation:
            'AsyncIO relies on cooperative multitasking: coroutines only yield control at `await` points. A synchronous blocking call never yields, turning a concurrent server into a serial one. Fix it by switching to an async library (`httpx.AsyncClient`) or offloading to a worker thread via `await asyncio.to_thread(...)`.',
          codeExample: `import asyncio, time

def blocking_pdf_parse(path: str) -> str:
    time.sleep(0.5)
    return f"parsed:{path}"

async def handle_request(path: str) -> str:
    # Offloads blocking work to the default ThreadPoolExecutor
    return await asyncio.to_thread(blocking_pdf_parse, path)`,
          codeLanguage: 'python',
          realWorldContext:
            'A single synchronous `tiktoken` or PDF-parsing call inside an `async def` FastAPI endpoint routinely causes tail-latency spikes (p99 > 5s) across all users.',
          followUps: [
            'How does FastAPI treat a plain `def` endpoint differently from an `async def` endpoint?',
            'When is `asyncio.to_thread` not enough (requiring `ProcessPoolExecutor`)?',
          ],
          commonMistakes: [
            'Believing that simply putting `async def` in front of a function automatically makes its body non-blocking.',
          ],
        },
        {
          id: 'm01-c04-iq4',
          level: 'Senior',
          question: 'How does CPython’s cyclic garbage collector work alongside reference counting, and how would you diagnose a memory leak in a long-running Python AI service?',
          directAnswer:
            'Reference counting frees objects immediately when `ob_refcnt == 0`, while the generational cyclic GC tracks container objects in 3 generations (0, 1, 2) and periodically breaks unreachable reference cycles. To diagnose leaks, compare `tracemalloc` snapshots over time and inspect `gc.get_referrers()`.',
          explanation:
            'In production Python services, most "memory leaks" are actually unintended strong references (unbounded LRU caches, global lists accumulating logs/prompts, closure captures, or circular references with custom `__del__` / C-extension buffers). `tracemalloc.take_snapshot().compare_to(...)` pinpoints exact file/line allocations.',
          codeExample: `import tracemalloc

tracemalloc.start()
snap1 = tracemalloc.take_snapshot()
leaked = [bytearray(10_000) for _ in range(100)]
snap2 = tracemalloc.take_snapshot()

for stat in snap2.compare_to(snap1, "lineno")[:3]:
    print(stat)`,
          codeLanguage: 'python',
          realWorldContext:
            'Long-running LangGraph / FastAPI agent servers often OOM after 12 hours due to unbounded in-memory session stores or unclosed `httpx.AsyncClient` pools.',
          followUps: [
            'What is `weakref` and how does it prevent cache-induced memory leaks?',
            'Why can RSS memory stay high even after Python frees objects?',
          ],
          commonMistakes: [
            'Assuming `gc.collect()` always returns memory immediately to the OS (CPython’s `pymalloc` arena allocator retains freed arenas for reuse).',
          ],
        },
      ],
      quiz: [
        {
          id: 'm01-c04-q1',
          question: 'Why does CPython need a cyclic garbage collector in addition to reference counting?',
          options: [
            'Reference counting only works on integers and strings',
            'Reference counts never drop to zero for objects participating in a reference cycle',
            'Reference counting is disabled when using AsyncIO',
            'The cyclic GC is faster than reference counting for all objects',
          ],
          correctIndex: 1,
          explanation:
            'If object A references B and B references A, both keep `ob_refcnt >= 1` even when unreachable from the program; the cyclic GC detects and reclaims such cycles.',
        },
        {
          id: 'm01-c04-q2',
          question: 'Which concurrency primitive is best for making 500 concurrent HTTP requests to an LLM API?',
          options: [
            '500 OS processes via multiprocessing',
            'asyncio with httpx.AsyncClient and an asyncio.Semaphore',
            'A synchronous for-loop with requests.get',
            'Pure-Python busy-wait threads',
          ],
          correctIndex: 1,
          explanation:
            'AsyncIO handles hundreds or thousands of concurrent I/O sockets on a single thread with minimal memory overhead, while `asyncio.Semaphore` caps concurrency to respect rate limits.',
        },
        {
          id: 'm01-c04-q3',
          question: 'What happens to standard Python type hints (e.g., `def f(x: int) -> str:`) at runtime without Pydantic or a runtime validator?',
          options: [
            'CPython raises TypeError if the wrong type is passed',
            'CPython compiles faster machine code using the types',
            'CPython stores them in `__annotations__` but does not enforce them at runtime',
            'They are stripped before AST generation',
          ],
          correctIndex: 2,
          explanation:
            'Standard Python type annotations are metadata stored in `__annotations__` for static type checkers and libraries like Pydantic/FastAPI; CPython does not enforce them.',
        },
      ],
      flashcards: [
        {
          id: 'm01-c04-fc1',
          front: 'How do you safely run a blocking sync function inside an AsyncIO coroutine?',
          back: 'Use `await asyncio.to_thread(sync_func, *args)` (for I/O or GIL-releasing C code) or `loop.run_in_executor(process_pool, cpu_func, *args)` (for pure-Python CPU work).',
          tag: 'AsyncIO',
        },
        {
          id: 'm01-c04-fc2',
          front: 'Why is Pydantic v2 drastically faster than Pydantic v1?',
          back: 'Pydantic v2’s core validation and JSON serialization engine (`pydantic-core`) is implemented in Rust.',
          tag: 'Pydantic',
        },
        {
          id: 'm01-c04-fc3',
          front: 'Is `counter += 1` thread-safe under the GIL?',
          back: 'No! It compiles to multiple bytecode instructions (`LOAD`, `BINARY_OP`, `STORE`), and the GIL can switch threads between instructions, causing lost updates.',
          tag: 'Concurrency',
        },
      ],
    },
    {
      id: 'm01-c05',
      moduleId: 'm01-python',
      number: '1.5',
      title: 'Python Engineering Patterns for AI & ML Workloads',
      subtitle: 'Streaming ETL generators, bounded async LLM clients, token-bucket rate limiters, batching, and caching',
      difficulty: 'Advanced',
      estimatedMinutes: 65,
      prerequisites: ['1.4 Advanced Python: Pydantic v2, Typing, GC, GIL & AsyncIO'],
      topicsCovered: [
        'Streaming Generator Pipelines for Multi-GB Datasets',
        'Bounded Async LLM Clients (Semaphore + Exponential Backoff + Jitter)',
        'Token-Bucket Rate Limiting',
        'Micro-Batching for Embedding & Inference APIs',
        'Caching Strategies (functools.lru_cache, TTL & Bounded Memory)',
      ],
      content: `## Engineering Python for Real AI Traffic

Prototype notebooks call \`client.chat.completions.create()\` inside a \`for\` loop. Production GenAI systems must ingest millions of documents without OOMing, respect strict RPM/TPM provider limits, survive transient \`429\` / \`503\` errors, and maximize throughput with batching and caching.

### Architecture of a Production Async LLM Worker

\`\`\`mermaid
flowchart LR
    SRC["Streaming JSONL Generator"] --> BATCH["Micro-Batcher (size=32)"]
    BATCH --> CACHE{"LRU / Redis Cache Hit?"}
    CACHE -- Yes --> OUT["Yield Result"]
    CACHE -- No --> SEM["asyncio.Semaphore (max_concurrency=10)"]
    SEM --> RL["Token-Bucket Rate Limiter"]
    RL --> RETRY["Async Retry + Full Jitter Backoff"]
    RETRY --> API["LLM / Embedding API"]
    API --> OUT
\`\`\`

### Five Battle-Tested AI Engineering Patterns

| Pattern | Problem Solved | Key Python Primitive |
| --- | --- | --- |
| **Streaming Generator ETL** | Loading 50 GB of JSONL into RAM crashes workers | \`yield\`, \`itertools.islice\` |
| **Bounded Concurrency** | Firing 10,000 \`asyncio.gather\` tasks triggers 429s & socket exhaustion | \`asyncio.Semaphore(limit)\` |
| **Exponential Backoff + Full Jitter** | Synchronized retries cause thundering-herd outages | \`random.uniform(0, min(cap, base * 2**attempt))\` |
| **Token-Bucket Rate Limiter** | Enforcing smooth RPM/TPM quotas across coroutines | \`time.monotonic()\` + \`asyncio.Lock\` |
| **Micro-Batching** | Single-item embedding calls waste 90% time on HTTP RTT | Generator chunking into lists of size \`B\` |

### Runnable Example: Production Async Batch Embedder with Semaphore, Rate Limiter, Jitter & LRU Cache

\`\`\`python
import asyncio
from collections.abc import Iterable, Iterator
from functools import lru_cache
import random
import time
from typing import TypeVar

T = TypeVar("T")


def batched(iterable: Iterable[T], batch_size: int) -> Iterator[list[T]]:
    """Stream items in fixed-size micro-batches with O(batch_size) memory."""
    batch: list[T] = []
    for item in iterable:
        batch.append(item)
        if len(batch) == batch_size:
            yield batch
            batch = []
    if batch:
        yield batch


class AsyncTokenBucket:
    """Async token-bucket rate limiter (requests per second)."""
    def __init__(self, rate_per_sec: float, capacity: float) -> None:
        self.rate = rate_per_sec
        self.capacity = capacity
        self.tokens = capacity
        self.updated_at = time.monotonic()
        self._lock = asyncio.Lock()

    async def acquire(self, cost: float = 1.0) -> None:
        while True:
            async with self._lock:
                now = time.monotonic()
                elapsed = now - self.updated_at
                self.tokens = min(self.capacity, self.tokens + elapsed * self.rate)
                self.updated_at = now
                if self.tokens >= cost:
                    self.tokens -= cost
                    return
                wait_time = (cost - self.tokens) / self.rate
            await asyncio.sleep(wait_time)


@lru_cache(maxsize=4096)
def normalize_prompt(text: str) -> str:
    """Bounded LRU cache for expensive deterministic normalization."""
    return " ".join(text.strip().lower().split())


class ResilientEmbeddingClient:
    def __init__(self, max_concurrency: int = 4, rps: float = 10.0) -> None:
        self.sem = asyncio.Semaphore(max_concurrency)
        self.limiter = AsyncTokenBucket(rate_per_sec=rps, capacity=rps)

    async def embed_batch(self, texts: list[str], max_retries: int = 3) -> list[list[float]]:
        cleaned = [normalize_prompt(t) for t in texts]
        async with self.sem:
            for attempt in range(max_retries):
                await self.limiter.acquire()
                try:
                    # Simulate network RTT + occasional transient 429
                    await asyncio.sleep(0.03)
                    if random.random() < 0.15 and attempt < max_retries - 1:
                        raise ConnectionError("HTTP 429 Rate Limit")
                    return [[float(len(t)), 1.0] for t in cleaned]
                except ConnectionError:
                    # Full jitter exponential backoff
                    cap = min(2.0, 0.05 * (2 ** attempt))
                    await asyncio.sleep(random.uniform(0.0, cap))
            raise RuntimeError("Exceeded max retries for embedding batch")


async def run_pipeline() -> None:
    documents = (f"  Document number {i} about GenAI  " for i in range(15))
    client = ResilientEmbeddingClient(max_concurrency=3, rps=20.0)

    tasks = [client.embed_batch(batch) for batch in batched(documents, batch_size=4)]
    batch_results = await asyncio.gather(*tasks)
    flat_embeddings = [vec for batch in batch_results for vec in batch]
    print(f"Embedded {len(flat_embeddings)} docs | Cache info: {normalize_prompt.cache_info()}")


if __name__ == "__main__":
    asyncio.run(run_pipeline())
\`\`\``,
      keyConcepts: [
        'Use asyncio.Semaphore to cap in-flight HTTP requests and prevent socket exhaustion or 429 storms.',
        'Always add random jitter to exponential backoff so retrying workers do not synchronize into a thundering herd.',
        'Token-bucket rate limiters smooth bursty async traffic to stay safely inside provider RPM/TPM quotas.',
        'Micro-batching amortizes HTTP round-trip latency and maximizes GPU utilization on embedding/inference servers.',
        'Always set a finite maxsize on @lru_cache to avoid unbounded memory growth in long-running services.',
      ],
      quickRevision: [
        'Python 3.12+ includes `itertools.batched(iterable, n)` natively in the standard library.',
        'Never retry non-idempotent 400 Bad Request errors — only retry transient 429, 500, 502, 503, 504, and timeouts.',
        'Use `time.monotonic()` for rate limiters and TTL caches so wall-clock NTP adjustments never break timing.',
        'Never wrap an `async def` method directly in `@functools.lru_cache` — it caches the coroutine object, which fails on the second `await`!',
        'Reuse a single `httpx.AsyncClient` / `AsyncOpenAI` instance per worker to keep TCP/TLS connection pools warm.',
      ],
      commonMistakes: [
        'Using `@lru_cache` on an `async def` function (caching an already-awaited coroutine raises `RuntimeError: cannot reuse already awaited coroutine`).',
        'Spawning `asyncio.gather(*[call(x) for x in 50_000_items])` without a `Semaphore`, exhausting file descriptors and getting IP-banned.',
        'Creating a new `httpx.AsyncClient()` inside every request, paying full TCP + TLS handshake overhead on every LLM call.',
        'Using `lru_cache(maxsize=None)` in a web service, causing guaranteed OOM crashes over time.',
      ],
      realWorldApplications: [
        'Ingesting 10 million enterprise knowledge-base chunks into Pinecone/Qdrant using streaming generators + batched async embeddings.',
        'Running offline LLM-as-a-Judge evaluations over 5,000 test cases in minutes using Semaphore-bounded concurrency.',
        'Enforcing per-tenant RPM/TPM budgets in an internal AI Gateway using token-bucket limiters.',
        'Caching deterministic prompt preprocessing, tokenizer lookups, and frequent semantic queries.',
      ],
      interviewQuestions: [
        {
          id: 'm01-c05-iq1',
          level: 'Beginner',
          question: 'Why should you reuse a single `httpx.AsyncClient` (or `AsyncOpenAI` client) instead of instantiating a new one per LLM request?',
          directAnswer:
            'Reusing a single client enables HTTP/1.1 keep-alive and HTTP/2 connection pooling, avoiding repeated DNS lookups, TCP handshakes, and TLS negotiations on every call.',
          explanation:
            'Each fresh TLS handshake adds 50–150 ms of latency and consumes ephemeral OS sockets. Reusing one client per worker lifecycle (managed via FastAPI lifespan or `async with`) cuts latency and prevents socket exhaustion under load.',
          realWorldContext:
            'In latency-sensitive voice AI or multi-step agent loops making 5+ sequential LLM calls, connection reuse alone can shave 300–500 ms off end-to-end latency.',
          followUps: [
            'How do you configure connection pool limits (`httpx.Limits`) for high concurrency?',
          ],
          commonMistakes: [
            'Forgetting to close the client cleanly on shutdown, leaking sockets.',
          ],
        },
        {
          id: 'm01-c05-iq2',
          level: 'Intermediate',
          question: 'What goes wrong if you decorate an `async def fetch_embedding(text)` function with `@functools.lru_cache`?',
          directAnswer:
            '`lru_cache` caches the return value of calling the function, which for an `async def` is a coroutine object. The first `await` exhausts it; the second caller receives the same exhausted coroutine and crashes with `RuntimeError`.',
          explanation:
            'A coroutine object can only be awaited once. To cache async results, cache an `asyncio.Future` / `asyncio.Task` (coalescing concurrent in-flight requests!) or store the resolved value in an async-aware cache (like `async-lru` or Redis).',
          codeExample: `import asyncio

_cache: dict[str, asyncio.Task[str]] = {}

async def cached_fetch(key: str) -> str:
    if key not in _cache:
        _cache[key] = asyncio.create_task(_fetch_remote(key))
    return await _cache[key]  # Safe! Tasks can be awaited multiple times`,
          codeLanguage: 'python',
          realWorldContext:
            'Caching `asyncio.Task` objects also prevents cache stampedes (thundering herd) when 50 users request the exact same uncached embedding simultaneously.',
          followUps: [
            'What happens if the cached `Task` raises an exception—should you evict it?',
          ],
          commonMistakes: [
            'Leaving failed Tasks in the cache forever so every subsequent caller permanently receives the same transient error.',
          ],
        },
        {
          id: 'm01-c05-iq3',
          level: 'Advanced',
          question: 'Why is "Full Jitter" exponential backoff superior to plain exponential backoff when calling rate-limited LLM APIs?',
          directAnswer:
            'Plain exponential backoff causes all failed workers to retry at the exact same intervals (1s, 2s, 4s), creating synchronized traffic spikes (thundering herd). Full jitter spreads retries uniformly across `[0, min(cap, base * 2^attempt)]`, smoothing load.',
          explanation:
            'AWS Architecture research demonstrated that Full Jitter reduces total completion time and server contention drastically compared to deterministic backoff or Equal Jitter. When an LLM provider returns a `Retry-After` header, honor it first before falling back to jittered backoff.',
          realWorldContext:
            'During batch RAG indexing jobs with 50 concurrent workers, plain backoff triggers repeated cascading 429 waves; full jitter stabilizes throughput immediately.',
          followUps: [
            'Which HTTP status codes should NEVER be retried?',
            'How does a circuit breaker complement retries?',
          ],
          commonMistakes: [
            'Retrying `400 Bad Request` or `401 Unauthorized` errors, burning quota and hiding bugs.',
          ],
        },
        {
          id: 'm01-c05-iq4',
          level: 'Senior',
          question: 'You need to embed and upsert 20 million text chunks (100 GB JSONL) into a vector DB using a rate-limited API (5,000 RPM, 2M TPM). How do you architect the Python ingestion pipeline?',
          directAnswer:
            'Use a bounded producer-consumer pipeline: a streaming generator reads JSONL lines into micro-batches, pushes them into an `asyncio.Queue(maxsize=N)` for backpressure, and a fixed pool of async workers consumes batches under dual RPM+TPM token-bucket limiters, checkpointing offsets for idempotent restarts.',
          explanation:
            'Without a bounded `asyncio.Queue`, reading 20M items into `asyncio.gather` OOMs immediately. Backpressure ensures disk reads only stay slightly ahead of API throughput. Checkpointing processed document IDs (or deterministic UUIDs per chunk) guarantees crash recovery without duplicate vectors or wasted embedding spend.',
          realWorldContext:
            'This exact architecture is used for enterprise knowledge-base ingestion where embedding 20M chunks costs thousands of dollars and must survive spot-instance preemptions.',
          followUps: [
            'How do you handle a single poison-pill chunk that exceeds the embedding model’s 8,192-token limit without failing the entire batch of 64 chunks?',
          ],
          commonMistakes: [
            'Passing all 20M tasks to `asyncio.gather` at once (unbounded memory) or failing the entire batch on one malformed document instead of dead-lettering it.',
          ],
        },
      ],
      quiz: [
        {
          id: 'm01-c05-q1',
          question: 'Why should an `asyncio.Queue` in a streaming ingestion pipeline have a finite `maxsize`?',
          options: [
            'Python raises an error if maxsize is not set',
            'To apply backpressure so fast producers do not exhaust RAM when consumers are slower',
            'To make the queue thread-safe across processes',
            'To automatically sort items by priority',
          ],
          correctIndex: 1,
          explanation:
            'A bounded queue forces `await queue.put(batch)` to pause when full, bounding memory usage regardless of input dataset size.',
        },
        {
          id: 'm01-c05-q2',
          question: 'Which clock function should be used inside a Python rate limiter or TTL cache?',
          options: ['time.time()', 'datetime.now()', 'time.monotonic()', 'time.ctime()'],
          correctIndex: 2,
          explanation:
            '`time.monotonic()` never jumps backwards due to NTP clock sync or daylight saving changes.',
        },
        {
          id: 'm01-c05-q3',
          question: 'What is the primary purpose of `asyncio.Semaphore(10)` in an async LLM client?',
          options: [
            'To run 10 CPU cores in parallel',
            'To cap the maximum number of concurrent in-flight coroutines to 10',
            'To retry failed requests 10 times',
            'To cache the last 10 responses',
          ],
          correctIndex: 1,
          explanation:
            'An `asyncio.Semaphore` bounds concurrency so at most N coroutines enter the protected block simultaneously.',
        },
      ],
      flashcards: [
        {
          id: 'm01-c05-fc1',
          front: 'What is the formula for Full Jitter exponential backoff?',
          back: '`sleep = random.uniform(0, min(cap, base * (2 ** attempt)))`',
          tag: 'Resilience',
        },
        {
          id: 'm01-c05-fc2',
          front: 'Why can `asyncio.Task` be cached safely while raw coroutines cannot?',
          back: 'A raw coroutine can only be awaited once; an `asyncio.Task` stores its resolved result and can be awaited by multiple callers safely.',
          tag: 'AsyncIO',
        },
        {
          id: 'm01-c05-fc3',
          front: 'What is backpressure in a producer-consumer AI pipeline?',
          back: 'A mechanism (like a bounded `asyncio.Queue(maxsize=N)`) that slows down the data producer when downstream API/DB consumers cannot keep up, preventing OOM crashes.',
          tag: 'Systems',
        },
      ],
    },
  ],
};
