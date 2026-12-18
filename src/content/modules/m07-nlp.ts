import type { Module } from '../../types/curriculum';

export const module07Nlp: Module = {
  id: 'm07-nlp',
  number: 7,
  slug: 'natural-language-processing',
  title: 'Natural Language Processing (NLP)',
  shortTitle: 'NLP & Embeddings',
  description:
    'Master the linguistic and statistical foundations of modern LLMs: from classical text normalization, TF-IDF, and static word embeddings (Word2Vec, GloVe, FastText) to neural sequence models, Seq2Seq attention bottlenecks, evaluation metrics, and the architectural shift to Transformers.',
  phase: 'ML & Deep Learning',
  difficulty: 'Intermediate',
  estimatedHours: 6,
  prerequisites: [
    'Python & NumPy vectorization',
    'Linear Algebra (dot products, cosine similarity, matrix multiplication)',
    'Neural Networks & Backpropagation (RNNs, LSTMs, cross-entropy loss)',
  ],
  chapters: [
    {
      id: 'ch-7-1',
      moduleId: 'm07-nlp',
      number: '7.1',
      title: 'Classical NLP & Static Word Embeddings',
      subtitle: 'Text preprocessing, sparse statistical representations, and dense distributional vectors',
      difficulty: 'Intermediate',
      estimatedMinutes: 90,
      prerequisites: ['Basic Probability & Statistics', 'Linear Algebra', 'Python'],
      topicsCovered: [
        'Text preprocessing & normalization pipeline',
        'Tokenization & sentence segmentation',
        'Stop words, stemming vs. lemmatization',
        'Bag of Words (BoW), N-grams & TF-IDF',
        'Distributional Hypothesis & Word2Vec (CBOW & Skip-gram)',
        'Negative Sampling & Subsampling',
        'GloVe (Global Vectors) & FastText (Subword Embeddings)',
      ],
      content: `## Why Classical NLP Still Matters in the LLM Era

Even in production systems powered by frontier LLMs, classical NLP techniques remain mission-critical. Hybrid RAG (Retrieval-Augmented Generation) pipelines rely heavily on **BM25 / TF-IDF sparse retrieval** alongside dense vector search to catch exact product SKUs, error codes, and rare domain jargon that neural embeddings blur together. Understanding how text evolves from raw Unicode strings into sparse counts and then into dense geometric spaces is the prerequisite to understanding modern subword tokenizers and Transformer embedding tables.

---

## 1. The Text Preprocessing Pipeline

Raw text from web scrapes, PDFs, or logs is noisy. Classical NLP pipelines normalize text to reduce vocabulary sparsity before feature extraction.

\`\`\`mermaid
flowchart LR
    A["Raw Text"] --> B["Unicode Normalization<br/>(NFKC, Strip HTML)"]
    B --> C["Sentence Segmentation"]
    C --> D["Tokenization"]
    D --> E["Case Folding &<br/>Stop-Word Removal"]
    E --> F["Stemming / Lemmatization"]
    F --> G["Feature Representation<br/>(TF-IDF / Embeddings)"]
\`\`\`

### Key Preprocessing Steps

1. **Sentence Segmentation**: Splitting a document into sentences is harder than splitting on \`.\` because of abbreviations (\`Dr.\`, \`U.S.A.\`), decimals (\`3.14\`), and URLs. Rule-based algorithms like **Punkt** (unsupervised abbreviation detection) or dependency parsers (spaCy) handle boundary disambiguation.
2. **Tokenization**: Partitioning text into atomic units (tokens).
   - *Whitespace tokenization* fails on punctuation (\`"don't,"\` -> \`"don't,"\`).
   - *Regex / Rule-based tokenization* (e.g., Penn Treebank rules) splits contractions (\`"don't"\` -> \`["do", "n't"]\`) and punctuation cleanly.
   - *Subword tokenization* (BPE, WordPiece) bridges classical and LLM pipelines (covered deeply in Module 8).
3. **Stop-Word Removal**: Filtering high-frequency functional words (\`the\`, \`is\`, \`at\`, \`which\`) that carry low discriminative signal for topic classification or keyword search.
   - **Caution**: Never blindly remove stop words for sentiment analysis or QA! Removing \`"not"\` flips \`"not good"\` into \`"good"\`.

### Stemming vs. Lemmatization

Both reduce inflectional variants to a shared base form, but they operate on completely different principles:

| Dimension | Stemming (e.g., Porter, Snowball) | Lemmatization (e.g., WordNet, spaCy) |
| :--- | :--- | :--- |
| **Mechanism** | Heuristic suffix-stripping rules | Morphological analysis + lexical dictionary + POS tag |
| **Output** | Stem (often not a valid word: \`"studies"\` -> \`"studi"\`) | Lemma (valid dictionary word: \`"studies"\` -> \`"study"\`) |
| **Context Awareness** | None (\`"better"\` -> \`"better"\`) | POS-aware (\`"better"\` [ADJ] -> \`"good"\`; \`"saw"\` [V] -> \`"see"\`, [N] -> \`"saw"\`) |
| **Speed** | Very fast (microseconds, O(L)) | Slower (requires POS tagging + dictionary lookup) |
| **Best Use Case** | High-throughput inverted search indexes | Information extraction, linguistic analytics, downstream readability |

---

## 2. Sparse Vector Representations: BoW, N-grams, and TF-IDF

Computers require fixed-length numerical vectors. Classical NLP maps a document $d$ into a $|V|$-dimensional vector where $V$ is the corpus vocabulary.

### Bag of Words (BoW) & N-grams

- **Bag of Words**: Represents a document as an unordered multiset of word counts. It completely discards word order (\`"dog bites man"\` == \`"man bites dog"\`).
- **N-grams**: Contiguous sequences of $N$ tokens.
  - Unigrams ($N=1$): \`["not", "very", "good"]\`
  - Bigrams ($N=2$): \`["not very", "very good"]\`
  - **Tradeoff**: Higher $N$ captures local syntax and negation, but vocabulary size explodes exponentially ($O(|V|^N)$), causing severe data sparsity and memory blowup.

### TF-IDF (Term Frequency – Inverse Document Frequency)

Raw counts let common words dominate dot products. **TF-IDF** re-weights each term $t$ in document $d$ across a corpus $D$ of size $N$:

$$\\text{TF-IDF}(t, d, D) = \\text{TF}(t, d) \\times \\text{IDF}(t, D)$$

Where standard smoothed formulations (as in scikit-learn) use:

$$\\text{TF}(t, d) = \\text{count}(t, d) \\quad \\text{or} \\quad 1 + \\log(\\text{count}(t, d))$$

$$\\text{IDF}(t, D) = \\log\\left(\\frac{1 + N}{1 + \\text{df}(t)}\\right) + 1$$

- $\\text{df}(t)$ is the number of documents containing term $t$.
- Adding $+1$ in the numerator and denominator prevents division-by-zero for out-of-vocabulary terms, and adding $+1$ outside ensures terms appearing in every document still receive a non-zero weight rather than vanishing completely.
- Finally, each document vector is typically **L2-normalized** so cosine similarity reduces to a simple dot product, eliminating document length bias.

### Limitations of Sparse Representations
1. **Curse of Dimensionality**: Vectors have 50,000–500,000+ dimensions, >99.9% zeros.
2. **Orthogonality / No Semantics**: \`"car"\` and \`"automobile"\` occupy orthogonal basis axes—their dot product is \`0\`, regardless of synonymy.

---

## 3. Static Dense Word Embeddings

Static embeddings map every word $w \\in V$ to a low-dimensional dense vector $v_w \\in \\mathbb{R}^d$ (typically $d \\in [50, 300]$) grounded in the **Distributional Hypothesis** (J.R. Firth, 1957):

> *"You shall know a word by the company it keeps."*

Words appearing in similar local contexts end up close in vector space, enabling semantic arithmetic such as $\\vec{v}_{\\text{king}} - \\vec{v}_{\\text{man}} + \\vec{v}_{\\text{woman}} \\approx \\vec{v}_{\\text{queen}}$.

### Word2Vec (Mikolov et al., 2013)

Word2Vec learns embeddings via a shallow 2-layer neural network trained on a self-supervised sliding window of radius $c$ across massive unlabeled text. It defines two complementary architectures:

\`\`\`mermaid
flowchart TB
    subgraph CBOW["CBOW (Continuous Bag of Words)"]
        direction TB
        C1["Context: w(t-2), w(t-1), w(t+1), w(t+2)"] --> C2["Average Context Embeddings"]
        C2 --> C3["Predict Center Word: w(t)"]
    end
    subgraph SG["Skip-Gram"]
        direction TB
        S1["Center Word: w(t)"] --> S2["Input Embedding Lookup"]
        S2 --> S3["Predict Context Words:<br/>w(t-2), w(t-1), w(t+1), w(t+2)"]
    end
\`\`\`

- **CBOW**: Faster to train; smooths over context words, performing better on frequent words and syntactic tasks.
- **Skip-Gram**: Slower, but treats every $(w_{\\text{center}}, w_{\\text{context}})$ pair as a separate training example—producing significantly better representations for **rare words** and semantic analogies.

#### Why Negative Sampling Is Required

For Skip-Gram, predicting context word $o$ given center word $c$ via full softmax is:

$$P(o \\mid c) = \\frac{\\exp(u_o^\\top v_c)}{\\sum_{w=1}^{|V|} \\exp(u_w^\\top v_c)}$$

Computing the denominator requires summing over the entire vocabulary ($|V| \\approx 10^6$) on **every single gradient step**! **Negative Sampling (SGNS)** replaces $|V|$-way softmax with binary logistic regression: distinguish the 1 true context word $o$ from $K$ noise words ($K \\in [5, 20]$) drawn from a smoothed unigram distribution $P_n(w) \\propto U(w)^{3/4}$ (the $3/4$ power boosts rare words):

$$\\mathcal{L}_{\\text{SGNS}} = -\\log \\sigma(u_o^\\top v_c) - \\sum_{k=1}^{K} \\mathbb{E}_{w_k \\sim P_n} \\left[ \\log \\sigma(-u_{w_k}^\\top v_c) \\right]$$

This reduces per-step complexity from $O(|V| \\cdot d)$ to $O((K + 1) \\cdot d)$.

### GloVe (Global Vectors, Pennington et al., 2014)

While Word2Vec only sees local sliding windows and ignores global corpus statistics, **GloVe** directly factorizes the log global word-word co-occurrence matrix $X$ (where $X_{ij}$ is how often word $j$ appears in the context of word $i$):

$$J = \\sum_{i,j=1}^{|V|} f(X_{ij}) \\left( w_i^\\top \\tilde{w}_j + b_i + \\tilde{b}_j - \\log X_{ij} \\right)^2$$

The weighting function $f(X_{ij}) = \\min\\left(1, (X_{ij}/x_{\\max})^{0.75}\\right)$ prevents ultra-frequent co-occurrences (like \`"the"\` and \`"of"\`) from dominating the squared error loss, and ensures $f(0) = 0$ so only non-zero entries are iterated over.

### FastText (Bojanowski et al., 2017)

Word2Vec and GloVe assign one atomic vector per vocabulary word—meaning they **fail completely on Out-of-Vocabulary (OOV)** words, typos, and morphologically rich languages (German, Turkish, Finnish).

**FastText** extends Skip-Gram by representing every word as the **sum of its character n-gram vectors** (typically $n = 3$ to $6$) plus the word itself. For example, with $n=3$, \`"where"\` becomes \`<where>\` with subwords: \`<wh\`, \`whe\`, \`her\`, \`ere\`, \`re>\`.
- Even if \`"unbelievably"\` was never seen during training, FastText synthesizes a meaningful vector from \`unb\`, \`bel\`, \`liev\`, \`ably\`.

### Static Embeddings Comparison

| Method | Training Signal | Handles OOV? | Morphological Awareness | Primary Limitation |
| :--- | :--- | :--- | :--- | :--- |
| **TF-IDF** | Document/corpus term frequency | No | None (needs stemmer) | Sparse, no semantic similarity |
| **Word2Vec** | Local sliding window prediction | No | None | Polysemy collapsed into 1 vector |
| **GloVe** | Global co-occurrence matrix factorization | No | None | High memory for co-occurrence matrix |
| **FastText** | Local window + character n-grams | **Yes** | **Strong** | Larger model disk size; still static |

> **The Fundamental Ceiling of Static Embeddings (Polysemy)**: Every static embedding assigns a single fixed vector to \`"bank"\` whether the sentence is *"deposit money at the bank"* or *"sat by the river bank"*. Solving polysemy requires **contextualized embeddings** (ELMo, BERT, Transformers).

---

## 4. Production-Ready Python Implementation

Below is a self-contained implementation comparing TF-IDF cosine similarity from scratch/scikit-learn and a minimal PyTorch Skip-Gram with Negative Sampling (SGNS) trainer.

\`\`\`python
import math
from collections import Counter
import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

# ---------------------------------------------------------
# Part 1: TF-IDF Sparse Retrieval with N-grams
# ---------------------------------------------------------
corpus = [
    "Transformers use self-attention to model long-range dependencies.",
    "BM25 and TF-IDF are strong sparse baselines for keyword search.",
    "Word2Vec learns dense static embeddings using negative sampling.",
    "FastText uses character n-grams to handle out-of-vocabulary words.",
]

vectorizer = TfidfVectorizer(
    lowercase=True,
    ngram_range=(1, 2),      # Unigrams + Bigrams
    sublinear_tf=True,       # 1 + log(tf) dampens raw frequency spikes
    stop_words="english",
)
tfidf_matrix = vectorizer.fit_transform(corpus)

query = "How do embeddings handle out of vocabulary words?"
query_vec = vectorizer.transform([query])
scores = cosine_similarity(query_vec, tfidf_matrix).flatten()

for rank, idx in enumerate(np.argsort(scores)[::-1], start=1):
    print(f"Rank {rank} | Score: {scores[idx]:.4f} | Doc: {corpus[idx]}")


# ---------------------------------------------------------
# Part 2: Skip-Gram with Negative Sampling (SGNS) in PyTorch
# ---------------------------------------------------------
class SkipGramNegSampling(nn.Module):
    def __init__(self, vocab_size: int, embed_dim: int):
        super().__init__()
        # Separate input (center) and output (context) embedding tables
        self.in_embed = nn.Embedding(vocab_size, embed_dim)
        self.out_embed = nn.Embedding(vocab_size, embed_dim)
        # Uniform initialization scaled by 1 / embed_dim (Mikolov et al.)
        init_range = 0.5 / embed_dim
        self.in_embed.weight.data.uniform_(-init_range, init_range)
        self.out_embed.weight.data.zero_()

    def forward(
        self,
        center_ids: torch.Tensor,   # [B]
        pos_ids: torch.Tensor,      # [B]
        neg_ids: torch.Tensor,      # [B, K]
    ) -> torch.Tensor:
        v_c = self.in_embed(center_ids)          # [B, D]
        u_o = self.out_embed(pos_ids)            # [B, D]
        u_k = self.out_embed(neg_ids)            # [B, K, D]

        # Positive pair score: log sigmoid(u_o^T v_c)
        pos_dot = (v_c * u_o).sum(dim=-1)        # [B]
        pos_loss = F.logsigmoid(pos_dot)

        # Negative pairs score: sum_k log sigmoid(-u_k^T v_c)
        neg_dot = torch.bmm(u_k, v_c.unsqueeze(-1)).squeeze(-1)  # [B, K]
        neg_loss = F.logsigmoid(-neg_dot).sum(dim=-1)

        return -(pos_loss + neg_loss).mean()


# Quick forward-pass verification
torch.manual_seed(42)
model = SkipGramNegSampling(vocab_size=1000, embed_dim=64)
centers = torch.tensor([12, 45, 78, 99])
positives = torch.tensor([15, 48, 80, 102])
negatives = torch.randint(0, 1000, (4, 5))  # K=5 negative samples per pair
loss = model(centers, positives, negatives)
print(f"SGNS Loss: {loss.item():.4f}")
\`\`\`
`,
      keyConcepts: [
        'Lemmatization uses POS tags and morphological dictionaries; stemming applies fast heuristic suffix rules',
        'TF-IDF balances local term frequency against corpus-wide inverse document frequency',
        'Distributional Hypothesis: words in similar contexts share semantic similarity',
        'Word2Vec Negative Sampling replaces O(|V|) softmax with O(K) binary classification using P(w)^0.75',
        'GloVe factorizes the global log co-occurrence matrix; FastText sums character n-grams to solve OOV',
        'Static embeddings cannot resolve polysemy (one vector per word regardless of context)',
      ],
      quickRevision: [
        'Use lemmatization when interpretability/grammar matters; stemming for ultra-fast inverted search.',
        'Never blindly strip stop words in sentiment analysis ("not good" -> "good") or QA.',
        'Skip-Gram outperforms CBOW on rare words; CBOW trains faster on frequent words.',
        'Word2Vec uses two embedding matrices (center and context) so a word does not maximize dot product with itself.',
        'FastText handles typos and unseen morphological variants via character n-gram summation.',
      ],
      commonMistakes: [
        'Fitting TfidfVectorizer on train + test combined (causes IDF data leakage). Always fit on train only.',
        'Removing negation words ("not", "no", "never") during stop-word filtering in sentiment pipelines.',
        'Using Euclidean distance instead of cosine similarity on unnormalized BoW/TF-IDF vectors (causes long documents to look dissimilar to short queries).',
        'Expecting Word2Vec or GloVe to disambiguate polysemous words like "apple" (fruit vs. company).',
      ],
      realWorldApplications: [
        'Hybrid RAG pipelines combining BM25/TF-IDF lexical search with dense semantic embeddings via Reciprocal Rank Fusion (RRF)',
        'Ultra-low-latency (<1ms) CPU spam filtering, log anomaly routing, and PII/compliance keyword classification',
        'E-commerce product catalog search and typo-tolerant query expansion using FastText subword embeddings',
      ],
      interviewQuestions: [
        {
          id: 'iq-7-1-1',
          level: 'Beginner',
          question: 'What is the difference between stemming and lemmatization, and when would you choose one over the other?',
          directAnswer:
            'Stemming heuristically chops off word suffixes to produce a root stem (often not a real word), whereas lemmatization uses part-of-speech tagging and a lexical dictionary to return the valid base dictionary form (lemma).',
          explanation:
            'Stemmers like Porter or Snowball run deterministic string-stripping rules, making them extremely fast and memory-light, but prone to over-stemming ("university" and "universe" -> "univers") and under-stemming. Lemmatizers like spaCy or WordNet inspect the word\'s syntactic role (e.g., "meeting" as a verb -> "meet", as a noun -> "meeting") to preserve linguistic accuracy at the cost of higher CPU latency.',
          realWorldContext:
            'Search engines like Elasticsearch use lightweight stemmers when indexing millions of documents per second, whereas clinical NLP and legal entity extraction pipelines use lemmatizers to avoid conflating distinct terms.',
          followUps: [
            'Do modern LLMs use stemming or lemmatization?',
            'How does stop-word removal interact with sentiment analysis?',
          ],
          commonMistakes: [
            'Claiming lemmatization is always better without mentioning its POS-tagging compute overhead.',
            'Forgetting that modern subword tokenizers (BPE/WordPiece) replace both stemming and lemmatization.',
          ],
        },
        {
          id: 'iq-7-1-2',
          level: 'Intermediate',
          question: 'Why does TF-IDF work well for keyword retrieval, and where does it fundamentally fail compared to dense embeddings?',
          directAnswer:
            'TF-IDF rewards terms that appear frequently in a specific document while penalizing terms that appear across almost all documents, excelling at exact lexical matching; however, it treats every word as an orthogonal dimension, failing completely on synonyms and paraphrasing.',
          explanation:
            'In TF-IDF space, "error 504" matches "error 504" with high precision because the IDF of "504" is very large. However, "cardiac arrest" and "heart attack" share zero vocabulary overlap, producing a cosine similarity of 0.0. Dense embeddings map semantically related phrases near each other in continuous space, though they can struggle with exact rare identifiers.',
          realWorldContext:
            'Production enterprise RAG systems almost universally deploy Hybrid Search: BM25 (a probabilistic refinement of TF-IDF with term saturation and length normalization) paired with dense vector search.',
          followUps: [
            'How does BM25 improve upon raw TF-IDF?',
            'Why should you apply sublinear TF scaling (1 + log(tf))?',
          ],
          commonMistakes: [
            'Assuming dense embeddings strictly replace TF-IDF/BM25 in all retrieval tasks.',
            'Forgetting L2 normalization when computing similarity across documents of varying lengths.',
          ],
        },
        {
          id: 'iq-7-1-3',
          level: 'Advanced',
          question: 'Why does Word2Vec use Negative Sampling with the 3/4 unigram power, and why does it maintain two separate embedding matrices?',
          directAnswer:
            'Negative sampling reduces per-step training cost from O(|V|) full softmax to O(K) binary logistic steps; raising unigram probabilities to the 3/4 power boosts rare words as negative samples; and two matrices prevent a word from trivially maximizing its own dot product.',
          explanation:
            'In Skip-Gram, a word rarely appears in its own immediate context window. If center and context shared a single matrix W, maximizing u_o^T v_c would push self-similarity v_c^T v_c high while distorting co-occurrence geometry. Separate matrices (W_in, W_out) allow asymmetric center-context dot products (and are often averaged at inference). The 3/4 exponent in P_n(w) ∝ U(w)^0.75 empirically outperforms both uniform sampling and raw unigram frequency by sampling moderately rare words more often.',
          codeExample: `# Smoothed unigram negative sampling distribution
counts = np.array([10000, 500, 10], dtype=np.float64)
probs_raw = counts / counts.sum()
probs_34 = (counts ** 0.75) / (counts ** 0.75).sum()
# Rare word (count=10) gets ~5x higher sampling probability under 0.75 power`,
          codeLanguage: 'python',
          realWorldContext:
            'The exact same contrastive negative-sampling paradigm powers modern dense retrieval models (DPR, E5, BGE) via InfoNCE loss and in-batch negatives.',
          followUps: [
            'How does Hierarchical Softmax compare to Negative Sampling?',
            'What is the mathematical relationship between SGNS and PMI matrix factorization (Levy & Goldberg, 2014)?',
          ],
          commonMistakes: [
            'Saying negative sampling approximates exact softmax probabilities (it actually optimizes a shifted PMI objective, not normalized probabilities).',
          ],
        },
        {
          id: 'iq-7-1-4',
          level: 'Senior',
          question: 'How would you architect a high-throughput multilingual search & classification system where OOV slang, typos, and domain SKUs are common, under a 5ms latency SLA?',
          directAnswer:
            'Combine a BM25 lexical index (for exact SKUs/codes) with quantized FastText subword embeddings (for typo/OOV resilience and multilingual morphology) feeding a lightweight linear/MLP classifier or HNSW ANN index, avoiding heavy Transformer inference on the hot path.',
          explanation:
            'Under a strict 5ms P99 CPU latency budget, running a 110M-parameter Transformer encoder per query is infeasible without GPU batching. FastText represents any unseen typo or compound word by summing character 3–6 gram vectors in O(L) table lookups (<0.2ms on CPU) and can be quantized (PQ/int8) to fit in RAM. Pairing FastText semantic features with BM25 exact-match scores handles both lexical SKUs and noisy user queries cleanly.',
          realWorldContext:
            'Meta originally built FastText specifically for billion-scale text classification and tag prediction where deep neural models were too slow to serve.',
          followUps: [
            'When would you introduce a distilled Transformer reranker (e.g., MiniLM cross-encoder) into this pipeline?',
            'How do you prevent vocabulary/hash collisions when compressing FastText buckets?',
          ],
          commonMistakes: [
            'Proposing an LLM API call or unquantized BERT model without checking the 5ms latency math.',
            'Ignoring exact-match SKU failure modes of purely dense embeddings.',
          ],
        },
      ],
      quiz: [
        {
          id: 'q-7-1-1',
          question: 'Which static embedding method can generate a meaningful vector for an unseen Out-of-Vocabulary (OOV) word at inference time?',
          options: [
            'Word2Vec CBOW',
            'Word2Vec Skip-Gram',
            'GloVe',
            'FastText',
          ],
          correctIndex: 3,
          explanation:
            'FastText represents each word as the sum of its character n-gram embeddings, allowing it to compose vectors for unseen words, typos, and rare morphological forms.',
        },
        {
          id: 'q-7-1-2',
          question: 'What is the primary limitation shared by Word2Vec, GloVe, and FastText?',
          options: [
            'They produce high-dimensional sparse vectors',
            'They cannot be used with cosine similarity',
            'They assign a single static vector per word, failing to handle polysemy',
            'They require labeled training data',
          ],
          correctIndex: 2,
          explanation:
            'All static embeddings map a word type to one fixed vector regardless of surrounding context, collapsing distinct meanings of polysemous words like "bank" or "bat".',
        },
        {
          id: 'q-7-1-3',
          question: 'In Word2Vec Skip-Gram with Negative Sampling (SGNS), what is the computational complexity per training pair?',
          options: [
            'O(|V| * d)',
            'O((K + 1) * d)',
            'O(|V|^2)',
            'O(d^2 * log|V|)',
          ],
          correctIndex: 1,
          explanation:
            'SGNS updates only 1 positive context vector and K sampled negative vectors of dimension d, reducing complexity from O(|V| * d) to O((K + 1) * d).',
        },
      ],
      flashcards: [
        {
          id: 'fc-7-1-1',
          front: 'Distributional Hypothesis',
          back: 'Words that occur in similar linguistic contexts tend to have similar meanings ("You shall know a word by the company it keeps"). Foundation of Word2Vec, GloVe, and LLM embeddings.',
          tag: 'NLP Theory',
        },
        {
          id: 'fc-7-1-2',
          front: 'Stemming vs. Lemmatization',
          back: 'Stemming uses fast heuristic suffix-stripping rules (may produce non-words like "studi"). Lemmatization uses POS tagging + morphological dictionaries to return valid dictionary lemmas ("study").',
          tag: 'Preprocessing',
        },
        {
          id: 'fc-7-1-3',
          front: 'Skip-Gram vs. CBOW',
          back: 'CBOW predicts the center word from averaged context (faster, good for frequent words). Skip-Gram predicts context words from the center word (slower, much better for rare words).',
          tag: 'Word2Vec',
        },
        {
          id: 'fc-7-1-4',
          front: 'Why GloVe uses weighting function f(X_ij)',
          back: 'Caps the influence of ultra-frequent co-occurrences (like "the" + "of") using min(1, (X_ij / x_max)^0.75) and sets f(0) = 0 so zero entries are ignored.',
          tag: 'GloVe',
        },
      ],
    },
    {
      id: 'ch-7-2',
      moduleId: 'm07-nlp',
      number: '7.2',
      title: 'Neural NLP, Seq2Seq & Evolution to Transformers',
      subtitle: 'Core NLP tasks, recurrent language models, Seq2Seq attention, BLEU/ROUGE, and why Transformers won',
      difficulty: 'Intermediate',
      estimatedMinutes: 95,
      prerequisites: ['Chapter 7.1', 'RNNs & LSTMs', 'Cross-Entropy Loss'],
      topicsCovered: [
        'Core NLP Tasks: Classification, Sentiment, POS Tagging, NER',
        'Statistical vs. Neural Language Modeling & Perplexity',
        'Seq2Seq Encoder-Decoder Architecture & the Information Bottleneck',
        'Bahdanau (Additive) vs. Luong (Multiplicative) Attention',
        'Generation Evaluation Metrics: BLEU & ROUGE',
        'Why Transformers Replaced RNNs/LSTMs',
      ],
      content: `## 1. Taxonomy of Core NLP Tasks

Before general-purpose LLMs unified NLP into next-token prediction, practitioners built specialized neural heads for distinct task formulations:

| Task | Formulation | Output Granularity | Example |
| :--- | :--- | :--- | :--- |
| **Text Classification** | Sequence -> Single Label | Document / Sentence | Support ticket routing (\`Billing\`, \`Infra\`, \`Auth\`) |
| **Sentiment Analysis** | Sequence -> Polarity / Score | Document / Aspect | *"Battery is great (+), screen is dim (-)"* |
| **POS Tagging** | Sequence -> Sequence (1:1) | Every Token | \`"Book"\` [VERB] \`"that"\` [DET] \`"flight"\` [NOUN] |
| **Named Entity Recognition (NER)** | BIO Tagging (1:1) | Token Spans | \`[Google](B-ORG) [Cloud](I-ORG) in [London](B-LOC)\` |
| **Language Modeling (LM)** | Autoregressive $P(x_t \\mid x_{<t})$ | Next Token | Autocomplete, text generation, speech reranking |
| **Seq2Seq (Translation / Summarization)** | Sequence -> Variable Sequence | Variable Target Tokens | English -> French, Long Article -> 3-Bullet Summary |

### BIO Tagging in NER
Token-level span extraction uses the **BIO** scheme (\`B-\` Beginning of entity, \`I-\` Inside entity, \`O\` Outside). Classical neural NER stacked a **BiLSTM + CRF (Conditional Random Field)** layer so the model enforced global transition constraints (e.g., an \`I-ORG\` tag cannot legally follow \`B-PER\`).

---

## 2. Language Modeling & Perplexity

A **Language Model** assigns a probability to any token sequence $X = (x_1, x_2, \\dots, x_T)$ via the chain rule of probability:

$$P(x_1, \\dots, x_T) = \\prod_{t=1}^{T} P(x_t \\mid x_1, \\dots, x_{t-1})$$

- **N-gram LMs** approximate history with a Markov assumption $P(x_t \\mid x_{t-n+1}, \\dots, x_{t-1})$ and suffer from exponential sparsity (requiring Kneser-Ney smoothing).
- **Neural LMs (RNN/LSTM)** compress unbounded history into a continuous hidden state $h_t = f(h_{t-1}, e(x_t))$, generalizing across semantically similar histories.

### Perplexity (PPL)
The standard intrinsic metric for language models is **Perplexity**—the exponentiated average negative log-likelihood (cross-entropy loss):

$$\\text{PPL}(X) = \\exp\\left( -\\frac{1}{T} \\sum_{t=1}^{T} \\log P(x_t \\mid x_{<t}) \\right) = \\exp(\\mathcal{L}_{\\text{CE}})$$

- **Intuition**: A perplexity of \`12\` means that at each token step, the model is as uncertain as if it were choosing uniformly among \`12\` equally likely next words. Lower is better.
- **Warning**: Perplexity is **only comparable between models sharing the exact same tokenizer/vocabulary**.

---

## 3. Seq2Seq Architecture & The Attention Bottleneck

Introduced by Sutskever et al. (2014) for machine translation, **Sequence-to-Sequence (Seq2Seq)** models pair two RNNs/LSTMs:
1. **Encoder**: Reads source tokens $(x_1, \\dots, x_S)$ sequentially and compresses the entire source sentence into its final hidden state $h_S$ (the **context vector** $c$).
2. **Decoder**: Initializes its hidden state with $c = h_S$ and generates target tokens $(y_1, \\dots, y_T)$ autoregressively, trained using **Teacher Forcing** (feeding ground-truth $y_{t-1}$ during training instead of predicted $\\hat{y}_{t-1}$).

### The Information Bottleneck Problem

Forcing a 5-word sentence and a 200-word paragraph into the **same fixed-size vector** $c \\in \\mathbb{R}^{512}$ creates a catastrophic information bottleneck: early source tokens are overwritten by recurrent updates, causing BLEU scores to collapse on sentences longer than ~25–30 words.

### Attention: Breaking the Bottleneck (Bahdanau 2014, Luong 2015)

Instead of discarding intermediate encoder states $(h_1, \\dots, h_S)$, **Attention** lets the decoder dynamically query **all** encoder hidden states at every decoding step $t$:

\`\`\`mermaid
flowchart LR
    subgraph Encoder["Encoder (BiLSTM)"]
        X1["x1"] --> H1["h1"]
        X2["x2"] --> H2["h2"]
        X3["x3"] --> H3["h3"]
        H1 --> H2 --> H3
    end
    subgraph Attn["Dynamic Attention Step t"]
        H1 --> A["Alignment Scores e(t,i)<br/>+ Softmax Weights α(t,i)"]
        H2 --> A
        H3 --> A
        St["Decoder State s(t)"] --> A
        A --> Ct["Context Vector<br/>c(t) = Σ α(t,i) * h(i)"]
    end
    subgraph Decoder["Decoder"]
        Ct --> Out["Concat [s(t); c(t)] -> Predict y(t)"]
    end
\`\`\`

At decoder step $t$ with state $s_t$:
1. **Score** every encoder state $h_i$:
   - *Bahdanau (Additive)*: $e_{t,i} = v_a^\\top \\tanh(W_a s_{t-1} + U_a h_i)$
   - *Luong (Multiplicative / Dot)*: $e_{t,i} = s_t^\\top W_a h_i$ (faster via matrix multiplication—direct ancestor of Transformer Q/K attention!)
2. **Normalize** via Softmax: $\\alpha_{t,i} = \\frac{\\exp(e_{t,i})}{\\sum_{j=1}^S \\exp(e_{t,j})}$
3. **Weighted Sum**: $c_t = \\sum_{i=1}^S \\alpha_{t,i} h_i$

This gives the decoder a **direct gradient shortcut** to any source token regardless of distance!

---

## 4. Evaluating Generated Text: BLEU & ROUGE

Unlike classification accuracy, text generation has many valid outputs. Classical evaluation relies on n-gram overlap against human reference texts.

| Metric | Primary Domain | Core Focus | Formula Intuition |
| :--- | :--- | :--- | :--- |
| **BLEU** (Bilingual Evaluation Understudy) | Machine Translation | **Modified N-gram Precision** + Brevity Penalty | Geometric mean of clipped 1–4 gram precisions penalized if candidate is shorter than reference |
| **ROUGE-N** (Recall-Oriented Understudy for Gisting Evaluation) | Summarization | **N-gram Recall** (and F1) | Fraction of reference n-grams captured by the generated summary |
| **ROUGE-L** | Summarization / QA | **Longest Common Subsequence (LCS)** | Captures sentence-level word order without requiring contiguous matches |

### Why Clipped Precision & Brevity Penalty Matter in BLEU
- Without clipping, outputting \`"the the the the"\` would get 100% unigram precision if \`"the"\` appears once in the reference. BLEU clips each n-gram count to its maximum count in the reference.
- Without a **Brevity Penalty** ($\\text{BP} = \\min(1, e^{1 - r/c})$), a model could output a single common word \`"the"\` and score 100% precision.

> **Modern Limitation**: Both BLEU and ROUGE measure **surface lexical overlap**, not meaning. \`"The dog did not eat"\` and \`"The dog ate"\` have high overlap despite opposite semantics; valid paraphrases score poorly. Modern LLM evaluation pairs them with semantic metrics (**BERTScore**) and **LLM-as-a-Judge**.

---

## 5. Why Transformers Replaced RNNs & LSTMs

In 2017, *Attention Is All You Need* (Vaswani et al.) asked a radical question: *if attention already connects every token to every other token, why keep the slow sequential RNN recurrence at all?*

| Architectural Property | RNN / LSTM | Transformer (Self-Attention) |
| :--- | :--- | :--- |
| **Training Parallelism** | **Sequential** $O(T)$ steps ($h_t$ waits for $h_{t-1}$) — underutilizes GPUs | **Fully Parallel** $O(1)$ sequential ops across all tokens — saturates GPU Tensor Cores |
| **Maximum Path Length** between token 1 and token $T$ | $O(T)$ steps (causes vanishing/exploding gradients) | **$O(1)$** direct attention edge between any pair of tokens |
| **Per-Layer Complexity** (seq length $T$, dim $d$) | $O(T \\cdot d^2)$ | $O(T^2 \\cdot d)$ (quadratic in $T$, mitigated by FlashAttention) |
| **Scaling Law Behavior** | Plateaus early; hard to scale beyond ~1B params | Scales smoothly across orders of magnitude in compute, data, and parameters (1T+) |

Because GPUs are massively parallel matrix-multiplication engines, removing sequential recurrence unlocked **100x–1000x larger pretraining runs**, directly giving birth to BERT, GPT, and modern Foundation Models.

---

## 6. PyTorch Implementation: Luong Dot-Product Attention

\`\`\`python
import torch
import torch.nn as nn
import torch.nn.functional as F


class LuongAttention(nn.Module):
    """Multiplicative (general) attention between decoder state and encoder outputs."""

    def __init__(self, hidden_dim: int):
        super().__init__()
        self.W_a = nn.Linear(hidden_dim, hidden_dim, bias=False)

    def forward(
        self,
        decoder_hidden: torch.Tensor,   # [B, H]
        encoder_outputs: torch.Tensor,  # [B, S, H]
        src_mask: torch.Tensor | None = None,  # [B, S] True for valid tokens
    ) -> tuple[torch.Tensor, torch.Tensor]:
        # Project encoder outputs: [B, S, H]
        projected_enc = self.W_a(encoder_outputs)

        # Alignment scores: e_{t,i} = s_t^T (W_a h_i) -> [B, S]
        scores = torch.bmm(projected_enc, decoder_hidden.unsqueeze(-1)).squeeze(-1)

        # Mask padding tokens before softmax so they receive 0 weight
        if src_mask is not None:
            scores = scores.masked_fill(~src_mask, float("-inf"))

        attn_weights = F.softmax(scores, dim=-1)  # [B, S]

        # Context vector: weighted sum of encoder states -> [B, H]
        context = torch.bmm(attn_weights.unsqueeze(1), encoder_outputs).squeeze(1)
        return context, attn_weights


# Example usage
torch.manual_seed(0)
B, S, H = 2, 6, 32
attn = LuongAttention(hidden_dim=H)
dec_h = torch.randn(B, H)
enc_out = torch.randn(B, S, H)
mask = torch.tensor([
    [True, True, True, True, False, False],
    [True, True, True, True, True, True],
])

context, weights = attn(dec_h, enc_out, mask)
print("Context shape:", context.shape)             # [2, 32]
print("Padded weights (should be 0):", weights[0, 4:].tolist())
\`\`\`
`,
      keyConcepts: [
        'Language models factorize sequence probability via the chain rule; Perplexity = exp(Cross-Entropy Loss)',
        'Seq2Seq compresses variable source sequences into a fixed context vector, creating an information bottleneck',
        'Bahdanau (additive) and Luong (multiplicative) attention let decoders attend directly to all encoder states',
        'BLEU measures clipped n-gram precision with a brevity penalty; ROUGE measures n-gram recall and LCS',
        'Transformers eliminated RNN sequential bottlenecks, enabling O(1) path length and massive GPU parallelization',
      ],
      quickRevision: [
        'Lower perplexity = better language model, but only compare models with identical tokenizers.',
        'Teacher forcing accelerates Seq2Seq training but introduces exposure bias at inference time.',
        'Mask padding tokens with -inf BEFORE softmax so padded positions get exactly 0.0 attention weight.',
        'BLEU is precision-oriented (translation); ROUGE is recall-oriented (summarization).',
        'RNNs have O(T) sequential operations and O(T) path length; Transformers have O(1) for both at the cost of O(T^2) attention memory.',
      ],
      commonMistakes: [
        'Comparing perplexity values across two LLMs that use different vocabularies or tokenizers.',
        'Zeroing out padding positions AFTER softmax instead of setting logits to -inf BEFORE softmax (leaves probability mass summing to <1).',
        'Using BLEU or ROUGE alone to evaluate open-ended LLM chat or reasoning responses.',
        'Confusing encoder-decoder cross-attention (Bahdanau/Luong) with self-attention (tokens attending to the same sequence).',
      ],
      realWorldApplications: [
        'Neural Machine Translation (NMT) and real-time speech-to-text transcription (Whisper uses Transformer encoder-decoder cross-attention)',
        'Domain-specific NER pipelines extracting entities (drugs, dosages, tickers) from clinical notes and SEC filings',
        'Automated regression suites combining ROUGE-L with semantic similarity for summarization models',
      ],
      interviewQuestions: [
        {
          id: 'iq-7-2-1',
          level: 'Beginner',
          question: 'What is Perplexity, and why can you not directly compare the perplexity of two models with different tokenizers?',
          directAnswer:
            'Perplexity is exp(average cross-entropy loss per token), representing the effective branching factor of a language model; because it averages per token, a model with a coarser tokenizer (fewer tokens per word) evaluates a different probability space than a finer tokenizer.',
          explanation:
            'If Tokenizer A splits "unbelievable" into 1 token and Tokenizer B splits it into 3 subwords ("un", "believ", "able"), Tokenizer B gets two easy high-probability continuation steps, artificially lowering its per-token perplexity even if the joint probability of the full string is identical. Fair comparison across tokenizers requires Bits-Per-Byte (BPB) or word-level perplexity.',
          realWorldContext:
            'Frontier LLM labs (OpenAI, Meta, Google) evaluate pretraining checkpoints across tokenizer changes using Bits-Per-Byte (BPB) on standardized held-out corpora.',
          followUps: [
            'How do you compute Bits-Per-Byte from cross-entropy loss?',
            'Can a model with lower perplexity still hallucinate more?',
          ],
          commonMistakes: [
            'Comparing raw perplexity between GPT-4 (100k vocab) and Llama 2 (32k vocab) without normalizing by bytes.',
          ],
        },
        {
          id: 'iq-7-2-2',
          level: 'Intermediate',
          question: 'Explain the Seq2Seq information bottleneck and how Bahdanau/Luong attention solved it.',
          directAnswer:
            'Vanilla Seq2Seq forces the entire source sequence into a single fixed-length final encoder hidden state, losing early information on long inputs; attention removes this bottleneck by letting the decoder compute a dynamic weighted sum over all encoder hidden states at every output step.',
          explanation:
            'Without attention, gradients from the decoder must backpropagate through all T decoder steps and all S encoder steps sequentially, causing vanishing gradients for early source words. Attention creates a direct O(1) gradient highway between each generated target token and its aligned source tokens, dramatically stabilizing translation quality on long sentences.',
          realWorldContext:
            'Luong multiplicative attention (dot product between query and key states) directly inspired Scaled Dot-Product Attention in the 2017 Transformer paper.',
          followUps: [
            'What is the difference between Bahdanau additive attention and Luong multiplicative attention?',
            'What is exposure bias caused by Teacher Forcing?',
          ],
          commonMistakes: [
            'Saying attention removes the need for a decoder state—it augments the decoder state with a step-specific context vector.',
          ],
        },
        {
          id: 'iq-7-2-3',
          level: 'Advanced',
          question: 'Why did Transformers replace LSTMs/GRUs for large-scale language modeling despite having O(T^2) attention complexity vs. O(T) for RNNs?',
          directAnswer:
            'RNNs require O(T) sequential operations per sequence during training because h_t depends on h_{t-1}, starving GPU parallelism, whereas Transformers process all T tokens in parallel in O(1) sequential depth with O(1) maximum dependency path length.',
          explanation:
            'Modern GPUs achieve peak FLOPs on large dense matrix multiplications (GEMMs). RNN recurrence forces small sequential matrix-vector products that are memory-bandwidth bound. Transformers convert sequence modeling into giant batched GEMMs that saturate Tensor Cores, and their O(1) path length prevents gradient decay over thousands of tokens. At typical training lengths (2k–8k), the quadratic O(T^2 * d) term is small relative to the O(T * d^2) FFN projections—and FlashAttention eliminates the O(T^2) HBM memory bottleneck.',
          realWorldContext:
            'Even when modern linear-time state-space models (Mamba, RWKV) challenge Transformers at ultra-long contexts (100k+), hybrid architectures still retain attention layers for exact in-context recall.',
          followUps: [
            'At what sequence length T does O(T^2 * d) dominate O(T * d^2)?',
            'Why do RNNs struggle with exact in-context copying compared to Transformers?',
          ],
          commonMistakes: [
            'Claiming Transformers are strictly faster in asymptotic complexity without noting the O(T^2) vs O(T) tradeoff.',
          ],
        },
        {
          id: 'iq-7-2-4',
          level: 'Senior',
          question: 'You are evaluating an automated clinical summarization system. Why would relying solely on ROUGE-L be dangerous, and what evaluation stack would you build instead?',
          directAnswer:
            'ROUGE-L only measures lexical subsequence overlap and is blind to factual inversions ("patient has no fever" vs. "patient has fever"), omissions of critical dosages, and valid medical paraphrasing.',
          explanation:
            'In high-stakes domains, a summary that drops a single negation word or hallucinates a lab value can still score >0.85 ROUGE-L. A production evaluation stack should combine: (1) deterministic entity/numeric fidelity checks (NER + regex verification of dosages/labs against the source), (2) NLI-based faithfulness/entailment scoring (checking every summary claim is entailed by the source), (3) rubric-guided LLM-as-a-Judge calibrated against clinician annotations, and (4) ROUGE-L purely as a cheap regression sanity check.',
          realWorldContext:
            'Healthcare AI teams (ambient clinical scribing) track omission rate and hallucination rate as primary release gates rather than ROUGE.',
          followUps: [
            'How do you mitigate position bias and verbosity bias in LLM-as-a-Judge?',
            'How does BERTScore improve over ROUGE, and where does it still fail?',
          ],
          commonMistakes: [
            'Suggesting BERTScore alone as a complete solution—embedding similarity also struggles with negation and subtle numeric swaps.',
          ],
        },
      ],
      quiz: [
        {
          id: 'q-7-2-1',
          question: 'Why must padding positions in an attention mask be set to -inf BEFORE applying softmax?',
          options: [
            'To prevent gradient explosion in the encoder',
            'So that exp(-inf) = 0, ensuring padding tokens receive zero attention weight and valid weights sum to 1',
            'To reduce the quadratic complexity of attention to linear',
            'Because PyTorch softmax does not support zero values',
          ],
          correctIndex: 1,
          explanation:
            'Setting masked logits to -inf before softmax maps them to 0 probability while properly normalizing the remaining valid tokens so their weights sum to 1.',
        },
        {
          id: 'q-7-2-2',
          question: 'Which evaluation metric is primarily precision-focused with a brevity penalty, vs. recall-focused?',
          options: [
            'ROUGE is precision-focused; BLEU is recall-focused',
            'BLEU is precision-focused; ROUGE is recall-focused',
            'Both BLEU and ROUGE are purely precision-focused',
            'Perplexity is recall-focused; BLEU is F1-focused',
          ],
          correctIndex: 1,
          explanation:
            'BLEU computes clipped n-gram precision with a brevity penalty (standard in translation), whereas ROUGE emphasizes n-gram recall against reference summaries.',
        },
        {
          id: 'q-7-2-3',
          question: 'What is the maximum path length between any two tokens in a Transformer self-attention layer compared to an RNN?',
          options: [
            'O(log T) for Transformer vs O(T) for RNN',
            'O(1) for Transformer vs O(T) for RNN',
            'O(T) for Transformer vs O(T^2) for RNN',
            'O(1) for both',
          ],
          correctIndex: 1,
          explanation:
            'Self-attention connects every pair of tokens directly in a single step (O(1) path length), whereas an RNN must pass information sequentially across up to T recurrent steps.',
        },
      ],
      flashcards: [
        {
          id: 'fc-7-2-1',
          front: 'Perplexity Formula & Intuition',
          back: 'PPL = exp(average cross-entropy loss). Represents the effective number of equally likely next tokens the model is choosing between at each step. Lower is better.',
          tag: 'Language Modeling',
        },
        {
          id: 'fc-7-2-2',
          front: 'Seq2Seq Information Bottleneck',
          back: 'Compressing an entire variable-length source sentence into a single fixed-size final encoder hidden state causes early tokens to be forgotten on long sequences.',
          tag: 'Seq2Seq',
        },
        {
          id: 'fc-7-2-3',
          front: 'Teacher Forcing & Exposure Bias',
          back: 'Training a decoder by feeding ground-truth previous tokens instead of its own predictions. Speeds convergence, but creates a train/inference mismatch (exposure bias) when errors compound at inference.',
          tag: 'Training Dynamics',
        },
        {
          id: 'fc-7-2-4',
          front: 'BLEU vs. ROUGE',
          back: 'BLEU = clipped n-gram precision + brevity penalty (Machine Translation). ROUGE = n-gram recall / Longest Common Subsequence (Summarization). Both miss semantic paraphrasing and negation.',
          tag: 'Evaluation',
        },
      ],
    },
  ],
};
