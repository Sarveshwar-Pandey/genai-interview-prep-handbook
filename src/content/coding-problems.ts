import type { CodingProblem } from '../types/curriculum';

export const ALL_CODING_PROBLEMS: CodingProblem[] = [
  {
    id: 'cp-01-reverse-string-palindrome',
    number: 1,
    title: 'Reverse a String & Check Palindrome',
    category: 'Strings',
    difficulty: 'Beginner',
    description:
      'Implement two foundational string routines without relying on slicing shortcuts (`s[::-1]`): (1) reverse a string using an explicit two-pointer swap on a character list, and (2) check whether a string is a valid alphanumeric palindrome while ignoring case, spaces, and punctuation.',
    examples: [
      {
        input: 'reverse_string("transformer")',
        output: '"remrofsnart"',
        explanation: 'Characters are swapped symmetrically from both ends toward the center.',
      },
      {
        input: 'is_palindrome("A man, a plan, a canal: Panama")',
        output: 'True',
        explanation: 'After ignoring non-alphanumeric characters and case, "amanaplanacanalpanama" reads identically forward and backward.',
      },
      {
        input: 'is_palindrome("race a car")',
        output: 'False',
        explanation: '"raceacar" does not match its reverse "racaecar".',
      },
    ],
    hints: [
      'Python strings are immutable, so reversing in-place requires converting to a list of characters first.',
      'For the palindrome check, you do not need to allocate a cleaned copy of the string—advance two pointers and skip non-alphanumeric characters on the fly.',
      'Use `str.isalnum()` and `str.lower()` inside the two-pointer loop to achieve O(1) auxiliary space.',
    ],
    bruteForce: {
      approach:
        'Build a filtered lowercase string with a list comprehension and compare it to its reversed copy.',
      code: `def reverse_string_bruteforce(s: str) -> str:
    result = ""
    for ch in s:
        # String concatenation in a loop copies the whole string each iteration -> O(n^2)
        result = ch + result
    return result


def is_palindrome_bruteforce(s: str) -> bool:
    cleaned = [ch.lower() for ch in s if ch.isalnum()]
    return cleaned == cleaned[::-1]`,
      timeComplexity: 'O(n^2) for naive string concatenation; O(n) for list-based palindrome',
      spaceComplexity: 'O(n) auxiliary space for the cleaned and reversed lists',
    },
    optimal: {
      approach:
        'Convert the string to a mutable character list and swap mirrored indices for reversal; use converging left/right pointers directly over the original string for O(1)-space palindrome verification.',
      code: `def reverse_string(s: str) -> str:
    chars = list(s)
    left, right = 0, len(chars) - 1
    while left < right:
        chars[left], chars[right] = chars[right], chars[left]
        left += 1
        right -= 1
    return "".join(chars)


def is_palindrome(s: str) -> bool:
    left, right = 0, len(s) - 1
    while left < right:
        while left < right and not s[left].isalnum():
            left += 1
        while left < right and not s[right].isalnum():
            right -= 1
        if s[left].lower() != s[right].lower():
            return False
        left += 1
        right -= 1
    return True`,
      timeComplexity: 'O(n) — each character is visited at most once',
      spaceComplexity: 'O(n) for reverse_string (output buffer); O(1) auxiliary space for is_palindrome',
    },
    alternativeApproaches: [
      'Pythonic one-liner `"".join(reversed(s))` or `s[::-1]` in production code (C-level speed, O(n) time and space).',
      'Unicode-aware normalization with `unicodedata.normalize("NFKC", s).casefold()` for international text.',
    ],
    edgeCases: [
      'Empty string `""` and single-character string `"a"` are both valid palindromes.',
      'Strings containing only punctuation or whitespace (e.g., `"!!!"`) should return `True`.',
      'Unicode characters such as German `"ß"` behave differently under `.lower()` vs `.casefold()`.',
      'Multi-codepoint grapheme clusters (emojis with skin-tone modifiers) break naive codepoint reversal.',
    ],
    followUps: [
      'How would you check if a string can become a palindrome after deleting at most one character (Valid Palindrome II)?',
      'Why is repeated `result = ch + result` quadratic in Python, and when does CPython optimize `+=`?',
      'How would you normalize Unicode text before tokenizing or comparing strings in an NLP pipeline?',
    ],
    aiRelevance:
      'Two-pointer scanning and zero-copy text normalization are core patterns in custom pre-tokenizers, PII scrubbers, and prompt sanitization pipelines that process millions of documents without blowing up memory.',
  },
  {
    id: 'cp-02-duplicates-preserve-order',
    number: 2,
    title: 'Find Duplicate Elements & Remove Duplicates Preserving Order Without Set',
    category: 'Arrays & Lists',
    difficulty: 'Beginner',
    description:
      'Given a list of hashable items, implement: (1) `find_duplicates(nums)` returning all elements that appear more than once in order of first duplicate detection, and (2) `deduplicate_without_set(items)` returning a new list with duplicates removed while preserving original insertion order—explicitly without using Python `set`.',
    examples: [
      {
        input: 'find_duplicates([4, 3, 2, 7, 8, 2, 3, 1, 3])',
        output: '[2, 3]',
        explanation: '2 is first detected as a duplicate at index 5, then 3 at index 6; each duplicate appears once in the result.',
      },
      {
        input: 'deduplicate_without_set(["rag", "llm", "rag", "agent", "llm"])',
        output: '["rag", "llm", "agent"]',
        explanation: 'First occurrence order is preserved without calling `set()`.',
      },
    ],
    hints: [
      'A `dict` in Python 3.7+ guarantees insertion order and provides O(1) average membership checks.',
      'To avoid emitting a duplicate multiple times when an item appears 3+ times, track counts (e.g., emit only when count transitions from 1 to 2).',
      'If `dict` is also disallowed, discuss the O(n^2) scan vs O(n log n) sort trade-off.',
    ],
    bruteForce: {
      approach:
        'Scan the output list linearly for every element to check whether it was already seen.',
      code: `def deduplicate_bruteforce(items: list) -> list:
    unique = []
    for item in items:
        if item not in unique:  # O(n) linear membership check
            unique.append(item)
    return unique`,
      timeComplexity: 'O(n^2) due to linear scan on `unique` for each element',
      spaceComplexity: 'O(n) for the output list',
    },
    optimal: {
      approach:
        'Use a frequency dictionary (`dict[T, int]`) for O(1) lookups to detect duplicates on their second occurrence, and `dict.fromkeys(items)` (or an explicit dict loop) to deduplicate while preserving insertion order in O(n) time.',
      code: `from typing import Hashable, TypeVar

T = TypeVar("T", bound=Hashable)


def find_duplicates(items: list[T]) -> list[T]:
    counts: dict[T, int] = {}
    duplicates: list[T] = []
    for item in items:
        counts[item] = counts.get(item, 0) + 1
        if counts[item] == 2:
            duplicates.append(item)
    return duplicates


def deduplicate_without_set(items: list[T]) -> list[T]:
    # Python 3.7+ dicts preserve insertion order and do not use set()
    return list(dict.fromkeys(items))`,
      timeComplexity: 'O(n) average time',
      spaceComplexity: 'O(n) for the hash table and output list',
    },
    alternativeApproaches: [
      'When integers are bounded in `[1..n]` and in-place mutation is allowed, negate `nums[abs(x) - 1]` for O(n) time and O(1) extra space.',
      'For unhashable items (like dicts representing RAG chunks), key on a canonical field such as `chunk["id"]` or a SHA-256 content hash.',
    ],
    edgeCases: [
      'Empty list `[]` or list with all identical items `[5, 5, 5, 5]`.',
      'Boolean and integer collision in Python: `True == 1` and `hash(True) == hash(1)`, so `[1, True]` treats `True` as a duplicate of `1`.',
      'Unhashable elements like nested lists or dicts raise `TypeError` unless converted to a hashable key.',
    ],
    followUps: [
      'How do you deduplicate near-duplicate text chunks in a billion-document LLM pretraining corpus (MinHash + LSH)?',
      'Why does `1 == True` cause subtle bugs in Python dicts and sets?',
      'How would you find duplicates in a stream too large to fit in RAM?',
    ],
    aiRelevance:
      'Order-preserving deduplication is essential after merging results from hybrid search (BM25 + dense vector retrieval) or multi-query RAG expansion, where rank order directly impacts LLM context quality.',
  },
  {
    id: 'cp-03-second-largest-missing-number',
    number: 3,
    title: 'Find Second-Largest Number & Missing Number in 0..N Array',
    category: 'Arrays & Lists',
    difficulty: 'Beginner',
    description:
      'Solve two single-pass O(1)-space array problems: (1) find the strictly second-largest distinct number in an unsorted array (returning `None` if fewer than 2 distinct values exist), and (2) given an array of `n` distinct integers drawn from `0..n`, find the single missing integer.',
    examples: [
      {
        input: 'second_largest([10, 20, 20, 4, 45, 45, 99])',
        output: '45',
        explanation: 'The largest is 99 and the strictly second-largest distinct value is 45.',
      },
      {
        input: 'missing_number([3, 0, 1])',
        output: '2',
        explanation: 'n = 3, range is [0, 1, 2, 3], and 2 is missing.',
      },
    ],
    hints: [
      'Track `first` and `second` in a single pass; be careful not to overwrite `second` when `x == first`.',
      'For missing number, compare Gauss sum `n * (n + 1) // 2` with `sum(nums)`—or XOR all indices `0..n` with all values in `nums`.',
      'The XOR trick avoids integer overflow in fixed-width integer languages like C++/Java.',
    ],
    bruteForce: {
      approach:
        'Sort the array to pick the second distinct element from the end, or check every integer `0..n` with membership search.',
      code: `def second_largest_bruteforce(nums: list[int]) -> int | None:
    unique_sorted = sorted(set(nums))
    return unique_sorted[-2] if len(unique_sorted) >= 2 else None


def missing_number_bruteforce(nums: list[int]) -> int:
    for candidate in range(len(nums) + 1):
        if candidate not in nums:  # O(n) per iteration -> O(n^2)
            return candidate
    raise ValueError("No missing number found")`,
      timeComplexity: 'O(n log n) for second_largest; O(n^2) for missing_number',
      spaceComplexity: 'O(n) for set/sort; O(1) for naive missing_number',
    },
    optimal: {
      approach:
        'Maintain two running maxima in a single linear scan for `second_largest`, and use bitwise XOR cancellation (`a ^ a == 0`) for `missing_number`.',
      code: `def second_largest(nums: list[int]) -> int | None:
    first: int | None = None
    second: int | None = None

    for x in nums:
        if first is None or x > first:
            second = first
            first = x
        elif x != first and (second is None or x > second):
            second = x

    return second


def missing_number(nums: list[int]) -> int:
    missing = len(nums)
    for idx, val in enumerate(nums):
        missing ^= idx ^ val
    return missing`,
      timeComplexity: 'O(n) single pass for both functions',
      spaceComplexity: 'O(1) auxiliary space',
    },
    alternativeApproaches: [
      'Gauss arithmetic formula: `n * (n + 1) // 2 - sum(nums)` (safe in Python thanks to arbitrary-precision integers).',
      'For top-k largest values when `k` is small, use a min-heap of size `k` (`heapq.nlargest`) in O(n log k) time.',
    ],
    edgeCases: [
      'Array with all equal elements `[7, 7, 7]` must return `None` for `second_largest`.',
      'Negative numbers `[-10, -2, -5]`—never initialize `first` and `second` to `0`!',
      'Missing number is `0` (e.g., `[1, 2, 3]`) or `n` (e.g., `[0, 1, 2]`).',
    ],
    followUps: [
      'What if TWO numbers are missing from `0..n`? How can you still solve it in O(n) time and O(1) space?',
      'How does Quickselect generalize finding the k-th largest element in O(n) average time?',
      'Why is initializing maxima to `None` or `-math.inf` safer than `0`?',
    ],
    aiRelevance:
      'Single-pass top-2 tracking is used directly in confidence-margin checks (top-1 logit minus top-2 logit) for hallucination detection, abstention routing, and greedy-vs-beam decoding heuristics.',
  },
  {
    id: 'cp-04-char-freq-first-unique',
    number: 4,
    title: 'Character Frequency Counter & First Non-Repeating Character',
    category: 'Dictionaries & Sets',
    difficulty: 'Beginner',
    description:
      'Build a character frequency counter without `collections.Counter`, then use it to return the index of the first non-repeating character in a string (or `-1` if every character repeats).',
    examples: [
      {
        input: 'first_unique_char("leetcode")',
        output: '0',
        explanation: '"l" appears only once and is at index 0.',
      },
      {
        input: 'first_unique_char("aabbcc")',
        output: '-1',
        explanation: 'Every character appears more than once.',
      },
      {
        input: 'char_frequency("attention")',
        output: '{"a": 1, "t": 3, "e": 1, "n": 2, "i": 1, "o": 1}',
      },
    ],
    hints: [
      'Two passes over the string is still O(n) time and keeps the logic clean.',
      'In the first pass, count occurrences in a dictionary; in the second pass, return the first index whose character count is 1.',
      'For lowercase ASCII only, a fixed 26-element array uses O(1) space.',
    ],
    bruteForce: {
      approach:
        'For each index `i`, scan the entire string to check if `s[i]` appears at any other index `j != i`.',
      code: `def first_unique_char_bruteforce(s: str) -> int:
    for i, ch in enumerate(s):
        if s.count(ch) == 1:  # s.count() scans O(n) per character -> O(n^2)
            return i
    return -1`,
      timeComplexity: 'O(n^2)',
      spaceComplexity: 'O(1)',
    },
    optimal: {
      approach:
        'Perform one pass to populate a hash map of character frequencies and a second pass to locate the earliest character with frequency 1.',
      code: `def char_frequency(s: str) -> dict[str, int]:
    freq: dict[str, int] = {}
    for ch in s:
        freq[ch] = freq.get(ch, 0) + 1
    return freq


def first_unique_char(s: str) -> int:
    freq = char_frequency(s)
    for idx, ch in enumerate(s):
        if freq[ch] == 1:
            return idx
    return -1`,
      timeComplexity: 'O(n) — two linear passes over the string',
      spaceComplexity: 'O(k) where k is the number of distinct characters (O(1) for fixed alphabet)',
    },
    alternativeApproaches: [
      'Store `first_index` in a dict (set to `-1` upon repeat) and iterate over the dict values in insertion order—useful when the string is huge and the alphabet is tiny.',
      'Use `collections.Counter(s)` in production code for C-accelerated counting.',
    ],
    edgeCases: [
      'Empty string `""` returns `-1`.',
      'Case sensitivity: clarify whether `"A"` and `"a"` are distinct characters.',
      'Spaces and Unicode symbols count as valid characters unless specified otherwise.',
    ],
    followUps: [
      'How would you find the first non-repeating character in a continuous stream of characters with O(1) query time (hash map + doubly linked list)?',
      'What is the difference between `dict.get(k, 0) + 1`, `defaultdict(int)`, and `Counter` in terms of performance?',
    ],
    aiRelevance:
      'Frequency maps power BPE (Byte-Pair Encoding) tokenizer training, TF-IDF / BM25 term statistics, and n-gram repetition penalties used to prevent LLM decoding loops.',
  },
  {
    id: 'cp-05-group-anagrams-sort-dict',
    number: 5,
    title: 'Group Anagrams & Sort Dictionary by Values',
    category: 'Dictionaries & Sets',
    difficulty: 'Beginner',
    description:
      'Implement: (1) `group_anagrams(words)` that clusters strings that are anagrams of one another, and (2) `sort_dict_by_value(scores, descending=True)` that sorts a dictionary by its numeric values with deterministic alphabetical tie-breaking on keys.',
    examples: [
      {
        input: 'group_anagrams(["eat", "tea", "tan", "ate", "nat", "bat"])',
        output: '[["eat", "tea", "ate"], ["tan", "nat"], ["bat"]]',
        explanation: 'Words sharing identical character counts are grouped together.',
      },
      {
        input: 'sort_dict_by_value({"bm25": 0.82, "dense": 0.91, "hybrid": 0.91})',
        output: '{"dense": 0.91, "hybrid": 0.91, "bm25": 0.82}',
        explanation: 'Sorted descending by score, with ties broken alphabetically by key.',
      },
    ],
    hints: [
      'Two strings are anagrams iff their sorted character tuples or 26-letter frequency tuples are identical.',
      'For lowercase English words, a 26-element count tuple avoids the O(k log k) sort per word.',
      'For multi-key sorting with mixed directions (descending value, ascending key), negate the numeric value in the key tuple: `(-val, key)`.',
    ],
    bruteForce: {
      approach:
        'Sort each word into a canonical string key `"".join(sorted(word))` and group in a `defaultdict(list)`.',
      code: `from collections import defaultdict


def group_anagrams_sorted_key(words: list[str]) -> list[list[str]]:
    groups: dict[str, list[str]] = defaultdict(list)
    for word in words:
        key = "".join(sorted(word))  # O(k log k) per word
        groups[key].append(word)
    return list(groups.values())`,
      timeComplexity: 'O(n * k log k) where n is number of words and k is max word length',
      spaceComplexity: 'O(n * k)',
    },
    optimal: {
      approach:
        'Map each lowercase ASCII word to a 26-count tuple signature in O(k) time, and sort dictionary items using a composite tuple key `(-v, k)` for deterministic tie-breaking.',
      code: `from collections import defaultdict


def group_anagrams(words: list[str]) -> list[list[str]]:
    groups: dict[tuple[int, ...], list[str]] = defaultdict(list)
    for word in words:
        counts = [0] * 26
        for ch in word:
            counts[ord(ch) - ord("a")] += 1
        groups[tuple(counts)].append(word)
    return list(groups.values())


def sort_dict_by_value(
    data: dict[str, float],
    descending: bool = True,
) -> dict[str, float]:
    items = sorted(
        data.items(),
        key=lambda kv: (-kv[1] if descending else kv[1], kv[0]),
    )
    return dict(items)`,
      timeComplexity: 'O(n * k) for group_anagrams; O(m log m) for sort_dict_by_value',
      spaceComplexity: 'O(n * k) for groups; O(m) for sorted dictionary',
    },
    alternativeApproaches: [
      'If words contain arbitrary Unicode characters, fall back to `tuple(sorted(word))` or `frozenset(Counter(word).items())`.',
      'For top-k dictionary entries only, use `heapq.nlargest(k, data.items(), key=lambda kv: kv[1])` in O(m log k).',
    ],
    edgeCases: [
      'Empty input list `[]` or empty strings `["", ""]` (empty strings group together).',
      'Uppercase or non-ASCII characters will fail `ord(ch) - ord("a")` unless handled with a sorted-tuple key.',
      'NaN values in float dictionaries break total ordering.',
    ],
    followUps: [
      'Why must dictionary keys be immutable (`tuple` instead of `list`)?',
      'How does Python Timsort guarantee stability, and how can stability be used for multi-key sorting?',
      'What happens to hash performance when many keys collide?',
    ],
    aiRelevance:
      'Canonical signature hashing is used for semantic cache key normalization, while deterministic score-and-tie-break sorting is used every time you rank retrieved RAG passages or reranker outputs.',
  },
  {
    id: 'cp-06-flatten-nested-list',
    number: 6,
    title: 'Flatten Arbitrarily Nested List',
    category: 'Recursion',
    difficulty: 'Intermediate',
    description:
      'Given an arbitrarily nested list of elements (e.g., `[1, [2, [3, 4], []], 5]`), write both a recursive generator and an iterative stack-based function that flatten all nested lists/tuples while NOT splitting strings or bytes into characters.',
    examples: [
      {
        input: 'flatten_iterative([1, [2, [3, 4], []], 5])',
        output: '[1, 2, 3, 4, 5]',
        explanation: 'All nesting levels are flattened and empty sublists are skipped.',
      },
      {
        input: 'list(flatten_recursive(["llm", ["rag", ("mcp", "eval")]]))',
        output: '["llm", "rag", "mcp", "eval"]',
        explanation: 'Strings are treated as atomic scalars rather than iterables to split.',
      },
    ],
    hints: [
      'In Python, `isinstance("abc", Iterable)` is `True`! Always exclude `(str, bytes)` when checking for nested iterables.',
      'Recursion hits `RecursionError` around depth ~1000 in CPython; an explicit stack handles arbitrary depth safely.',
      'When pushing a sublist onto a LIFO stack, push items in reverse order so they pop in original left-to-right order.',
    ],
    bruteForce: {
      approach:
        'Recursively build and concatenate sublists using `result += flatten(item)`—clean but allocates intermediate lists and fails on deep nesting.',
      code: `from collections.abc import Iterable


def flatten_recursive_concat(nested: Iterable) -> list:
    result = []
    for item in nested:
        if isinstance(item, Iterable) and not isinstance(item, (str, bytes)):
            result.extend(flatten_recursive_concat(item))
        else:
            result.append(item)
    return result`,
      timeComplexity: 'O(N) where N is total number of elements plus container nodes',
      spaceComplexity: 'O(D + N) where D is maximum nesting depth (call stack) and N is output size',
    },
    optimal: {
      approach:
        'Provide a lazy recursive generator using `yield from` for moderate depths and an iterative explicit-stack generator that avoids CPython recursion limits altogether.',
      code: `from collections.abc import Iterable, Iterator
from typing import Any


def flatten_recursive(nested: Iterable[Any]) -> Iterator[Any]:
    for item in nested:
        if isinstance(item, Iterable) and not isinstance(item, (str, bytes)):
            yield from flatten_recursive(item)
        else:
            yield item


def flatten_iterative(nested: Iterable[Any]) -> list[Any]:
    result: list[Any] = []
    stack: list[Any] = [iter(nested)]

    while stack:
        current_iter = stack[-1]
        try:
            item = next(current_iter)
        except StopIteration:
            stack.pop()
            continue

        if isinstance(item, Iterable) and not isinstance(item, (str, bytes)):
            stack.append(iter(item))
        else:
            result.append(item)

    return result`,
      timeComplexity: 'O(N) where N is total leaf elements + nested containers',
      spaceComplexity: 'O(D) auxiliary stack space (plus O(L) if materializing L leaf elements into a list)',
    },
    alternativeApproaches: [
      'If flattening only JSON arrays (`list`), check `isinstance(item, list)` instead of `Iterable` so dicts are kept intact as leaf records.',
      'Convert `flatten_iterative` into a lazy generator by replacing `result.append(item)` with `yield item`.',
    ],
    edgeCases: [
      'Empty nested containers: `[[], [[]], []]` must return `[]`.',
      'Strings and bytes inside lists must not cause infinite recursion (a 1-char string is still an `Iterable` of itself!).',
      'Deeply nested lists (depth > 1000) will crash naive recursion with `RecursionError`.',
      'Cyclic list references (`a = []; a.append(a)`) require tracking `id(obj)` in a `visiting` set.',
    ],
    followUps: [
      'Why does `isinstance("a", Iterable)` cause infinite recursion if you forget to exclude `str`?',
      'How would you detect and safely handle self-referential (cyclic) lists?',
      'How do you flatten a nested JSON dictionary into dot-separated keys (`"a.b.0.c"`)?',
    ],
    aiRelevance:
      'Flattening arbitrary nested structures is a daily task when normalizing deeply nested API responses, LangGraph state outputs, AST/Markdown parse trees, and multi-turn tool-call traces.',
  },
  {
    id: 'cp-07-two-sum',
    number: 7,
    title: 'Two Sum',
    category: 'Arrays & Lists',
    difficulty: 'Beginner',
    description:
      'Given an array of integers `nums` and an integer `target`, return the indices `[i, j]` of the two distinct elements such that `nums[i] + nums[j] == target`. Assume at most one valid solution exists, and return `None` if no pair sums to `target`.',
    examples: [
      {
        input: 'two_sum([2, 7, 11, 15], target=9)',
        output: '[0, 1]',
        explanation: 'nums[0] + nums[1] == 2 + 7 == 9.',
      },
      {
        input: 'two_sum([3, 3], target=6)',
        output: '[0, 1]',
        explanation: 'Duplicate values at different indices are valid, but the same index cannot be reused.',
      },
    ],
    hints: [
      'For each number `x`, you are looking for `complement = target - x`.',
      'Check if `complement` is already in a hash map BEFORE inserting `x` so you never pair an element with itself.',
      'If the input were already sorted, two converging pointers would solve it in O(1) extra space.',
    ],
    bruteForce: {
      approach:
        'Check every unordered pair `(i, j)` with `i < j` using nested loops.',
      code: `def two_sum_bruteforce(nums: list[int], target: int) -> list[int] | None:
    n = len(nums)
    for i in range(n):
        for j in range(i + 1, n):
            if nums[i] + nums[j] == target:
                return [i, j]
    return None`,
      timeComplexity: 'O(n^2)',
      spaceComplexity: 'O(1)',
    },
    optimal: {
      approach:
        'Single-pass hash map mapping each seen value to its index. For each element, look up `target - num` in O(1) average time before recording the current index.',
      code: `def two_sum(nums: list[int], target: int) -> list[int] | None:
    seen: dict[int, int] = {}
    for idx, num in enumerate(nums):
        complement = target - num
        if complement in seen:
            return [seen[complement], idx]
        seen[num] = idx
    return None`,
      timeComplexity: 'O(n) average time',
      spaceComplexity: 'O(n) for the hash map',
    },
    alternativeApproaches: [
      'Two-pointer approach on a sorted copy of `(value, original_index)` pairs: O(n log n) time, O(n) space (or O(1) extra space if already sorted and values only are needed).',
    ],
    edgeCases: [
      'Duplicate elements that form the target, e.g., `[3, 3]`, target `6`.',
      'Negative numbers and zero, e.g., `[-4, 0, 4]`, target `0`.',
      'Single element or empty list returns `None`.',
    ],
    followUps: [
      'How does Two Sum generalize to 3Sum and k-Sum without duplicate triplets?',
      'What if you must return ALL unique pairs of indices that sum to `target`?',
      'How would you solve Two Sum if the array is streaming and queries arrive dynamically (Two Sum Data Structure)?',
    ],
    aiRelevance:
      'Complement lookup via hash indexing is the exact mental model behind inverted indexes, exact-match prompt caches, and joining distributed feature tables in O(n) instead of O(n^2).',
  },
  {
    id: 'cp-08-longest-substring-no-repeat',
    number: 8,
    title: 'Longest Substring Without Repeating Characters',
    category: 'Strings',
    difficulty: 'Intermediate',
    description:
      'Given a string `s`, find the length (and substring itself) of the longest contiguous substring that contains no repeating characters.',
    examples: [
      {
        input: 'longest_unique_substring("abcabcbb")',
        output: '(3, "abc")',
        explanation: 'The longest substring without duplicates has length 3 ("abc").',
      },
      {
        input: 'longest_unique_substring("abba")',
        output: '(2, "ab")',
        explanation: 'Left pointer must never move backward when encountering a stale duplicate index.',
      },
    ],
    hints: [
      'Use a sliding window `[left, right]` that expands one character at a time.',
      'Store each character last-seen index in a dictionary so you can jump `left` directly past the previous duplicate.',
      'Always use `left = max(left, last_seen[ch] + 1)` so `left` never moves backward (critical on inputs like `"abba"`).',
    ],
    bruteForce: {
      approach:
        'Enumerate all starting positions `i` and expand `j` while tracking seen characters in a set.',
      code: `def longest_unique_bruteforce(s: str) -> int:
    best = 0
    n = len(s)
    for i in range(n):
        seen: set[str] = set()
        for j in range(i, n):
            if s[j] in seen:
                break
            seen.add(s[j])
            best = max(best, j - i + 1)
    return best`,
      timeComplexity: 'O(n^2) in the worst case (or O(n * min(n, alphabet)))',
      spaceComplexity: 'O(min(n, alphabet))',
    },
    optimal: {
      approach:
        'Maintain a sliding window `[left, right]` with a hash map `last_seen[ch] -> index`. On a repeat inside the active window, jump `left` to `last_seen[ch] + 1` in O(1).',
      code: `def longest_unique_substring(s: str) -> tuple[int, str]:
    last_seen: dict[str, int] = {}
    left = 0
    best_len = 0
    best_start = 0

    for right, ch in enumerate(s):
        if ch in last_seen and last_seen[ch] >= left:
            left = last_seen[ch] + 1
        last_seen[ch] = right

        window_len = right - left + 1
        if window_len > best_len:
            best_len = window_len
            best_start = left

    return best_len, s[best_start : best_start + best_len]`,
      timeComplexity: 'O(n) — each character is processed once',
      spaceComplexity: 'O(min(n, alphabet)) for `last_seen`',
    },
    alternativeApproaches: [
      'Shrink `left` one step at a time with a `set` until the duplicate is evicted (still O(n) total since each char enters and leaves the set once).',
    ],
    edgeCases: [
      'Empty string `""` returns `(0, "")`.',
      'All identical characters `"zzzz"` returns `(1, "z")`.',
      'Stale duplicate outside window (`"abba"`) where `last_seen["a"] == 0 < left == 2`.',
    ],
    followUps: [
      'How do you adapt this to "Longest Substring with At Most K Distinct Characters"?',
      'How would you solve "Minimum Window Substring" containing all characters of a target string `t`?',
    ],
    aiRelevance:
      'Sliding-window algorithms directly mirror sliding-window attention (Mistral/Longformer), token-budget context trimming, and streaming anomaly/repetition detection over LLM output tokens.',
  },
  {
    id: 'cp-09-binary-search-rotated',
    number: 9,
    title: 'Binary Search & Search in Rotated Sorted Array',
    category: 'Searching & Sorting',
    difficulty: 'Intermediate',
    description:
      'Implement: (1) standard iterative binary search returning the index of `target` (or `-1`), and (2) `search_rotated(nums, target)` that finds `target` in a strictly ascending array rotated at an unknown pivot in O(log n) time.',
    examples: [
      {
        input: 'binary_search([1, 3, 5, 7, 9], target=7)',
        output: '3',
      },
      {
        input: 'search_rotated([4, 5, 6, 7, 0, 1, 2], target=0)',
        output: '4',
        explanation: 'Even after rotation, at least one half around `mid` is strictly sorted.',
      },
      {
        input: 'search_rotated([4, 5, 6, 7, 0, 1, 2], target=3)',
        output: '-1',
      },
    ],
    hints: [
      'Use `mid = left + (right - left) // 2` as a universal overflow-safe habit.',
      'In a rotated sorted array with distinct elements, either `nums[left..mid]` is sorted (`nums[left] <= nums[mid]`) OR `nums[mid..right]` is sorted.',
      'Once you identify the sorted half, check if `target` lies inside its numeric range to decide which half to discard.',
    ],
    bruteForce: {
      approach: 'Linear scan over the array to find `target`.',
      code: `def search_linear(nums: list[int], target: int) -> int:
    for idx, val in enumerate(nums):
        if val == target:
            return idx
    return -1`,
      timeComplexity: 'O(n)',
      spaceComplexity: 'O(1)',
    },
    optimal: {
      approach:
        'Halve the search interval on every iteration. In the rotated variant, determine which half is sorted and check whether `target` falls within its bounds.',
      code: `def binary_search(nums: list[int], target: int) -> int:
    left, right = 0, len(nums) - 1
    while left <= right:
        mid = left + (right - left) // 2
        if nums[mid] == target:
            return mid
        if nums[mid] < target:
            left = mid + 1
        else:
            right = mid - 1
    return -1


def search_rotated(nums: list[int], target: int) -> int:
    left, right = 0, len(nums) - 1
    while left <= right:
        mid = left + (right - left) // 2
        if nums[mid] == target:
            return mid

        # Left half [left..mid] is sorted
        if nums[left] <= nums[mid]:
            if nums[left] <= target < nums[mid]:
                right = mid - 1
            else:
                left = mid + 1
        # Right half [mid..right] is sorted
        else:
            if nums[mid] < target <= nums[right]:
                left = mid + 1
            else:
                right = mid - 1

    return -1`,
      timeComplexity: 'O(log n)',
      spaceComplexity: 'O(1)',
    },
    alternativeApproaches: [
      'Two-pass binary search: first find the rotation pivot (index of minimum element), then run standard binary search on the appropriate partition.',
      'In Python standard library, use `bisect.bisect_left` for sorted sequences.',
    ],
    edgeCases: [
      'Empty array `[]` or single-element array `[1]`.',
      'Array rotated 0 times (already fully sorted).',
      'Target equals `nums[left]` or `nums[right]` (check `<=` boundary conditions carefully).',
      'Two-element rotated array `[3, 1]` searching for `1` (`nums[left] == nums[mid]`, so `<=` is mandatory!).',
    ],
    followUps: [
      'What changes if the rotated array can contain DUPLICATE values? Why does worst-case degrade to O(n)?',
      'How do you use binary search on the ANSWER space (e.g., finding the minimum batch size or minimum max-chunk-tokens to fit a latency SLA)?',
    ],
    aiRelevance:
      'Binary search over monotonic spaces is used to find optimal token-length truncation boundaries, calibrate classification thresholds, and tune batch sizes or quantization bitrates against latency SLAs.',
  },
  {
    id: 'cp-10-merge-sort-top-k-heap',
    number: 10,
    title: 'Merge Sort & Top-K Frequent Elements with Min-Heap',
    category: 'Searching & Sorting',
    difficulty: 'Intermediate',
    description:
      'Implement: (1) a stable O(n log n) `merge_sort(nums)` from scratch, and (2) `top_k_frequent(nums, k)` returning the `k` most frequent elements using a size-`k` min-heap in O(n log k) time.',
    examples: [
      {
        input: 'merge_sort([38, 27, 43, 3, 9, 82, 10])',
        output: '[3, 9, 10, 27, 38, 43, 82]',
      },
      {
        input: 'top_k_frequent([1, 1, 1, 2, 2, 3], k=2)',
        output: '[1, 2]',
        explanation: '1 appears 3 times and 2 appears 2 times.',
      },
    ],
    hints: [
      'In merge sort, always use `<=` when comparing `left[i]` and `right[j]` to preserve stability.',
      'For top-k frequent, pushing `(count, value)` into a min-heap and popping whenever `len(heap) > k` keeps only the `k` largest frequencies.',
      'You can beat O(n log k) and achieve O(n) time using bucket sort indexed by frequency (since max frequency <= n).',
    ],
    bruteForce: {
      approach:
        'Count frequencies and sort all unique elements by count descending in O(u log u) time.',
      code: `from collections import Counter


def top_k_frequent_sort(nums: list[int], k: int) -> list[int]:
    counts = Counter(nums)
    return [val for val, _ in sorted(counts.items(), key=lambda x: -x[1])[:k]]`,
      timeComplexity: 'O(n + u log u) where u is number of unique elements',
      spaceComplexity: 'O(u)',
    },
    optimal: {
      approach:
        'Divide-and-conquer stable merge sort in O(n log n), and a bounded size-k min-heap (`heapq`) for streaming-friendly O(n log k) top-k selection.',
      code: `import heapq
from collections import Counter


def merge_sort(nums: list[int]) -> list[int]:
    if len(nums) <= 1:
        return nums[:]

    mid = len(nums) // 2
    left = merge_sort(nums[:mid])
    right = merge_sort(nums[mid:])
    return _merge(left, right)


def _merge(left: list[int], right: list[int]) -> list[int]:
    merged: list[int] = []
    i = j = 0
    while i < len(left) and j < len(right):
        if left[i] <= right[j]:  # <= preserves stability
            merged.append(left[i])
            i += 1
        else:
            merged.append(right[j])
            j += 1
    merged.extend(left[i:])
    merged.extend(right[j:])
    return merged


def top_k_frequent(nums: list[int], k: int) -> list[int]:
    if k <= 0:
        return []
    counts = Counter(nums)
    min_heap: list[tuple[int, int]] = []

    for num, freq in counts.items():
        if len(min_heap) < k:
            heapq.heappush(min_heap, (freq, num))
        elif freq > min_heap[0][0]:
            heapq.heapreplace(min_heap, (freq, num))

    # Return sorted from highest frequency to lowest
    return [num for _, num in sorted(min_heap, key=lambda x: -x[0])]`,
      timeComplexity: 'O(n log n) for merge_sort; O(n + u log k) for top_k_frequent',
      spaceComplexity: 'O(n) for merge_sort; O(u + k) for top_k_frequent',
    },
    alternativeApproaches: [
      'Bucket sort by frequency (`buckets[freq].append(num)`) gives O(n) time and O(n) space for `top_k_frequent`.',
      'Quickselect on unique `(freq, num)` pairs gives O(u) average time.',
    ],
    edgeCases: [
      '`k == 0` or `k >= len(unique_elements)`.',
      'Ties in frequency when values are non-comparable objects (store `(freq, tie_breaker, obj)` in the heap).',
      'Already sorted or reverse-sorted inputs—merge sort stays strictly O(n log n), unlike naive quicksort.',
    ],
    followUps: [
      'Why does `heapreplace` outperform `heappush` followed by `heappop`?',
      'How does external k-way merge sort work when sorting a 500GB dataset on disk?',
      'How do you maintain Top-K nearest neighbors in HNSW or brute-force vector search?',
    ],
    aiRelevance:
      'Bounded size-k heaps are the exact data structure inside top-k vector retrieval, beam search decoding (maintaining the top-B hypotheses at every token step), and distributed RAG shard merging.',
  },
  {
    id: 'cp-11-valid-parentheses-min-stack',
    number: 11,
    title: 'Valid Parentheses & Min Stack',
    category: 'Stacks & Queues',
    difficulty: 'Intermediate',
    description:
      'Implement two classic stack problems: (1) `is_valid_brackets(s)` verifying balanced `()`, `{}`, and `[]` delimiters, and (2) a `MinStack` class supporting `push`, `pop`, `top`, and `get_min` all in O(1) time.',
    examples: [
      {
        input: 'is_valid_brackets("{[()]}")',
        output: 'True',
      },
      {
        input: 'is_valid_brackets("([)]")',
        output: 'False',
        explanation: 'Closing bracket `)` does not match the most recently opened `[`.',
      },
      {
        input: 'ms = MinStack(); ms.push(-2); ms.push(0); ms.push(-3); ms.get_min(); ms.pop(); ms.get_min()',
        output: '-3 then -2',
      },
    ],
    hints: [
      'Map each closing bracket to its matching opening bracket in a dictionary for clean lookup.',
      'For `MinStack`, store a parallel stack of running minimums (or push `(val, current_min)` tuples).',
      'Remember to check `not stack` before popping on a closing bracket AND at the end of the string.',
    ],
    bruteForce: {
      approach:
        'For `MinStack`, scan the entire stack with `min(self._stack)` on every `get_min()` call—O(n) per query.',
      code: `class NaiveMinStack:
    def __init__(self) -> None:
        self._stack: list[int] = []

    def push(self, val: int) -> None:
        self._stack.append(val)

    def pop(self) -> int:
        return self._stack.pop()

    def top(self) -> int:
        return self._stack[-1]

    def get_min(self) -> int:
        return min(self._stack)  # O(n) scan`,
      timeComplexity: 'O(n) for `get_min()`, O(1) for others',
      spaceComplexity: 'O(n)',
    },
    optimal: {
      approach:
        'Use a LIFO stack with a closing-to-opening lookup map for bracket validation, and maintain a synchronized `min_stack` (pushing only when `val <= current_min`) for O(1) `MinStack`.',
      code: `def is_valid_brackets(s: str) -> bool:
    pairs = {")": "(", "]": "[", "}": "{"}
    openers = set(pairs.values())
    stack: list[str] = []

    for ch in s:
        if ch in openers:
            stack.append(ch)
        elif ch in pairs:
            if not stack or stack.pop() != pairs[ch]:
                return False
    return not stack


class MinStack:
    def __init__(self) -> None:
        self._stack: list[int] = []
        self._mins: list[int] = []

    def push(self, val: int) -> None:
        self._stack.append(val)
        if not self._mins or val <= self._mins[-1]:
            self._mins.append(val)

    def pop(self) -> int:
        if not self._stack:
            raise IndexError("pop from empty MinStack")
        val = self._stack.pop()
        if val == self._mins[-1]:
            self._mins.pop()
        return val

    def top(self) -> int:
        if not self._stack:
            raise IndexError("top from empty MinStack")
        return self._stack[-1]

    def get_min(self) -> int:
        if not self._mins:
            raise IndexError("get_min from empty MinStack")
        return self._mins[-1]`,
      timeComplexity: 'O(n) for `is_valid_brackets`; O(1) for every `MinStack` operation',
      spaceComplexity: 'O(n) worst-case space for both',
    },
    alternativeApproaches: [
      'Store `(val, current_min)` tuples in a single list for simpler pop logic at slightly higher memory cost.',
      'Space-optimized `MinStack` can store `(val, count)` pairs on `_mins` when many duplicates of the minimum are pushed.',
    ],
    edgeCases: [
      'String starting with a closing bracket `"]"` or having leftover openers `"((("`.',
      'Duplicate minimum values pushed to `MinStack` (must use `<=`, not `<`, so popping one copy does not erase the minimum).',
      'Calling `pop()`, `top()`, or `get_min()` on an empty stack should raise a clear exception.',
    ],
    followUps: [
      'How would you repair truncated JSON streamed from an LLM by auto-closing open braces/brackets using a stack?',
      'How do you implement a Queue with O(1) amortized `get_min()` (Monotonic Deque)?',
    ],
    aiRelevance:
      'Stack-based delimiter tracking is the backbone of streaming JSON parsers (closing partial tool-call JSON payloads mid-stream), structured output constrained decoding, and code-block extraction from Markdown LLM responses.',
  },
  {
    id: 'cp-12-reverse-linked-list-cycle',
    number: 12,
    title: 'Reverse Linked List & Detect Cycle',
    category: 'Linked Lists',
    difficulty: 'Intermediate',
    description:
      'Given a singly linked list `ListNode(val, next)`, implement: (1) iterative in-place reversal `reverse_list(head)`, and (2) `detect_cycle_entry(head)` using Floyd Tortoise-and-Hare algorithm to detect whether a cycle exists and return the exact node where the cycle begins (or `None`).',
    examples: [
      {
        input: 'reverse_list(1 -> 2 -> 3 -> None)',
        output: '3 -> 2 -> 1 -> None',
      },
      {
        input: 'detect_cycle_entry(3 -> 2 -> 0 -> -4 -> [back to node 2])',
        output: 'Node(2)',
        explanation: 'Fast and slow pointers meet inside the cycle; resetting one pointer to `head` and advancing both by 1 finds the cycle entry.',
      },
    ],
    hints: [
      'For reversal, keep three pointers: `prev`, `curr`, and `nxt = curr.next` before rewiring `curr.next = prev`.',
      'For cycle detection, advance `slow` by 1 and `fast` by 2; if they meet, a cycle exists.',
      'Math proof for cycle entry: if distance from head to entry is `L` and entry to meeting point is `x`, then `L` equals the remaining distance around the cycle modulo cycle length `C`.',
    ],
    bruteForce: {
      approach:
        'Store visited node object references in a `set` to detect the first repeated node—O(n) time and O(n) space.',
      code: `class ListNode:
    def __init__(self, val: int = 0, nxt: "ListNode | None" = None) -> None:
        self.val = val
        self.next = nxt


def detect_cycle_hashset(head: ListNode | None) -> ListNode | None:
    visited: set[ListNode] = set()
    curr = head
    while curr is not None:
        if curr in visited:
            return curr
        visited.add(curr)
        curr = curr.next
    return None`,
      timeComplexity: 'O(n)',
      spaceComplexity: 'O(n) for the visited set',
    },
    optimal: {
      approach:
        'Iterative three-pointer in-place reversal and Floyd two-phase Tortoise-and-Hare cycle detection, both using O(1) extra memory.',
      code: `from __future__ import annotations


class ListNode:
    def __init__(self, val: int = 0, nxt: ListNode | None = None) -> None:
        self.val = val
        self.next = nxt


def reverse_list(head: ListNode | None) -> ListNode | None:
    prev: ListNode | None = None
    curr = head
    while curr is not None:
        nxt = curr.next
        curr.next = prev
        prev = curr
        curr = nxt
    return prev


def detect_cycle_entry(head: ListNode | None) -> ListNode | None:
    slow = fast = head
    while fast is not None and fast.next is not None:
        slow = slow.next  # type: ignore[union-attr]
        fast = fast.next.next
        if slow is fast:
            entry = head
            while entry is not slow:
                entry = entry.next  # type: ignore[union-attr]
                slow = slow.next  # type: ignore[union-attr]
            return entry
    return None`,
      timeComplexity: 'O(n) for both operations',
      spaceComplexity: 'O(1) auxiliary space',
    },
    alternativeApproaches: [
      'Recursive linked-list reversal is concise (5 lines) but uses O(n) call-stack space and hits Python recursion limits on lists > 1000 nodes.',
    ],
    edgeCases: [
      'Empty list (`head is None`) or single-node list without cycle.',
      'Single-node self-loop (`node.next = node`)—must return `node`.',
      'Always compare nodes by identity (`is`) rather than value (`==`) since distinct nodes may share the same `val`.',
    ],
    followUps: [
      'How do you reverse only a sublist between positions `left` and `right` in one pass?',
      'How do you find the length of the detected cycle once `slow is fast`?',
      'Why is Floyd algorithm also used to solve "Find the Duplicate Number" in an immutable read-only array?',
    ],
    aiRelevance:
      'Pointer manipulation and cycle detection appear in doubly linked LRU caches, conversation history chains, and loop-detection guards in autonomous agent state transitions.',
  },
  {
    id: 'cp-13-binary-tree-bfs-lca',
    number: 13,
    title: 'Binary Tree Level-Order Traversal & Lowest Common Ancestor',
    category: 'Trees & Graphs',
    difficulty: 'Intermediate',
    description:
      'Given a binary tree `TreeNode(val, left, right)`, implement: (1) `level_order(root)` returning node values grouped level by level using BFS, and (2) `lowest_common_ancestor(root, p, q)` returning the deepest node that has both `p` and `q` as descendants.',
    examples: [
      {
        input: 'level_order(Tree[3, 9, 20, None, None, 15, 7])',
        output: '[[3], [9, 20], [15, 7]]',
      },
      {
        input: 'lowest_common_ancestor(root=3, p=Node(5), q=Node(1))',
        output: 'Node(3)',
        explanation: '5 is in the left subtree and 1 is in the right subtree, so root 3 is their LCA.',
      },
    ],
    hints: [
      'Use `collections.deque` for O(1) `popleft()` in BFS and snapshot `level_size = len(queue)` before iterating each level.',
      'For LCA, post-order DFS bubbles up whichever target is found in each subtree; if both `left` and `right` are non-None, the current node is the split point (LCA).',
      'If `root` itself is `p` or `q`, return `root` immediately—a node is allowed to be a descendant of itself.',
    ],
    bruteForce: {
      approach:
        'Find the full root-to-node path for `p` and for `q`, then compare both paths from the root until they diverge.',
      code: `def find_path(root: "TreeNode | None", target: "TreeNode", path: list) -> bool:
    if root is None:
        return False
    path.append(root)
    if root is target:
        return True
    if find_path(root.left, target, path) or find_path(root.right, target, path):
        return True
    path.pop()
    return False`,
      timeComplexity: 'O(n) with two traversals',
      spaceComplexity: 'O(h) for two path lists plus recursion stack',
    },
    optimal: {
      approach:
        'Queue-based BFS with level boundary tracking for level-order traversal, and single-pass post-order DFS for Lowest Common Ancestor.',
      code: `from __future__ import annotations
from collections import deque


class TreeNode:
    def __init__(
        self,
        val: int,
        left: TreeNode | None = None,
        right: TreeNode | None = None,
    ) -> None:
        self.val = val
        self.left = left
        self.right = right


def level_order(root: TreeNode | None) -> list[list[int]]:
    if root is None:
        return []
    result: list[list[int]] = []
    queue: deque[TreeNode] = deque([root])

    while queue:
        level_size = len(queue)
        level: list[int] = []
        for _ in range(level_size):
            node = queue.popleft()
            level.append(node.val)
            if node.left is not None:
                queue.append(node.left)
            if node.right is not None:
                queue.append(node.right)
        result.append(level)

    return result


def lowest_common_ancestor(
    root: TreeNode | None,
    p: TreeNode,
    q: TreeNode,
) -> TreeNode | None:
    if root is None or root is p or root is q:
        return root

    left = lowest_common_ancestor(root.left, p, q)
    right = lowest_common_ancestor(root.right, p, q)

    if left is not None and right is not None:
        return root
    return left if left is not None else right`,
      timeComplexity: 'O(n) for both functions',
      spaceComplexity: 'O(w) for BFS (max tree width w <= n/2); O(h) for LCA recursion stack (h = tree height)',
    },
    alternativeApproaches: [
      'If the tree is a Binary Search Tree (BST), LCA takes O(h) time and O(1) iterative space by steering left/right using value comparisons.',
      'If `p` or `q` might NOT exist in the tree, track a boolean `found` count alongside the return value so you do not return a false positive.',
    ],
    edgeCases: [
      'Empty tree (`root is None`) returns `[]` for BFS and `None` for LCA.',
      'Skewed tree (degenerate linked list) has height `h = n`, risking stack overflow if `n > 1000`.',
      'One target node is an ancestor of the other (`p` is parent of `q`).',
    ],
    followUps: [
      'How do you perform zigzag (alternating left-to-right / right-to-left) level-order traversal?',
      'How does RAPTOR (Recursive Abstractive Processing for Tree-Organized Retrieval) use hierarchical trees for long-document RAG?',
    ],
    aiRelevance:
      'Tree traversals and hierarchical summarization directly power RAPTOR RAG trees, Tree-of-Thoughts (ToT) BFS/DFS search over reasoning branches, and AST-based code chunkers.',
  },
  {
    id: 'cp-14-topological-sort-dag-cycle',
    number: 14,
    title: 'Course Schedule Topological Sort / DAG Cycle Detection',
    category: 'Trees & Graphs',
    difficulty: 'Advanced',
    description:
      'Given `num_tasks` labeled `0..num_tasks-1` and directed dependency pairs `(task, prereq)` meaning `prereq` must finish before `task`, return a valid execution order (topological sort) or raise a `ValueError` if a cyclic dependency exists.',
    examples: [
      {
        input: 'resolve_dag(4, [(1, 0), (2, 0), (3, 1), (3, 2)])',
        output: '[0, 1, 2, 3]',
        explanation: 'Task 0 runs first, then 1 and 2 (can run in parallel), then 3.',
      },
      {
        input: 'resolve_dag(2, [(1, 0), (0, 1)])',
        output: 'Raises ValueError("Cycle detected in task DAG")',
        explanation: '0 depends on 1 and 1 depends on 0, making execution impossible.',
      },
    ],
    hints: [
      'Kahn algorithm (BFS) tracks each node in-degree (number of unmet prerequisites).',
      'Push all nodes with `in_degree == 0` into a queue; pop one, append to `order`, and decrement in-degrees of its dependents.',
      'If `len(order) < num_tasks` when the queue empties, at least one cycle exists among the remaining nodes.',
    ],
    bruteForce: {
      approach:
        'Repeatedly scan all unscheduled nodes to find one whose prerequisites are all satisfied—O(V^2 + E) time.',
      code: `def resolve_dag_bruteforce(num_tasks: int, deps: list[tuple[int, int]]) -> list[int]:
    prereqs: dict[int, set[int]] = {i: set() for i in range(num_tasks)}
    for task, pre in deps:
        prereqs[task].add(pre)

    order: list[int] = []
    done: set[int] = set()
    while len(order) < num_tasks:
        progressed = False
        for task in range(num_tasks):
            if task not in done and prereqs[task].issubset(done):
                order.append(task)
                done.add(task)
                progressed = True
        if not progressed:
            raise ValueError("Cycle detected in task DAG")
    return order`,
      timeComplexity: 'O(V^2 + E)',
      spaceComplexity: 'O(V + E)',
    },
    optimal: {
      approach:
        'Kahn BFS topological sort with adjacency list and in-degree array. Also naturally exposes parallelizable execution waves (levels) for concurrent agent steps.',
      code: `from collections import defaultdict, deque


def resolve_dag(num_tasks: int, deps: list[tuple[int, int]]) -> list[int]:
    graph: dict[int, list[int]] = defaultdict(list)
    in_degree = [0] * num_tasks

    for task, prereq in deps:
        graph[prereq].append(task)
        in_degree[task] += 1

    queue: deque[int] = deque(i for i in range(num_tasks) if in_degree[i] == 0)
    order: list[int] = []

    while queue:
        node = queue.popleft()
        order.append(node)
        for dependent in graph[node]:
            in_degree[dependent] -= 1
            if in_degree[dependent] == 0:
                queue.append(dependent)

    if len(order) != num_tasks:
        raise ValueError("Cycle detected in task DAG")
    return order


def parallel_execution_waves(
    num_tasks: int,
    deps: list[tuple[int, int]],
) -> list[list[int]]:
    """Groups independent tasks into concurrent execution waves."""
    graph: dict[int, list[int]] = defaultdict(list)
    in_degree = [0] * num_tasks
    for task, prereq in deps:
        graph[prereq].append(task)
        in_degree[task] += 1

    queue: deque[int] = deque(i for i in range(num_tasks) if in_degree[i] == 0)
    waves: list[list[int]] = []
    scheduled = 0

    while queue:
        wave = [queue.popleft() for _ in range(len(queue))]
        waves.append(wave)
        scheduled += len(wave)
        for node in wave:
            for dependent in graph[node]:
                in_degree[dependent] -= 1
                if in_degree[dependent] == 0:
                    queue.append(dependent)

    if scheduled != num_tasks:
        raise ValueError("Cycle detected in task DAG")
    return waves`,
      timeComplexity: 'O(V + E) where V = num_tasks and E = len(deps)',
      spaceComplexity: 'O(V + E) for the adjacency list and in-degree array',
    },
    alternativeApproaches: [
      '3-color DFS (`0 = unvisited`, `1 = visiting / on stack`, `2 = visited`) detects back-edges (cycles) and emits reverse post-order.',
      'Use a min-heap (`heapq`) instead of `deque` if you need the lexicographically smallest valid topological order.',
    ],
    edgeCases: [
      'Disconnected components or tasks with zero dependencies.',
      'Self-loop `(0, 0)` must trigger cycle detection.',
      'Duplicate edges `[(1, 0), (1, 0)]`—still handled accurately because `in_degree` matches edge multiplicity, or deduplicate edges first.',
    ],
    followUps: [
      'How do you return the actual cycle path (e.g., `A -> B -> C -> A`) for debugging when validation fails?',
      'In LangGraph, why are cycles sometimes INTENTIONAL (e.g., Planner -> Executor -> Critique -> Planner) and how do you bound them safely (`recursion_limit`)?',
    ],
    aiRelevance:
      'DAG compilation, cycle validation, and parallel wave scheduling are the exact engine inside LangGraph workflows, Airflow/Prefect RAG ingestion pipelines, and multi-agent task planners (e.g., Plan-and-Execute / LLMCompiler).',
  },
  {
    id: 'cp-15-word-break-edit-distance',
    number: 15,
    title: 'Word Break & Edit Distance (Levenshtein DP)',
    category: 'Dynamic Programming',
    difficulty: 'Advanced',
    description:
      'Solve two core NLP dynamic programming problems: (1) `word_break(s, word_dict)` returning `True` if `s` can be segmented into a sequence of dictionary words, and (2) `edit_distance(word1, word2)` returning the minimum number of insertions, deletions, or substitutions to transform `word1` into `word2`.',
    examples: [
      {
        input: 'word_break("langchainagent", ["lang", "chain", "agent"])',
        output: 'True',
        explanation: '"langchainagent" segments as "lang" + "chain" + "agent".',
      },
      {
        input: 'edit_distance("kitten", "sitting")',
        output: '3',
        explanation: 'kitten -> sitten (replace k->s) -> sittin (replace e->i) -> sitting (insert g).',
      },
    ],
    hints: [
      'For `word_break`, let `dp[i]` mean `s[:i]` is segmentable. Transition: `dp[i] = any(dp[j] and s[j:i] in word_set for j in range(max(0, i - max_word_len), i))`.',
      'For `edit_distance`, `dp[i][j]` is the min edits between `word1[:i]` and `word2[:j]`.',
      'Notice row `i` of `edit_distance` only depends on row `i - 1`, so space can be compressed from O(m * n) to O(min(m, n)).',
    ],
    bruteForce: {
      approach:
        'Plain recursion without memoization tries all split points or all 3 edit branches at every index, leading to exponential time.',
      code: `def edit_distance_recursive(a: str, b: str) -> int:
    if not a:
        return len(b)
    if not b:
        return len(a)
    if a[0] == b[0]:
        return edit_distance_recursive(a[1:], b[1:])
    return 1 + min(
        edit_distance_recursive(a[1:], b),      # delete
        edit_distance_recursive(a, b[1:]),      # insert
        edit_distance_recursive(a[1:], b[1:]),  # replace
    )`,
      timeComplexity: 'O(3^(m + n)) exponential without memoization',
      spaceComplexity: 'O(m + n) recursion stack',
    },
    optimal: {
      approach:
        'Bottom-up 1D DP with max-word-length pruning for `word_break`, and space-optimized 1D rolling-row DP for Levenshtein `edit_distance`.',
      code: `def word_break(s: str, word_dict: list[str]) -> bool:
    word_set = set(word_dict)
    if not word_set:
        return len(s) == 0
    max_len = max(len(w) for w in word_set)
    n = len(s)
    dp = [False] * (n + 1)
    dp[0] = True

    for i in range(1, n + 1):
        start = max(0, i - max_len)
        for j in range(start, i):
            if dp[j] and s[j:i] in word_set:
                dp[i] = True
                break
    return dp[n]


def edit_distance(word1: str, word2: str) -> int:
    # Ensure word2 is the shorter string for O(min(m, n)) space
    if len(word1) < len(word2):
        word1, word2 = word2, word1

    n = len(word2)
    prev = list(range(n + 1))

    for i, ch1 in enumerate(word1, start=1):
        curr = [i] + [0] * n
        for j, ch2 in enumerate(word2, start=1):
            if ch1 == ch2:
                curr[j] = prev[j - 1]
            else:
                curr[j] = 1 + min(
                    prev[j],      # delete ch1
                    curr[j - 1],  # insert ch2
                    prev[j - 1],  # replace ch1 with ch2
                )
        prev = curr

    return prev[n]`,
      timeComplexity: 'O(n * L^2) for word_break (L = max word length); O(m * n) for edit_distance',
      spaceComplexity: 'O(n + |dict|) for word_break; O(min(m, n)) for edit_distance',
    },
    alternativeApproaches: [
      'A Trie over `word_dict` eliminates substring slicing `s[j:i]` in `word_break`, improving time to O(n * L).',
      'Top-down recursion with `@functools.lru_cache(None)` is often quicker to write cleanly under interview time pressure.',
    ],
    edgeCases: [
      'Empty string `""` in either function (`edit_distance("", "abc") == 3`).',
      'Identical strings (`edit_distance("llm", "llm") == 0`).',
      'Overlapping dictionary prefixes like `["a", "aa", "aaa"]` with `"aaaaab"` (worst-case backtracking without DP).',
    ],
    followUps: [
      'How do you reconstruct the actual sequence of edits (diff) or all valid word-break segmentations?',
      'How does Viterbi dynamic programming power Unigram Language Model tokenization (SentencePiece)?',
    ],
    aiRelevance:
      'Dynamic programming over strings underlies Unigram/WordPiece tokenization, fuzzy entity matching, ASR Word Error Rate (WER) evaluation, and fuzzy tool-name correction when LLMs slightly misspell function names.',
  },
  {
    id: 'cp-16-retry-timing-decorator',
    number: 16,
    title: 'Custom Retry & Timing Decorator with Exponential Backoff',
    category: 'OOP & Design',
    difficulty: 'Intermediate',
    description:
      'Design a production-grade parameterized Python decorator `@retry_with_backoff(max_attempts=3, base_delay=0.5, jitter=True, retry_on=(TimeoutError, ConnectionError))` that retries transient exceptions with capped exponential backoff and full jitter, preserves function metadata (`functools.wraps`), and logs total execution latency.',
    examples: [
      {
        input: 'Decorated function fails twice with TimeoutError and succeeds on attempt 3',
        output: 'Returns success payload after ~0.5s and ~1.0s jittered sleeps, preserving `__name__` and `__doc__`.',
      },
      {
        input: 'Decorated function raises ValueError (non-retryable)',
        output: 'Re-raises ValueError immediately on attempt 1 without sleeping.',
      },
    ],
    hints: [
      'A decorator that takes arguments requires three nested levels: factory -> decorator -> wrapper.',
      'Always use `@functools.wraps(fn)` so `__name__`, `__doc__`, and type annotations are preserved (critical for FastAPI and OpenAI tool schemas).',
      'Use `time.perf_counter()` for elapsed timing (monotonic, high-resolution), not `time.time()`.',
    ],
    optimal: {
      approach:
        'Implement a clean parameterized decorator supporting both sync and async callables (via `inspect.iscoroutinefunction`), capped exponential backoff with full jitter (`random.uniform(0, delay)`), and injectable sleep/logger hooks for deterministic unit testing.',
      code: `import asyncio
import functools
import inspect
import logging
import random
import time
from typing import Any, Callable, TypeVar

F = TypeVar("F", bound=Callable[..., Any])
logger = logging.getLogger(__name__)


def retry_with_backoff(
    max_attempts: int = 3,
    base_delay: float = 0.5,
    max_delay: float = 30.0,
    jitter: bool = True,
    retry_on: tuple[type[BaseException], ...] = (TimeoutError, ConnectionError),
) -> Callable[[F], F]:
    if max_attempts < 1:
        raise ValueError("max_attempts must be >= 1")

    def _compute_delay(attempt: int) -> float:
        exp_delay = min(max_delay, base_delay * (2 ** (attempt - 1)))
        return random.uniform(0, exp_delay) if jitter else exp_delay

    def decorator(fn: F) -> F:
        if inspect.iscoroutinefunction(fn):
            @functools.wraps(fn)
            async def async_wrapper(*args: Any, **kwargs: Any) -> Any:
                start = time.perf_counter()
                for attempt in range(1, max_attempts + 1):
                    try:
                        return await fn(*args, **kwargs)
                    except retry_on as exc:
                        if attempt == max_attempts:
                            raise
                        delay = _compute_delay(attempt)
                        logger.warning(
                            "%s failed (attempt %d/%d): %s; retrying in %.2fs",
                            fn.__name__, attempt, max_attempts, exc, delay,
                        )
                        await asyncio.sleep(delay)
                    finally:
                        elapsed_ms = (time.perf_counter() - start) * 1000
                        logger.debug("%s elapsed: %.1fms", fn.__name__, elapsed_ms)
            return async_wrapper  # type: ignore[return-value]

        @functools.wraps(fn)
        def sync_wrapper(*args: Any, **kwargs: Any) -> Any:
            start = time.perf_counter()
            for attempt in range(1, max_attempts + 1):
                try:
                    return fn(*args, **kwargs)
                except retry_on as exc:
                    if attempt == max_attempts:
                        raise
                    delay = _compute_delay(attempt)
                    logger.warning(
                        "%s failed (attempt %d/%d): %s; retrying in %.2fs",
                        fn.__name__, attempt, max_attempts, exc, delay,
                    )
                    time.sleep(delay)
                finally:
                    elapsed_ms = (time.perf_counter() - start) * 1000
                    logger.debug("%s elapsed: %.1fms", fn.__name__, elapsed_ms)
        return sync_wrapper  # type: ignore[return-value]

    return decorator`,
      timeComplexity: 'O(max_attempts) wrapper overhead',
      spaceComplexity: 'O(1)',
    },
    alternativeApproaches: [
      'In production code, libraries like `tenacity` provide battle-tested retry policies, `Retry-After` header parsing, and circuit-breaker hooks.',
      'Implement as a class-based decorator (`__call__`) if you want to expose retry statistics (e.g., `fn.retry_count`) on the decorated object.',
    ],
    edgeCases: [
      'Non-retryable errors (like HTTP 400 Bad Request or 401 Unauthorized) must NOT be retried.',
      'Without jitter, synchronized retries across 500 workers create a "thundering herd" that re-crashes the LLM API.',
      'Using `time.sleep` inside an `async def` function blocks the entire asyncio event loop—always branch to `await asyncio.sleep`.',
    ],
    followUps: [
      'Why does AWS recommend "full jitter" (`uniform(0, cap)`) over fixed exponential backoff?',
      'How would you honor an LLM provider `Retry-After` HTTP header inside this decorator?',
      'When should a retry policy be paired with a Circuit Breaker?',
    ],
    aiRelevance:
      'Every production LLM client, embedding indexer, and vector DB writer must gracefully survive HTTP 429 rate limits and 503 transient spikes without cascading failures or blocking the async event loop.',
  },
  {
    id: 'cp-17-lru-cache',
    number: 17,
    title: 'Implement an LRU Cache (O(1) get & put)',
    category: 'OOP & Design',
    difficulty: 'Advanced',
    description:
      'Design and implement a Least Recently Used (LRU) cache supporting `get(key)` and `put(key, value)` in strict O(1) time complexity without using `collections.OrderedDict` or `functools.lru_cache`. When capacity is exceeded, evict the least recently accessed key.',
    examples: [
      {
        input: 'cache = LRUCache(2); put(1,1); put(2,2); get(1) -> 1; put(3,3) [evicts 2]; get(2) -> -1',
        output: '1 then -1',
        explanation: 'Accessing key 1 marks it most-recent, so key 2 becomes LRU and is evicted when key 3 is inserted.',
      },
    ],
    hints: [
      'A hash map gives O(1) key lookup, while a doubly linked list gives O(1) node removal and O(1) insertion at the head/tail.',
      'Use dummy `head` and `tail` sentinel nodes so you never write `if node.prev is None` null-check boilerplate.',
      'Each node MUST store its `key` as well as `value` so that when evicting the tail node you can delete its entry from the hash map in O(1).',
    ],
    bruteForce: {
      approach:
        'Store entries in a list of `(key, value)` pairs and scan/shift on every access—O(n) per operation.',
      code: `class NaiveLRUCache:
    def __init__(self, capacity: int) -> None:
        self.capacity = capacity
        self.items: list[tuple[int, int]] = []

    def get(self, key: int) -> int:
        for i, (k, v) in enumerate(self.items):
            if k == key:
                self.items.append(self.items.pop(i))  # O(n)
                return v
        return -1`,
      timeComplexity: 'O(n) per `get` and `put`',
      spaceComplexity: 'O(capacity)',
    },
    optimal: {
      approach:
        'Combine a dictionary `key -> _Node` with a custom doubly linked list bounded by sentinel `head` (most recent) and `tail` (least recent) nodes.',
      code: `from __future__ import annotations
from typing import Generic, TypeVar

K = TypeVar("K")
V = TypeVar("V")


class _Node(Generic[K, V]):
    __slots__ = ("key", "val", "prev", "next")

    def __init__(self, key: K | None = None, val: V | None = None) -> None:
        self.key = key
        self.val = val
        self.prev: _Node[K, V] | None = None
        self.next: _Node[K, V] | None = None


class LRUCache(Generic[K, V]):
    def __init__(self, capacity: int) -> None:
        if capacity <= 0:
            raise ValueError("capacity must be positive")
        self.capacity = capacity
        self._map: dict[K, _Node[K, V]] = {}
        self._head: _Node[K, V] = _Node()  # MRU sentinel
        self._tail: _Node[K, V] = _Node()  # LRU sentinel
        self._head.next = self._tail
        self._tail.prev = self._head

    def _remove(self, node: _Node[K, V]) -> None:
        prev_node, next_node = node.prev, node.next
        assert prev_node is not None and next_node is not None
        prev_node.next = next_node
        next_node.prev = prev_node

    def _add_to_front(self, node: _Node[K, V]) -> None:
        first = self._head.next
        assert first is not None
        node.prev = self._head
        node.next = first
        self._head.next = node
        first.prev = node

    def get(self, key: K) -> V | None:
        node = self._map.get(key)
        if node is None:
            return None
        self._remove(node)
        self._add_to_front(node)
        return node.val

    def put(self, key: K, value: V) -> None:
        if key in self._map:
            node = self._map[key]
            node.val = value
            self._remove(node)
            self._add_to_front(node)
            return

        if len(self._map) >= self.capacity:
            lru = self._tail.prev
            assert lru is not None and lru.key is not None
            self._remove(lru)
            del self._map[lru.key]

        new_node = _Node(key, value)
        self._map[key] = new_node
        self._add_to_front(new_node)`,
      timeComplexity: 'O(1) worst-case for both `get` and `put`',
      spaceComplexity: 'O(capacity)',
    },
    alternativeApproaches: [
      'In production Python, `collections.OrderedDict` with `.move_to_end(key)` and `.popitem(last=False)` implements the exact same C-backed doubly linked list + dict.',
      'For thread safety, guard `get` and `put` with a `threading.RLock` (or shard by key hash into N buckets to reduce lock contention).',
    ],
    edgeCases: [
      'Capacity = 1 (every new key immediately evicts the sole existing entry).',
      'Updating an existing key via `put(key, new_val)` must refresh its recency AND NOT evict another key.',
      'Storing `None` as a valid cached value requires returning a sentinel `_MISSING` instead of `None` on cache miss.',
    ],
    followUps: [
      'How would you add per-entry TTL (time-to-live) expiration to this LRU cache?',
      'How does an LFU (Least Frequently Used) cache differ in data structures and when is it better than LRU?',
      'How does vLLM PagedAttention / KV-cache prefix caching use LRU eviction for GPU memory blocks?',
    ],
    aiRelevance:
      'LRU eviction powers embedding caches, prompt-response caches, LoRA adapter weight swapping on GPUs, and KV-cache prefix block eviction in vLLM and SGLang.',
  },
  {
    id: 'cp-18-token-bucket-rate-limiter',
    number: 18,
    title: 'Token Bucket Rate Limiter for LLM APIs',
    category: 'OOP & Design',
    difficulty: 'Advanced',
    description:
      'Implement a thread-safe Token Bucket rate limiter that governs both request rate and weighted token consumption (e.g., an LLM call costing 1,500 tokens). Support `allow(tokens=1)` for non-blocking admission and `acquire(tokens=1, timeout=None)` for blocking wait.',
    examples: [
      {
        input: 'limiter = TokenBucket(capacity=1000, refill_rate=200.0); limiter.allow(600); limiter.allow(500)',
        output: 'True then False (until ~0.5s elapses to refill 100 more tokens)',
        explanation: 'Bucket starts full at 1000; first call leaves 400 tokens, so 500 is rejected until refilled.',
      },
    ],
    hints: [
      'Do NOT spawn a background thread to add tokens—compute refilled tokens lazily on each call using `elapsed = now - self._last_refill`.',
      'Always use `time.monotonic()` so system clock adjustments (NTP) never cause negative elapsed time.',
      'Release the lock while sleeping in `acquire()` or use a `threading.Condition` so other threads are not starved.',
    ],
    optimal: {
      approach:
        'Lazy continuous-refill Token Bucket using `time.monotonic()` and a `threading.Lock`, supporting weighted token costs and bounded blocking waits.',
      code: `import threading
import time
from typing import Callable


class TokenBucketRateLimiter:
    def __init__(
        self,
        capacity: float,
        refill_rate: float,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        if capacity <= 0 or refill_rate <= 0:
            raise ValueError("capacity and refill_rate must be positive")
        self.capacity = float(capacity)
        self.refill_rate = float(refill_rate)  # tokens per second
        self._clock = clock
        self._tokens = float(capacity)
        self._last_refill = clock()
        self._lock = threading.Lock()

    def _refill(self, now: float) -> None:
        elapsed = max(0.0, now - self._last_refill)
        if elapsed > 0:
            self._tokens = min(self.capacity, self._tokens + elapsed * self.refill_rate)
            self._last_refill = now

    def allow(self, cost: float = 1.0) -> bool:
        if cost < 0 or cost > self.capacity:
            raise ValueError(f"cost {cost} must be in [0, {self.capacity}]")
        with self._lock:
            self._refill(self._clock())
            if self._tokens >= cost:
                self._tokens -= cost
                return True
            return False

    def acquire(self, cost: float = 1.0, timeout: float | None = None) -> bool:
        if cost < 0 or cost > self.capacity:
            raise ValueError(f"cost {cost} must be in [0, {self.capacity}]")
        deadline = None if timeout is None else self._clock() + timeout

        while True:
            with self._lock:
                now = self._clock()
                self._refill(now)
                if self._tokens >= cost:
                    self._tokens -= cost
                    return True
                deficit = cost - self._tokens
                wait_seconds = deficit / self.refill_rate

            if deadline is not None:
                remaining = deadline - self._clock()
                if remaining <= 0:
                    return False
                wait_seconds = min(wait_seconds, remaining)

            time.sleep(wait_seconds)`,
      timeComplexity: 'O(1) per `allow()` call',
      spaceComplexity: 'O(1)',
    },
    alternativeApproaches: [
      'For distributed multi-pod FastAPI deployments, run the exact same lazy-refill math atomically inside a Redis Lua script so all pods share one global TPM/RPM budget.',
      'Sliding Window Log or GCRA (Generic Cell Rate Algorithm) when strict burst-free smoothing is required.',
    ],
    edgeCases: [
      'Requesting `cost > capacity` would deadlock forever in `acquire()` unless rejected upfront with `ValueError`.',
      'Injecting a custom `clock` function enables instant, deterministic unit tests without `time.sleep`.',
      'Dual limits: LLM providers enforce BOTH RPM (requests/min) and TPM (tokens/min), requiring two coordinated buckets.',
    ],
    followUps: [
      'How do you adapt this rate limiter for `asyncio` without blocking the event loop?',
      'How do you handle LLM output tokens when you only know the prompt token count before the request, and actual total tokens after?',
      'Why does a Redis Lua script prevent race conditions between concurrent API gateway replicas?',
    ],
    aiRelevance:
      'LLM gateways (LiteLLM, Kong AI Gateway, internal FastAPI proxies) rely on weighted Token Buckets to enforce per-tenant TPM/RPM quotas and avoid 429 outages across OpenAI, Anthropic, and Vertex AI.',
  },
  {
    id: 'cp-19-streaming-jsonl-generator',
    number: 19,
    title: 'Memory-Efficient Generator for Streaming Multi-GB JSONL Datasets',
    category: 'File & Async Python',
    difficulty: 'Intermediate',
    description:
      'Build a streaming data pipeline using Python generators that reads a multi-gigabyte `.jsonl` (or `.jsonl.gz`) training corpus line by line, skips malformed JSON lines with error counting, filters records by token length, and yields fixed-size batches—all in O(batch_size) memory.',
    examples: [
      {
        input: 'batch_stream(stream_jsonl("corpus.jsonl.gz"), batch_size=32)',
        output: 'Yields lists of 32 validated dict records without ever loading the full file into RAM.',
      },
    ],
    hints: [
      'Never call `f.readlines()` or `f.read()` on multi-GB files; iterate directly over the file object (`for line in f`).',
      'Compose small, single-purpose generators (`read -> parse -> filter -> batch`) so each stage is testable and lazy.',
      'Use `itertools.islice` (or `itertools.batched` in Python 3.12+) for clean, zero-overhead batching.',
    ],
    bruteForce: {
      approach:
        'Load the entire file into memory with `json.loads` inside a list comprehension—triggers OOM kill on a 20GB dataset.',
      code: `import json


def load_all_jsonl_oom(path: str) -> list[dict]:
    with open(path, "r", encoding="utf-8") as f:
        return [json.loads(line) for line in f if line.strip()]  # O(file_size) RAM!`,
      timeComplexity: 'O(N)',
      spaceComplexity: 'O(N) — loads entire multi-GB dataset into RAM',
    },
    optimal: {
      approach:
        'Chain lazy generators for transparent gzip/plain streaming, resilient JSON parsing with telemetry stats, predicate filtering, and fixed-size batching.',
      code: `from collections.abc import Iterable, Iterator
from dataclasses import dataclass
import gzip
import itertools
import json
from pathlib import Path
from typing import Any, TypeVar

T = TypeVar("T")


@dataclass
class StreamStats:
    total_lines: int = 0
    valid_records: int = 0
    malformed_lines: int = 0


def stream_jsonl(
    path: str | Path,
    stats: StreamStats | None = None,
) -> Iterator[dict[str, Any]]:
    file_path = Path(path)
    opener = gzip.open if file_path.suffix == ".gz" else open

    with opener(file_path, "rt", encoding="utf-8") as fh:
        for line in fh:
            stripped = line.strip()
            if not stripped:
                continue
            if stats is not None:
                stats.total_lines += 1
            try:
                record = json.loads(stripped)
            except json.JSONDecodeError:
                if stats is not None:
                    stats.malformed_lines += 1
                continue
            if isinstance(record, dict):
                if stats is not None:
                    stats.valid_records += 1
                yield record


def filter_records(
    records: Iterable[dict[str, Any]],
    min_chars: int = 20,
    max_chars: int = 16_000,
) -> Iterator[dict[str, Any]]:
    for rec in records:
        text = rec.get("text")
        if isinstance(text, str) and min_chars <= len(text) <= max_chars:
            yield rec


def batch_iterator(iterable: Iterable[T], batch_size: int) -> Iterator[list[T]]:
    if batch_size <= 0:
        raise ValueError("batch_size must be positive")
    it = iter(iterable)
    while batch := list(itertools.islice(it, batch_size)):
        yield batch`,
      timeComplexity: 'O(N) linear in total bytes read',
      spaceComplexity: 'O(batch_size) peak RAM regardless of file size',
    },
    alternativeApproaches: [
      'Swap `json.loads` for `orjson.loads` (Rust-backed) for 5-10x faster JSONL parsing.',
      'For distributed multi-TB datasets, use Hugging Face `datasets.load_dataset(..., streaming=True)` or Apache Arrow / Parquet row groups.',
    ],
    edgeCases: [
      'Blank lines, trailing newlines, and UTF-8 BOM (`utf-8-sig`) headers.',
      'Valid JSON lines that parse to a JSON list or integer instead of an object (`isinstance(record, dict)` check).',
      'Final partial batch smaller than `batch_size` must still be yielded.',
    ],
    followUps: [
      'How do you resume a streaming ingestion job from byte offset `k` after a crash?',
      'How do you combine streaming generators with `multiprocessing` without serializing the generator object itself?',
    ],
    aiRelevance:
      'Streaming JSONL generators are the backbone of fine-tuning data loaders (SFT/DPO datasets), RAG bulk document ingestion, and offline batch evaluation over hundreds of thousands of logged LLM traces.',
  },
  {
    id: 'cp-20-async-llm-batch-client',
    number: 20,
    title: 'Async Producer-Consumer LLM Batch Client with Semaphore Concurrency',
    category: 'File & Async Python',
    difficulty: 'Advanced',
    description:
      'Write an `asyncio` batch processor that sends thousands of prompts to an async LLM client with: (1) bounded concurrency via `asyncio.Semaphore`, (2) per-request timeout via `asyncio.wait_for`, (3) isolated error capture so one failed prompt never cancels the whole batch, and (4) result ordering matching the original input prompts.',
    examples: [
      {
        input: 'await batch_complete(prompts, llm_call, max_concurrency=10, timeout_s=15.0)',
        output: 'List of BatchResult(index, prompt, response, error) in exact input order, running up to 10 in flight concurrently.',
      },
    ],
    hints: [
      'Wrap each call in `async with semaphore:` so at most `max_concurrency` coroutines hit the API simultaneously.',
      'Catch `Exception` per item (returning a structured `BatchResult` with `error`) rather than letting `asyncio.gather` abort remaining tasks.',
      'For millions of prompts, use an `asyncio.Queue` with `K` fixed worker tasks instead of creating millions of Task objects upfront.',
    ],
    bruteForce: {
      approach:
        'Await each LLM call sequentially inside a `for` loop—1,000 prompts at 1s each takes ~17 minutes instead of ~10 seconds.',
      code: `async def batch_sequential(prompts: list[str], llm_call) -> list[str]:
    results = []
    for p in prompts:
        results.append(await llm_call(p))  # 1x concurrency
    return results`,
      timeComplexity: 'O(N * avg_latency) wall-clock time',
      spaceComplexity: 'O(N)',
    },
    optimal: {
      approach:
        'Bounded worker pool using `asyncio.Queue` (backpressure-safe for large inputs) combined with per-item `asyncio.wait_for` timeout and structured error isolation.',
      code: `import asyncio
from collections.abc import Awaitable, Callable
from dataclasses import dataclass


@dataclass
class BatchResult:
    index: int
    prompt: str
    response: str | None = None
    error: str | None = None


async def batch_complete(
    prompts: list[str],
    llm_call: Callable[[str], Awaitable[str]],
    max_concurrency: int = 10,
    timeout_s: float = 30.0,
) -> list[BatchResult]:
    if max_concurrency < 1:
        raise ValueError("max_concurrency must be >= 1")
    if not prompts:
        return []

    queue: asyncio.Queue[tuple[int, str] | None] = asyncio.Queue(
        maxsize=max_concurrency * 2
    )
    results: list[BatchResult | None] = [None] * len(prompts)

    async def worker() -> None:
        while True:
            item = await queue.get()
            if item is None:
                queue.task_done()
                break
            idx, prompt = item
            try:
                text = await asyncio.wait_for(llm_call(prompt), timeout=timeout_s)
                results[idx] = BatchResult(index=idx, prompt=prompt, response=text)
            except asyncio.TimeoutError:
                results[idx] = BatchResult(
                    index=idx, prompt=prompt, error=f"Timeout after {timeout_s}s"
                )
            except Exception as exc:
                results[idx] = BatchResult(index=idx, prompt=prompt, error=repr(exc))
            finally:
                queue.task_done()

    worker_count = min(max_concurrency, len(prompts))
    workers = [asyncio.create_task(worker()) for _ in range(worker_count)]

    for idx, prompt in enumerate(prompts):
        await queue.put((idx, prompt))
    for _ in range(worker_count):
        await queue.put(None)

    await queue.join()
    await asyncio.gather(*workers)

    return [r for r in results if r is not None]`,
      timeComplexity: 'O(N / max_concurrency * avg_latency) wall-clock time',
      spaceComplexity: 'O(N) for results; O(max_concurrency) active coroutines and queue buffer',
    },
    alternativeApproaches: [
      'For moderate batches (< 10k items), `asyncio.Semaphore` + `asyncio.gather(*tasks)` is shorter and equally fast.',
      'Combine with `httpx.AsyncClient(limits=httpx.Limits(max_connections=max_concurrency))` for HTTP keep-alive connection pooling.',
    ],
    edgeCases: [
      'Never catch `asyncio.CancelledError` as a generic `Exception` (in Python 3.8+, `CancelledError` inherits from `BaseException`, which is why catching `Exception` is safe).',
      'Empty `prompts` list returns `[]` without spawning idle workers.',
      'Make sure `queue.task_done()` is always called in `finally` so `queue.join()` never deadlocks.',
    ],
    followUps: [
      'Why is an `asyncio.Queue` worker pool safer than `asyncio.gather` over 500,000 coroutines?',
      'How do you combine this worker pool with the Token Bucket rate limiter and exponential backoff?',
      'What happens if someone calls a blocking synchronous SDK (like `requests.post`) inside an async worker?',
    ],
    aiRelevance:
      'High-throughput async fan-out with backpressure is essential for LLM-as-a-Judge evaluation pipelines, synthetic dataset generation, parallel RAG sub-query retrieval, and bulk document extraction.',
  },
  {
    id: 'cp-21-vectorized-cosine-similarity-numpy',
    number: 21,
    title: 'Vectorized Cosine Similarity & Top-K Retrieval in NumPy',
    category: 'Data & ML',
    difficulty: 'Intermediate',
    description:
      'Given a document embedding matrix `docs` of shape `(N, D)` and a query matrix `queries` of shape `(Q, D)`, compute pairwise cosine similarities and return the exact Top-K document indices and scores for every query using vectorized NumPy operations—handling zero-norm vectors safely without `NaN`s.',
    examples: [
      {
        input: 'top_k_cosine(docs=np.array([[1,0],[0,1],[1,1]]), queries=np.array([[1,0.9]]), k=2)',
        output: 'indices=[[2, 0]], scores=[[0.9987, 0.7433]]',
        explanation: '[1, 1] is most aligned with [1, 0.9], followed by [1, 0].',
      },
    ],
    hints: [
      'Cosine similarity is simply the dot product of L2-normalized vectors: `(Q_norm @ D_norm.T)`.',
      'Clamp denominators with `np.maximum(norms, eps)` to prevent division-by-zero `NaN`s on empty/zero embeddings.',
      'Use `np.argpartition` to select Top-K in O(N + K log K) per query instead of fully sorting all N scores in O(N log N).',
    ],
    bruteForce: {
      approach:
        'Nested Python loops computing dot products and norms for each `(query, doc)` pair—hundreds of times slower than BLAS matrix multiplication.',
      code: `import math


def cosine_bruteforce(q: list[float], docs: list[list[float]], k: int) -> list[tuple[int, float]]:
    q_norm = math.sqrt(sum(x * x for x in q)) or 1e-12
    scored = []
    for idx, d in enumerate(docs):
        d_norm = math.sqrt(sum(x * x for x in d)) or 1e-12
        dot = sum(a * b for a, b in zip(q, d))
        scored.append((idx, dot / (q_norm * d_norm)))
    scored.sort(key=lambda x: -x[1])
    return scored[:k]`,
      timeComplexity: 'O(Q * (N * D + N log N)) in pure Python loops',
      spaceComplexity: 'O(N)',
    },
    optimal: {
      approach:
        'L2-normalize both matrices along `axis=1`, compute the similarity matrix in one BLAS GEMM call (`queries_norm @ docs_norm.T`), and extract Top-K using `np.argpartition` followed by sorting only the K winners.',
      code: `import numpy as np


def l2_normalize(matrix: np.ndarray, eps: float = 1e-12) -> np.ndarray:
    norms = np.linalg.norm(matrix, axis=1, keepdims=True)
    return matrix / np.maximum(norms, eps)


def top_k_cosine(
    docs: np.ndarray,
    queries: np.ndarray,
    k: int,
) -> tuple[np.ndarray, np.ndarray]:
    if docs.ndim != 2 or queries.ndim != 2:
        raise ValueError("docs and queries must be 2D arrays of shape (N, D) and (Q, D)")
    if docs.shape[1] != queries.shape[1]:
        raise ValueError("Embedding dimensions must match")

    n_docs = docs.shape[0]
    k = max(0, min(k, n_docs))
    if k == 0:
        q = queries.shape[0]
        return np.empty((q, 0), dtype=np.int64), np.empty((q, 0), dtype=np.float32)

    docs_norm = l2_normalize(docs.astype(np.float32, copy=False))
    queries_norm = l2_normalize(queries.astype(np.float32, copy=False))

    # Shape: (Q, N)
    scores = queries_norm @ docs_norm.T

    # O(N) partial selection of top-k unsorted indices per query
    if k < n_docs:
        part_idx = np.argpartition(-scores, kth=k - 1, axis=1)[:, :k]
    else:
        part_idx = np.broadcast_to(np.arange(n_docs), (queries.shape[0], n_docs))

    row_arange = np.arange(queries.shape[0])[:, None]
    part_scores = scores[row_arange, part_idx]

    # Sort only the K selected items descending
    order = np.argsort(-part_scores, axis=1)
    top_indices = part_idx[row_arange, order]
    top_scores = part_scores[row_arange, order]
    return top_indices, top_scores`,
      timeComplexity: 'O(Q * N * D) BLAS GEMM + O(Q * (N + K log K)) selection',
      spaceComplexity: 'O(Q * N) for the score matrix (chunk `docs` if N is huge)',
    },
    alternativeApproaches: [
      'Pre-normalize document embeddings at index time so query-time cosine similarity reduces to pure Inner Product (MIPS).',
      'For `N > 100,000`, switch to FAISS (`IndexFlatIP` / `IndexHNSWFlat`) or a vector database (Qdrant, pgvector) to avoid O(N) scans.',
    ],
    edgeCases: [
      'Zero vector `[0, 0, ..., 0]` produces `0.0` similarity instead of `NaN` thanks to `np.maximum(norms, eps)`.',
      '`k > N` must clamp cleanly to `N` without `argpartition` out-of-bounds error.',
      '1D single query vector should be reshaped to `(1, D)` before calling.',
    ],
    followUps: [
      'Why is `float32` (or `float16` / `int8` scalar quantization) preferred over `float64` for large embedding indexes?',
      'When do Cosine Similarity, Dot Product, and L2 Distance produce identical Top-K rankings?',
    ],
    aiRelevance:
      'This exact vectorized retrieval kernel is the foundation of in-memory semantic search, semantic caching, RAG reranking pre-filters, and evaluation of embedding models (Recall@K / MRR).',
  },
  {
    id: 'cp-22-kmeans-numpy',
    number: 22,
    title: 'K-Means Clustering from Scratch in NumPy',
    category: 'Data & ML',
    difficulty: 'Advanced',
    description:
      'Implement K-Means clustering from scratch using NumPy with K-Means++ initialization, vectorized squared Euclidean distance assignment, empty-cluster recovery, and convergence stopping when centroid shift falls below `tol`.',
    examples: [
      {
        input: 'kmeans(X_blobs, k=3, max_iters=100, seed=42)',
        output: 'Returns (centroids of shape (3, D), labels of shape (N,), inertia float)',
      },
    ],
    hints: [
      'K-Means++ picks the first centroid uniformly at random, then samples each next centroid with probability proportional to its squared distance to the nearest existing centroid.',
      'Compute squared distances `(N, K)` without allocating a huge `(N, K, D)` tensor via `||x - c||^2 = ||x||^2 + ||c||^2 - 2 x @ c.T` (clamped at 0 for float precision).',
      'Handle empty clusters by re-seeding the empty centroid to the point farthest from its assigned centroid.',
    ],
    optimal: {
      approach:
        'Vectorized K-Means++ seeding followed by Lloyd EM iterations using the expanded squared-norm identity and empty-cluster re-seeding.',
      code: `import numpy as np


def _pairwise_sq_dists(X: np.ndarray, C: np.ndarray) -> np.ndarray:
    # ||x - c||^2 = ||x||^2 + ||c||^2 - 2 x . c
    x_sq = np.sum(X * X, axis=1, keepdims=True)        # (N, 1)
    c_sq = np.sum(C * C, axis=1, keepdims=True).T      # (1, K)
    return np.maximum(0.0, x_sq + c_sq - 2.0 * (X @ C.T))


def _kmeans_plus_plus_init(
    X: np.ndarray,
    k: int,
    rng: np.random.Generator,
) -> np.ndarray:
    n, d = X.shape
    centroids = np.empty((k, d), dtype=np.float64)
    first_idx = int(rng.integers(0, n))
    centroids[0] = X[first_idx]

    min_sq_dists = _pairwise_sq_dists(X, centroids[:1]).ravel()
    for c_idx in range(1, k):
        total = float(np.sum(min_sq_dists))
        if total <= 0.0:
            next_idx = int(rng.integers(0, n))
        else:
            probs = min_sq_dists / total
            next_idx = int(rng.choice(n, p=probs))
        centroids[c_idx] = X[next_idx]
        new_sq_dists = _pairwise_sq_dists(X, centroids[c_idx : c_idx + 1]).ravel()
        min_sq_dists = np.minimum(min_sq_dists, new_sq_dists)

    return centroids


def kmeans(
    X: np.ndarray,
    k: int,
    max_iters: int = 100,
    tol: float = 1e-4,
    seed: int = 42,
) -> tuple[np.ndarray, np.ndarray, float]:
    X = np.asarray(X, dtype=np.float64)
    n, d = X.shape
    if not (1 <= k <= n):
        raise ValueError(f"k={k} must be in [1, {n}]")

    rng = np.random.default_rng(seed)
    centroids = _kmeans_plus_plus_init(X, k, rng)
    labels = np.zeros(n, dtype=np.int64)

    for _ in range(max_iters):
        sq_dists = _pairwise_sq_dists(X, centroids)
        labels = np.argmin(sq_dists, axis=1)
        new_centroids = np.empty_like(centroids)

        for j in range(k):
            mask = labels == j
            if np.any(mask):
                new_centroids[j] = X[mask].mean(axis=0)
            else:
                # Re-seed empty cluster to the point with largest quantization error
                point_errors = sq_dists[np.arange(n), labels]
                farthest = int(np.argmax(point_errors))
                new_centroids[j] = X[farthest]

        shift = float(np.linalg.norm(new_centroids - centroids))
        centroids = new_centroids
        if shift <= tol:
            break

    final_sq_dists = _pairwise_sq_dists(X, centroids)
    labels = np.argmin(final_sq_dists, axis=1)
    inertia = float(np.sum(final_sq_dists[np.arange(n), labels]))
    return centroids, labels, inertia`,
      timeComplexity: 'O(I * N * K * D) where I is iterations until convergence',
      spaceComplexity: 'O(N * K + K * D)',
    },
    alternativeApproaches: [
      'Mini-Batch K-Means updates centroids with stochastic batches for million-scale embedding corpora.',
      'Spherical K-Means L2-normalizes centroids after every M-step to optimize cosine similarity directly.',
    ],
    edgeCases: [
      'All points identical (`total == 0.0` in K-Means++ probabilities).',
      'Empty cluster during iteration (handled by farthest-point re-seeding).',
      'Floating-point cancellation making `x_sq + c_sq - 2 x @ c.T` slightly negative (`-1e-15`)—clamped via `np.maximum(0.0, ...)`.',
    ],
    followUps: [
      'Why does K-Means converge in finite steps, and why is it only guaranteed to reach a LOCAL minimum?',
      'How does FAISS IVF (Inverted File Index) use K-Means coarse quantizers to accelerate billion-scale vector search?',
    ],
    aiRelevance:
      'K-Means is directly used in FAISS IVF vector indexing, Product Quantization (PQ) codebooks, semantic topic clustering of user prompts, and selecting diverse few-shot examples.',
  },
  {
    id: 'cp-23-recursive-chunker-rrf',
    number: 23,
    title: 'Structure-Aware Recursive Text Chunker & Reciprocal Rank Fusion',
    category: 'Embeddings, RAG & Agents',
    difficulty: 'Advanced',
    description:
      'Implement two core RAG building blocks from scratch: (1) `recursive_chunk_text(text, max_chars=500, overlap=80)` that splits along natural hierarchy (`\\n\\n`, `\\n`, `. `, ` `) while preserving overlap without breaking mid-word unless unavoidable, and (2) `reciprocal_rank_fusion(ranked_lists, k=60)` that fuses rankings from dense vector search and BM25 lexical search.',
    examples: [
      {
        input: 'reciprocal_rank_fusion([["d1", "d2", "d3"], ["d2", "d4", "d1"]], k=60)',
        output: '[("d1", 0.03252), ("d2", 0.03252), ("d4", 0.01613), ("d3", 0.01587)]',
        explanation: 'Documents ranked highly by BOTH retrievers receive summed `1 / (k + rank)` scores.',
      },
    ],
    hints: [
      'In recursive chunking, try the coarsest separator first; only recurse to finer separators for pieces that still exceed `max_chars`.',
      'After splitting into small pieces, greedily merge adjacent pieces up to `max_chars` and carry over a trailing window of `overlap` characters into the next chunk.',
      'RRF formula: `score(d) = sum(1.0 / (k + rank_i(d)))` using 1-based ranks, with standard constant `k = 60`.',
    ],
    optimal: {
      approach:
        'Recursive hierarchical splitter + greedy overlap merger for chunking, and score-scale-invariant Reciprocal Rank Fusion (RRF) for hybrid search merging.',
      code: `from collections import defaultdict


def recursive_chunk_text(
    text: str,
    max_chars: int = 500,
    overlap: int = 80,
    separators: tuple[str, ...] = ("\\n\\n", "\\n", ". ", " ", ""),
) -> list[str]:
    if max_chars <= 0:
        raise ValueError("max_chars must be positive")
    if not (0 <= overlap < max_chars):
        raise ValueError("overlap must satisfy 0 <= overlap < max_chars")

    cleaned = text.strip()
    if not cleaned:
        return []
    if len(cleaned) <= max_chars:
        return [cleaned]

    def _split_recursive(segment: str, sep_idx: int) -> list[str]:
        if len(segment) <= max_chars or sep_idx >= len(separators):
            return [segment]
        sep = separators[sep_idx]
        if sep == "":
            return [
                segment[i : i + max_chars]
                for i in range(0, len(segment), max_chars)
            ]
        if sep not in segment:
            return _split_recursive(segment, sep_idx + 1)

        parts = [p.strip() for p in segment.split(sep) if p.strip()]
        units: list[str] = []
        for part in parts:
            if len(part) <= max_chars:
                units.append(part)
            else:
                units.extend(_split_recursive(part, sep_idx + 1))
        return units

    units = _split_recursive(cleaned, 0)
    chunks: list[str] = []
    current = ""

    for unit in units:
        candidate = f"{current} {unit}".strip() if current else unit
        if len(candidate) <= max_chars:
            current = candidate
        else:
            if current:
                chunks.append(current)
            tail = current[-overlap:].strip() if (overlap > 0 and current) else ""
            current = f"{tail} {unit}".strip() if tail and len(tail) + 1 + len(unit) <= max_chars else unit

    if current:
        chunks.append(current)
    return chunks


def reciprocal_rank_fusion(
    ranked_lists: list[list[str]],
    k: int = 60,
    weights: list[float] | None = None,
) -> list[tuple[str, float]]:
    if weights is not None and len(weights) != len(ranked_lists):
        raise ValueError("weights length must match ranked_lists length")

    scores: dict[str, float] = defaultdict(float)
    for list_idx, docs in enumerate(ranked_lists):
        w = 1.0 if weights is None else weights[list_idx]
        seen_in_list: set[str] = set()
        for rank, doc_id in enumerate(docs, start=1):
            if doc_id in seen_in_list:
                continue  # prevent a single retriever from double-counting duplicates
            seen_in_list.add(doc_id)
            scores[doc_id] += w / (k + rank)

    return sorted(scores.items(), key=lambda kv: (-kv[1], kv[0]))`,
      timeComplexity: 'O(N) for chunking; O(R * L + U log U) for RRF across R retrievers of length L',
      spaceComplexity: 'O(N) for chunks; O(U) for unique fused doc IDs',
    },
    alternativeApproaches: [
      'Measure chunk budgets in actual tokens (`tiktoken`) rather than characters for tighter LLM context-window control.',
      'Replace RRF with convex linear score fusion (`alpha * norm_dense + (1 - alpha) * norm_bm25`) if scores are well-calibrated, or pass the fused Top-50 into a cross-encoder reranker.',
    ],
    edgeCases: [
      'A single giant unbroken URL or base64 string longer than `max_chars` falls back cleanly to `sep == ""` hard slicing.',
      'Duplicate doc IDs inside a single retriever list must be ignored so one retriever cannot game RRF.',
      '`overlap >= max_chars` would cause infinite non-progressing chunks and must raise `ValueError`.',
    ],
    followUps: [
      'Why does RRF outperform naive score averaging when combining BM25 (unbounded positive floats) and Cosine Similarity ([-1, 1])?',
      'How do you preserve Markdown headers or parent-document context when chunking technical docs (Contextual Retrieval / Parent-Child chunking)?',
    ],
    aiRelevance:
      'Recursive structure-aware chunking and RRF hybrid fusion are the two highest-leverage retrieval improvements in production Enterprise RAG systems.',
  },
  {
    id: 'cp-24-minimal-react-agent-loop',
    number: 24,
    title: 'Minimal ReAct Tool-Calling Agent Loop with Max-Step Guard & JSON Validation',
    category: 'Embeddings, RAG & Agents',
    difficulty: 'Advanced',
    description:
      'Implement a clean, framework-free ReAct tool-calling agent loop in Python that: (1) registers typed tools in a dispatch registry, (2) parses and validates structured JSON action outputs from an LLM callable, (3) feeds tool observations (and structured validation errors!) back to the model for self-correction, and (4) enforces a `max_steps` guard to prevent infinite loops.',
    examples: [
      {
        input: 'agent.run("What is 15% of 240 plus the current USD/EUR rate?")',
        output: 'Executes calculator + fx_rate tools across 2 steps, then returns final grounded answer with full trace.',
      },
    ],
    hints: [
      'Never crash the whole agent on a single bad JSON tool call—feed the validation error back as an `observation` so the LLM can self-correct on the next turn.',
      'Enforce `max_steps` AND unknown-tool / bad-argument checks to prevent runaway token spend and arbitrary code execution.',
      'Record every step (`thought`, `action`, `args`, `observation`) in a structured trace list for observability and evaluation.',
    ],
    optimal: {
      approach:
        'Typed tool registry with strict JSON schema validation, self-healing error observations, bounded `max_steps` execution loop, and immutable step trace recording.',
      code: `from collections.abc import Callable
from dataclasses import dataclass, field
import json
from typing import Any


@dataclass
class ToolSpec:
    name: str
    description: str
    required_args: set[str]
    fn: Callable[..., Any]


@dataclass
class AgentStep:
    step: int
    thought: str
    action: str | None = None
    action_input: dict[str, Any] | None = None
    observation: str | None = None


@dataclass
class AgentResult:
    answer: str
    steps: list[AgentStep] = field(default_factory=list)
    stopped_reason: str = "completed"


class ReActAgent:
    def __init__(
        self,
        llm_fn: Callable[[list[dict[str, str]]], str],
        tools: list[ToolSpec],
        max_steps: int = 6,
    ) -> None:
        self.llm_fn = llm_fn
        self.tools = {t.name: t for t in tools}
        self.max_steps = max_steps

    def _validate_and_execute(self, action: str, args: Any) -> str:
        if action not in self.tools:
            available = ", ".join(sorted(self.tools))
            return f"ERROR: Unknown tool '{action}'. Available tools: {available}"
        if not isinstance(args, dict):
            return "ERROR: 'action_input' must be a JSON object."

        tool = self.tools[action]
        missing = tool.required_args - set(args.keys())
        if missing:
            return f"ERROR: Missing required arguments for '{action}': {sorted(missing)}"

        try:
            output = tool.fn(**args)
            return json.dumps(output) if not isinstance(output, str) else output
        except Exception as exc:
            return f"ERROR executing '{action}': {type(exc).__name__}: {exc}"

    def run(self, user_query: str) -> AgentResult:
        messages: list[dict[str, str]] = [
            {
                "role": "system",
                "content": (
                    "Respond ONLY with valid JSON: "
                    '{"thought": str, "final_answer": str} OR '
                    '{"thought": str, "action": str, "action_input": dict}.'
                ),
            },
            {"role": "user", "content": user_query},
        ]
        trace: list[AgentStep] = []

        for step_num in range(1, self.max_steps + 1):
            raw = self.llm_fn(messages)
            messages.append({"role": "assistant", "content": raw})

            try:
                payload = json.loads(raw)
                if not isinstance(payload, dict):
                    raise ValueError("Top-level JSON must be an object")
            except (json.JSONDecodeError, ValueError) as exc:
                obs = f"ERROR: Invalid JSON output ({exc}). Reply strictly with a valid JSON object."
                trace.append(AgentStep(step=step_num, thought="<parse_error>", observation=obs))
                messages.append({"role": "user", "content": f"Observation: {obs}"})
                continue

            thought = str(payload.get("thought", ""))
            if "final_answer" in payload and payload["final_answer"] is not None:
                trace.append(AgentStep(step=step_num, thought=thought))
                return AgentResult(
                    answer=str(payload["final_answer"]),
                    steps=trace,
                    stopped_reason="completed",
                )

            action = str(payload.get("action", ""))
            action_input = payload.get("action_input")
            observation = self._validate_and_execute(action, action_input)
            trace.append(
                AgentStep(
                    step=step_num,
                    thought=thought,
                    action=action,
                    action_input=action_input if isinstance(action_input, dict) else None,
                    observation=observation,
                )
            )
            messages.append({"role": "user", "content": f"Observation: {observation}"})

        return AgentResult(
            answer="Unable to complete within the maximum allowed reasoning steps.",
            steps=trace,
            stopped_reason="max_steps_reached",
        )`,
      timeComplexity: 'O(max_steps) LLM & tool round-trips',
      spaceComplexity: 'O(max_steps * context_size) for message history and trace',
    },
    alternativeApproaches: [
      'Use native provider Tool Calling / Function Calling APIs (OpenAI `tools`, Anthropic `tool_use`) with Pydantic `model_validate` for stricter schema enforcement.',
      'Add loop detection (hashing `(action, canonical_args)`) to stop immediately if the agent repeats the exact same failing tool call twice.',
    ],
    edgeCases: [
      'LLM wraps JSON inside Markdown fences (```json ... ```)—strip fences or use structured outputs (`response_format`).',
      'Tool returns a huge 100KB payload—truncate observations before appending to `messages` to avoid blowing the context window.',
      'Non-idempotent or destructive tools (e.g., `delete_record`, `send_email`) require a human-in-the-loop approval interrupt before execution.',
    ],
    followUps: [
      'How do you prevent prompt injection embedded inside a tool observation (e.g., a scraped web page telling the agent to exfiltrate secrets)?',
      'How would you add checkpointing and resumable human-in-the-loop approval (like LangGraph)?',
      'How do you evaluate an agent trajectory (tool selection accuracy, argument validity, step efficiency)?',
    ],
    aiRelevance:
      'Understanding the raw ReAct state machine without framework magic is one of the most common Senior GenAI Engineer live-coding prompts—and makes debugging LangGraph, CrewAI, and MCP agents effortless.',
  },
];
