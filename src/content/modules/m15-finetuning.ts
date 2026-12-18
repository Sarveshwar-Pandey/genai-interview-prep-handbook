import type { Module } from '../../types/curriculum';

export const module15Finetuning: Module = {
  id: 'm15',
  number: 15,
  slug: 'finetuning-optimization',
  title: 'Fine-Tuning, Alignment & Inference Optimization',
  shortTitle: 'Fine-Tuning & Optimization',
  description:
    'Master supervised fine-tuning (SFT), dataset engineering, parameter-efficient fine-tuning (LoRA, QLoRA), preference alignment (RLHF, DPO), quantization, distillation, and high-throughput LLM serving with vLLM and PagedAttention.',
  phase: 'Agentic & Production AI',
  difficulty: 'Advanced',
  estimatedHours: 8,
  prerequisites: [
    'Transformer Architecture & Attention Mechanisms',
    'PyTorch Fundamentals & GPU Memory Basics',
    'Prompt Engineering & RAG Architectures',
  ],
  chapters: [
    {
      id: 'm15-c1',
      moduleId: 'm15',
      number: '15.1',
      title: 'Fine-Tuning Fundamentals, SFT & Dataset Engineering',
      subtitle:
        'Pretraining vs. post-training, instruction tuning, domain adaptation, dataset curation pipelines, and the Fine-Tuning vs. RAG vs. Prompting decision framework',
      difficulty: 'Intermediate',
      estimatedMinutes: 75,
      prerequisites: [
        'LLM Pretraining Objectives (Causal LM)',
        'Tokenization & Chat Templates',
        'RAG Architecture Fundamentals',
      ],
      topicsCovered: [
        'Pretraining vs. Continued Pretraining vs. Supervised Fine-Tuning (SFT)',
        'Instruction Tuning, Domain Adaptation & Transfer Learning',
        'Loss Masking on Assistant Tokens (Completion-Only Loss)',
        'Dataset Curation, Deduplication (Exact & MinHash LSH) & Quality Filtering',
        'ChatML / Harmony Formatting & Stratified Train/Validation/Test Splits',
        'Decision Framework: Prompt Engineering vs. RAG vs. Fine-Tuning',
      ],
      content: `## Pretraining vs. Fine-Tuning: Shifting Distributions, Not Just Adding Facts

Large Language Models are trained in distinct stages. **Pretraining** optimizes a randomly initialized Transformer over trillions of tokens using next-token prediction (causal language modeling loss) to learn grammar, world knowledge, reasoning patterns, and code structure. The resulting **base model** is a document completer, not an assistant—if you ask it a question, it may continue by generating more questions rather than answering.

**Fine-tuning** is a form of **transfer learning** that adapts these pretrained weights to a narrower target distribution at a fraction of the compute cost:

1. **Continued Pretraining (Domain Adaptation / DAPT)**: Resumes causal language modeling on unlabeled domain-specific corpora (e.g., 50B tokens of proprietary legal filings, semiconductor RTL manuals, or biomedical literature). Every token contributes to the cross-entropy loss. This injects deep domain vocabulary and stylistic priors.
2. **Supervised Fine-Tuning (SFT) / Instruction Tuning**: Trains on curated \`(prompt, ideal_response)\` pairs formatted with a chat template. Crucially, SFT applies **completion-only loss masking** (setting prompt token labels to \`-100\` in PyTorch \`CrossEntropyLoss\`) so gradients only update weights to predict the assistant's response, not the user's prompt.

\`\`\`mermaid
flowchart LR
    A["Raw Web & Code Corpus (Trillions of Tokens)"] --> B["Pretraining (Causal LM)"]
    B --> C["Base Model"]
    C --> D["Continued Pretraining (Unlabeled Domain Corpus)"]
    C --> E["Supervised Fine-Tuning (Curated Prompt/Response Pairs)"]
    D --> E
    E --> F["SFT Model"]
    F --> G["Preference Alignment (RLHF / DPO / GRPO)"]
    G --> H["Production Instruct Model"]
\`\`\`

### Catastrophic Forgetting and the Alignment Tax

When updating pretrained weights aggressively on a narrow dataset, the model can overwrite general capabilities—a phenomenon called **catastrophic forgetting**. Mitigations include:
- Mixing 5–15% general-purpose instruction data (replay buffer) into your domain SFT dataset.
- Using a low learning rate (typically \`1e-5\` to \`2e-5\` for full SFT, \`1e-4\` to \`2e-4\` for LoRA) with cosine decay and warmup.
- Training for only **1 to 3 epochs**—memorizing a small SFT set beyond 3 epochs usually degrades out-of-distribution generalization.

---

## When to Use Prompt Engineering vs. RAG vs. Fine-Tuning

A common senior-level engineering mistake is jumping straight to fine-tuning to teach an LLM new facts. **Fine-tuning is best for changing behavior, format, tone, latency, and specialized reasoning; RAG is best for injecting dynamic, verifiable knowledge.**

| Dimension | Prompt Engineering | RAG (Retrieval-Augmented Generation) | Fine-Tuning (SFT / PEFT) |
| :--- | :--- | :--- | :--- |
| **Primary Strength** | Rapid iteration, zero training cost | Dynamic, up-to-date, cited knowledge | Consistent style, schema adherence, domain reasoning, latency/cost reduction |
| **Knowledge Freshness** | Context window only | Real-time (update vector/search index) | Static (frozen at training cutoff) |
| **Hallucination Control** | Moderate | High (grounding + citations) | Low for new facts; high for format/refusal behavior |
| **Inference Latency & Cost** | Higher (long system prompts & few-shot examples) | Higher (retrieval + long context tokens) | **Lowest** (short prompts, smaller distilled/fine-tuned model) |
| **Data Requirement** | 0–20 examples | Unstructured documents / KB | 500–50,000+ high-quality curated pairs |
| **Typical Use Cases** | Prototyping, general workflows | Enterprise Q&A, support, legal search | Strict JSON/SQL/tool-call syntax, brand voice, medical coding, distilling 70B → 8B |

> **Production Pattern: RAG + Fine-Tuning Together.** Many mature production systems combine both—fine-tuning an 8B model specifically to synthesize retrieved chunks faithfully, emit inline citations, and say *"I don't know"* when context is insufficient (known as **RAFT: Retrieval-Augmented Fine-Tuning**).

---

## Dataset Engineering: Quality Beats Volume

The LIMA paper (*Less Is More for Alignment*) demonstrated that **1,000 meticulously curated examples** can outperform 50,000 noisy scraped examples. In SFT, bad data actively teaches the model bad habits (verbosity, sycophancy, broken JSON, hallucinations).

### The 5-Stage Dataset Curation Pipeline

1. **Collection & Synthetic Generation**: Combine production logs (human-verified), domain expert annotations, and **rejection sampling** (generate $N$ completions from a frontier teacher model, filter with deterministic verifiers like unit tests or JSON schema validators, and keep only passing traces).
2. **Deduplication**:
   - **Exact deduplication**: SHA-256 hash of normalized text.
   - **Near-deduplication**: **MinHash + Locality-Sensitive Hashing (LSH)** with Jaccard similarity threshold (e.g., \`0.85\`) to eliminate templated duplicates that cause overfitting.
   - **Semantic deduplication**: Embed prompts with a sentence encoder and cluster with cosine similarity > \`0.92\` to maximize topic diversity.
3. **Quality & Safety Filtering**: Remove truncated outputs, PII (emails, SSNs, API keys), refusal boilerplate, and low-perplexity/repetitive loops. Score remaining pairs with an LLM-as-a-Judge rubric.
4. **Formatting with Exact Chat Templates**: Always apply the base model's official tokenizer chat template (\`tokenizer.apply_chat_template\`). Mismatched special tokens (\`<|im_start|>\`, \`<|eot_id|>\`) between training and inference silently destroy performance.
5. **Leak-Free Train / Validation / Test Splits**:
   - Split **after** deduplication, never before (otherwise near-duplicates leak across splits and inflate validation metrics).
   - Group by **user, document, or conversation thread** (\`GroupShuffleSplit\`) so the same customer ticket or codebase never appears in both train and test.
   - Stratify across task categories and difficulty tiers.

### Complete Python Dataset Engineering & Validation Pipeline

\`\`\`python
import hashlib
import json
import re
from collections import defaultdict
from dataclasses import dataclass
from typing import Any


@dataclass
class SFTExample:
    group_id: str          # e.g., ticket_id or repo_id for leak-free splitting
    category: str          # e.g., "sql_gen", "classification", "summarization"
    messages: list[dict[str, str]]


def normalize_text(text: str) -> str:
    """Lowercase and collapse whitespace for exact deduplication."""
    return re.sub(r"\\s+", " ", text.strip().lower())


def exact_hash(messages: list[dict[str, str]]) -> str:
    payload = "||".join(f"{m['role']}:{normalize_text(m['content'])}" for m in messages)
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def contains_pii(text: str) -> bool:
    """Lightweight regex guard for emails, SSNs, and common API key prefixes."""
    patterns = [
        r"[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\\.[a-zA-Z0-9-.]+",
        r"\\b\\d{3}-\\d{2}-\\d{4}\\b",
        r"\\b(sk-[a-zA-Z0-9]{20,}|ghp_[a-zA-Z0-9]{30,})\\b",
    ]
    return any(re.search(p, text) for p in patterns)


def validate_messages(messages: list[dict[str, str]]) -> bool:
    """Verify alternating user/assistant structure and non-empty assistant output."""
    if len(messages) < 2:
        return False
    if messages[-1]["role"] != "assistant" or len(messages[-1]["content"].strip()) < 5:
        return False
    for m in messages:
        if m.get("role") not in {"system", "user", "assistant"}:
            return False
        if not m.get("content") or contains_pii(m["content"]):
            return False
    return True


def curate_and_split(
    raw_examples: list[SFTExample],
    val_ratio: float = 0.1,
    test_ratio: float = 0.1,
) -> dict[str, list[dict[str, Any]]]:
    """Deduplicate, validate, and perform group-aware stratified splits."""
    seen_hashes: set[str] = set()
    clean_by_group: dict[str, list[SFTExample]] = defaultdict(list)

    for ex in raw_examples:
        if not validate_messages(ex.messages):
            continue
        h = exact_hash(ex.messages)
        if h in seen_hashes:
            continue
        seen_hashes.add(h)
        clean_by_group[ex.group_id].append(ex)

    # Deterministic group-level assignment prevents data leakage across splits
    splits: dict[str, list[dict[str, Any]]] = {"train": [], "val": [], "test": []}
    for group_id, items in clean_by_group.items():
        bucket = int(hashlib.md5(group_id.encode("utf-8")).hexdigest(), 16) % 100
        if bucket < int(test_ratio * 100):
            target = "test"
        elif bucket < int((test_ratio + val_ratio) * 100):
            target = "val"
        else:
            target = "train"
        for item in items:
            splits[target].append({"category": item.category, "messages": item.messages})

    return splits


if __name__ == "__main__":
    sample_data = [
        SFTExample(
            group_id="doc_001",
            category="json_extraction",
            messages=[
                {"role": "system", "content": "Extract invoice fields as strict JSON."},
                {"role": "user", "content": "Invoice #4821 for $1,250.00 due 2026-05-01."},
                {"role": "assistant", "content": '{"invoice_id": "4821", "amount": 1250.0, "due_date": "2026-05-01"}'},
            ],
        ),
        # Duplicate should be dropped
        SFTExample(
            group_id="doc_001",
            category="json_extraction",
            messages=[
                {"role": "system", "content": "Extract invoice fields as strict JSON."},
                {"role": "user", "content": "Invoice #4821 for $1,250.00 due 2026-05-01."},
                {"role": "assistant", "content": '{"invoice_id": "4821", "amount": 1250.0, "due_date": "2026-05-01"}'},
            ],
        ),
    ]
    result = curate_and_split(sample_data)
    print({k: len(v) for k, v in result.items()})
\`\`\`
`,
      keyConcepts: [
        'Continued Pretraining (DAPT) adapts domain vocabulary on unlabeled text; SFT teaches instruction following on prompt-response pairs.',
        'Completion-only loss masking sets prompt token labels to -100 so the model only learns to generate assistant completions.',
        'Fine-tuning modifies model behavior, format, and latency; RAG supplies dynamic, verifiable facts.',
        'Data quality, near-deduplication (MinHash LSH), and leak-free group splits impact SFT performance far more than raw dataset size.',
        'Always serialize training and inference prompts with the exact tokenizer chat template to avoid silent special-token mismatches.',
      ],
      quickRevision: [
        'Base model = document completer; SFT model = instruction follower.',
        'Mask user/system prompt tokens with label -100 during SFT cross-entropy calculation.',
        'Use 5–15% general replay data and 1–3 epochs to prevent catastrophic forgetting.',
        'Deduplicate BEFORE splitting, and split by group_id/document_id to eliminate leakage.',
        'RAFT = fine-tuning a model specifically to ground answers in retrieved RAG chunks.',
      ],
      commonMistakes: [
        'Fine-tuning an LLM to memorize fast-changing business facts instead of using RAG.',
        'Splitting train/val before deduplication, causing near-identical examples to leak into validation and hide overfitting.',
        'Training with custom ad-hoc prompt separators (e.g., "### Instruction:") instead of the base model’s native chat template.',
        'Computing loss over system and user prompt tokens, wasting capacity on modeling user inputs instead of assistant outputs.',
      ],
      realWorldApplications: [
        'Distilling GPT-4o / Claude Sonnet reasoning traces into a fine-tuned Llama-3 8B model to cut inference costs by 15x while keeping 97% accuracy.',
        'Training a domain-specific SQL generator for proprietary enterprise data warehouses with strict schema adherence.',
        'Fine-tuning a customer support model to match brand tone, escalation rules, and structured tool-call schemas without a 4,000-token system prompt.',
      ],
      interviewQuestions: [
        {
          id: 'm15-c1-iq1',
          level: 'Beginner',
          question: 'When should you choose RAG over fine-tuning, and when is fine-tuning the better choice?',
          directAnswer:
            'Choose RAG when the model needs access to dynamic, proprietary, or verifiable facts with citations; choose fine-tuning when you need to change the model’s behavior, output format, tone, domain reasoning style, or reduce prompt length and inference latency.',
          explanation:
            'Fine-tuning updates parametric weights, which is expensive to refresh and does not guarantee factual recall or provenance. RAG keeps knowledge in an external index that updates in seconds and supports document-level permissions. Conversely, fine-tuning excels at baking in complex instructions, strict schemas, or distilling a frontier model into a fast, cheap small model.',
          realWorldContext:
            'An enterprise HR assistant answering policy questions uses RAG (policies change quarterly and require citations), whereas an automated invoice parser running 5M pages/day uses a fine-tuned 8B model for low-latency JSON extraction.',
          followUps: [
            'How can you combine RAG and fine-tuning in the same system (RAFT)?',
            'How do you decide whether prompt engineering alone is already sufficient?',
          ],
          commonMistakes: [
            'Claiming fine-tuning eliminates hallucinations—it can actually increase confident hallucinations on unfamiliar facts.',
            'Treating RAG and fine-tuning as mutually exclusive.',
          ],
        },
        {
          id: 'm15-c1-iq2',
          level: 'Intermediate',
          question: 'Why do we mask prompt tokens during Supervised Fine-Tuning (SFT), and how is it implemented in PyTorch?',
          directAnswer:
            'Prompt tokens are masked by setting their target labels to -100 (PyTorch CrossEntropyLoss ignore_index) so gradients are computed only on the assistant’s completion tokens.',
          explanation:
            'In SFT, the user prompt is conditioning context, not something the model should learn to generate. If you compute loss on long system prompts and user inputs, the majority of the gradient signal is spent memorizing repetitive prompt templates rather than improving assistant responses—which slows convergence and degrades output quality.',
          codeExample: `import torch
import torch.nn.functional as F

# Suppose prompt is tokens [0..3] and assistant response is tokens [4..6]
input_ids = torch.tensor([[101, 204, 512, 88, 901, 45, 2]])
labels = input_ids.clone()
labels[:, :4] = -100  # Mask system + user prompt tokens

# Shift logits and labels by 1 for causal next-token prediction
logits = torch.randn(1, 7, 1000)
loss = F.cross_entropy(
    logits[:, :-1, :].reshape(-1, 1000),
    labels[:, 1:].reshape(-1),
    ignore_index=-100,
)`,
          codeLanguage: 'python',
          realWorldContext:
            'In TRL’s SFTTrainer, using assistant_only_loss=True (or DataCollatorForCompletionOnlyLM) automatically masks everything up to the assistant turn header.',
          followUps: [
            'How does loss masking work in multi-turn conversations?',
            'Are there any cases where computing loss on user tokens is actually helpful?',
          ],
          commonMistakes: [
            'Masking out the EOS (<|eot_id|>) token by mistake, causing the fine-tuned model to ramble endlessly at inference.',
            'Forgetting the 1-token causal shift when writing custom training loops.',
          ],
        },
        {
          id: 'm15-c1-iq3',
          level: 'Advanced',
          question: 'Your SFT model achieves a very low validation loss (0.35), yet performs poorly on production queries. What are the most likely dataset and evaluation causes?',
          directAnswer:
            'Low validation loss with poor production performance typically indicates train/validation data leakage (near-duplicates across splits), train-serving chat template skew, distribution mismatch between synthetic training data and noisy real user queries, or overfitting to stylistic artifacts rather than task correctness.',
          explanation:
            'Cross-entropy validation loss measures token-level likelihood on held-out text, not end-to-end task accuracy. If near-duplicate prompts exist in both train and val (e.g., from splitting before MinHash deduplication), val loss drops artificially. Even without leakage, training on clean synthetic prompts while production receives messy, ambiguous user inputs creates severe covariate shift.',
          realWorldContext:
            'A team fine-tuned a coding assistant on clean LeetCode-style pairs; validation perplexity dropped 40%, but real IDE users sent partial, broken files and saw worse results than the base model.',
          followUps: [
            'How do you design an automated evaluation suite that catches this before deployment?',
            'How do you prevent catastrophic forgetting of general capabilities during domain SFT?',
          ],
          commonMistakes: [
            'Relying solely on validation cross-entropy loss instead of task-specific eval metrics (exact match, unit tests, LLM-as-a-Judge).',
            'Ignoring tokenizer special-token formatting differences between training scripts and inference servers (vLLM/TGI).',
          ],
        },
        {
          id: 'm15-c1-iq4',
          level: 'Senior',
          question: 'Design an end-to-end dataset engineering pipeline to distill a frontier model into a specialized 8B model for complex enterprise tool-calling.',
          directAnswer:
            'Generate diverse multi-turn trajectories from the frontier teacher using real anonymized schemas and edge cases, apply deterministic execution/schema verification (rejection sampling), deduplicate with MinHash + semantic clustering, mix 10% general instruction replay data, split by tool-domain/tenant group, and evaluate on held-out adversarial tool-calling suites.',
          explanation:
            'Distillation fails if you only sample happy-path single-turn calls. You must include negative examples (when NOT to call a tool, missing required arguments, tool error recovery). Deterministic verifiers—JSON schema validation, mock API execution, and state assertions—filter out subtle teacher hallucinations automatically, yielding a high-signal SFT dataset of 5k–20k verified trajectories.',
          realWorldContext:
            'Production agent platforms routinely distill Claude/GPT-4o tool-use logs into 7B–8B LoRA adapters hosted on vLLM, cutting p95 latency from 2.4s to 280ms.',
          followUps: [
            'How do you handle schema evolution when new tools are added after fine-tuning?',
            'When would you add a DPO stage on top of the distilled SFT model?',
          ],
          commonMistakes: [
            'Training only on successful tool calls and omitting error-handling or clarification turns.',
            'Overfitting to a fixed list of tool names instead of randomizing tool names/descriptions so the model generalizes to unseen schemas.',
          ],
        },
      ],
      quiz: [
        {
          id: 'm15-c1-q1',
          question: 'What is the primary purpose of setting prompt token labels to -100 during Supervised Fine-Tuning (SFT)?',
          options: [
            'To compress the KV cache during training',
            'To prevent the model from attending to the user prompt',
            'To exclude prompt tokens from cross-entropy loss so gradients only optimize assistant completions',
            'To quantize prompt embeddings to 8-bit integers',
          ],
          correctIndex: 2,
          explanation:
            'PyTorch CrossEntropyLoss ignores indices equal to -100, ensuring the model only receives gradient updates for predicting the assistant’s response tokens while still attending to the prompt.',
        },
        {
          id: 'm15-c1-q2',
          question: 'Which step MUST happen before splitting an SFT dataset into train, validation, and test sets?',
          options: [
            'Tokenizing with padding to max_length',
            'Exact and near-deduplication (e.g., MinHash LSH)',
            'Computing LoRA adapter weights',
            'Running quantization-aware training',
          ],
          correctIndex: 1,
          explanation:
            'Deduplicating after splitting allows near-identical examples to land in both train and validation splits, causing data leakage and artificially optimistic validation metrics.',
        },
        {
          id: 'm15-c1-q3',
          question: 'A fintech company wants an LLM to answer customer questions about live account balances and daily-changing fee schedules with citations. What is the best primary approach?',
          options: [
            'Full fine-tuning every night on transaction logs',
            'Continued pretraining on SQL dumps',
            'RAG / tool-calling over live APIs and indexed policy documents',
            'Increasing temperature during decoding',
          ],
          correctIndex: 2,
          explanation:
            'Live, user-specific, and frequently changing facts require retrieval/tool-calling rather than baking static knowledge into model weights.',
        },
      ],
      flashcards: [
        {
          id: 'm15-c1-fc1',
          front: 'What is Completion-Only Loss Masking in SFT?',
          back: 'Setting target labels for system and user prompt tokens to -100 so CrossEntropyLoss only computes gradients on assistant completion tokens (including the final EOS token).',
          tag: 'SFT',
        },
        {
          id: 'm15-c1-fc2',
          front: 'What is Catastrophic Forgetting and how do you mitigate it?',
          back: 'Degradation of general pretrained abilities when fine-tuning narrowly. Mitigate with 5–15% general replay data, low learning rates, 1–3 epochs, or PEFT/LoRA.',
          tag: 'Fine-Tuning',
        },
        {
          id: 'm15-c1-fc3',
          front: 'What is RAFT (Retrieval-Augmented Fine-Tuning)?',
          back: 'Fine-tuning an LLM on prompts containing both relevant and distractor retrieved chunks so it learns to ground answers accurately, cite sources, and ignore irrelevant context.',
          tag: 'Architecture',
        },
      ],
    },
    {
      id: 'm15-c2',
      moduleId: 'm15',
      number: '15.2',
      title: 'PEFT, LoRA, QLoRA, RLHF & DPO',
      subtitle:
        'Low-rank adaptation math, 4-bit NormalFloat quantization with paged optimizers, and preference alignment with PPO vs. Direct Preference Optimization',
      difficulty: 'Advanced',
      estimatedMinutes: 90,
      prerequisites: [
        'Chapter 15.1: SFT & Dataset Engineering',
        'Linear Algebra (Matrix Rank & Multiplication)',
        'PyTorch Autograd & Mixed Precision (BF16)',
      ],
      topicsCovered: [
        'Full Fine-Tuning Memory Bottlenecks vs. PEFT',
        'LoRA Math: W + (alpha/r) * B * A, Rank r, Alpha Scaling & Target Modules',
        'QLoRA: 4-bit NormalFloat (NF4), Double Quantization & Paged Optimizers',
        'RLHF Pipeline: Reward Modeling, PPO & KL Divergence Penalty',
        'Direct Preference Optimization (DPO) Closed-Form Objective vs. RLHF',
        'Runnable Python QLoRA SFT & DPO Code with Hugging Face peft and trl',
      ],
      content: `## Why PEFT? The Memory Wall of Full Fine-Tuning

In **full fine-tuning**, every weight parameter $\\theta$ is updated. With AdamW in mixed precision (BF16 weights + FP32 master weights, gradients, and two Adam moments $m, v$), training requires roughly **16–18 bytes per parameter** *before* activation memory:
- A **7B** model needs ~112–126 GB of VRAM just for weights + optimizer states.
- A **70B** model needs **>1.1 TB of VRAM** (requiring multi-node clusters).

**Parameter-Efficient Fine-Tuning (PEFT)** freezes the base pretrained weights $W_0$ and trains a tiny set of injected parameters (often 0.1%–2% of total weights). Because optimizer states and gradients are only stored for trainable parameters, VRAM drops dramatically—and you can serve dozens of task-specific adapters on top of a single shared base model in memory.

---

## LoRA (Low-Rank Adaptation): Exact Mathematics

Hu et al. hypothesized that weight updates $\\Delta W$ during fine-tuning have a low **intrinsic rank**. Instead of updating a dense weight matrix $W_0 \\in \\mathbb{R}^{d \\times k}$, LoRA freezes $W_0$ and decomposes the update into two small trainable matrices:

$$h = W_0 x + \\Delta W x = W_0 x + \\frac{\\alpha}{r} B A x$$

Where:
- $W_0 \\in \\mathbb{R}^{d \\times k}$ is frozen.
- $A \\in \\mathbb{R}^{r \\times k}$ is initialized with random Gaussian noise $\\mathcal{N}(0, \\sigma^2)$.
- $B \\in \\mathbb{R}^{d \\times r}$ is initialized to **all zeros**, guaranteeing $\\Delta W = BA = 0$ at step 0 (training starts identically to the pretrained model).
- **Rank $r \\ll \\min(d, k)$**: Controls adapter capacity (commonly \`r = 8, 16, 32, 64\`).
- **Scaling factor $\\alpha / r$**: Stabilizes gradient magnitude when you change $r$. A standard heuristic is setting \`lora_alpha = 2 * r\` (or using **rsLoRA**, which scales by $\\alpha / \\sqrt{r}$ for better stability at higher ranks).
- **Zero Inference Overhead**: After training, you can algebraically merge $W_{\\text{merged}} = W_0 + \\frac{\\alpha}{r}BA$ back into the base weights for zero extra latency!

> **Which modules should you target?** Applying LoRA only to \`q_proj\` and \`v_proj\` underperforms on complex reasoning. Modern best practice (validated by the QLoRA paper) is targeting **all linear layers**: \`["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"]\`.

---

## QLoRA: Fine-Tuning 70B Models on a Single GPU

**QLoRA** combines LoRA with three memory-saving innovations that preserve 16-bit full fine-tuning quality:

1. **4-bit NormalFloat (NF4)**: Pretrained neural network weights follow a zero-centered normal distribution. NF4 is an information-theoretically optimal 4-bit data type whose 16 quantization bins have equal expected probability mass under $\\mathcal{N}(0, 1)$, outperforming uniform INT4/FP4. Base weights are stored in NF4 and dequantized on-the-fly to BF16 during forward/backward matmuls.
2. **Double Quantization**: Quantizing weights in blocks of 64 requires a 32-bit scaling constant per block (~0.5 bits/param overhead). Double quantization quantizes those scaling constants themselves to FP8, cutting overhead to ~0.127 bits/param (saving ~3 GB on a 65B model).
3. **Paged Optimizers**: Uses NVIDIA Unified Memory to automatically page optimizer states between GPU VRAM and CPU RAM during sudden memory spikes (e.g., unusually long sequences), preventing OOM crashes.

---

## Preference Alignment: RLHF (PPO) vs. DPO

SFT teaches a model *what* good answers look like, but struggles with nuanced trade-offs (helpfulness vs. harmlessness, conciseness, avoiding subtle hallucinations) because token-level cross-entropy penalizes all wrong tokens equally. **Preference alignment** trains on comparison triples $(x, y_w, y_l)$ where $y_w$ is the preferred ("winning") response and $y_l$ is the rejected ("losing") response.

\`\`\`mermaid
flowchart TD
    subgraph RLHF ["RLHF (PPO) Pipeline"]
        S1["SFT Policy"] --> RM["Train Separate Reward Model r(x,y)"]
        S1 --> POL["Active Policy (Actor)"]
        S1 --> REF["Frozen Reference Policy"]
        POL -->|"Generate y"| RM
        RM -->|"Reward Score"| PPO["PPO Update + KL Penalty"]
        REF -->|"KL Divergence"| PPO
        PPO --> POL
    end
    subgraph DPO ["DPO Pipeline"]
        DS["Preference Pairs (x, y_w, y_l)"] --> DPOLoss["Direct Binary Cross-Entropy Loss"]
        S2["SFT Policy (Trainable)"] --> DPOLoss
        R2["Frozen Reference Policy"] --> DPOLoss
    end
\`\`\`

### The DPO Objective

Rafailov et al. proved that the optimal RLHF policy has a closed-form relationship to the reward function, allowing us to eliminate the separate Reward Model and PPO loop entirely:

$$\\mathcal{L}_{\\text{DPO}}(\\pi_\\theta; \\pi_{\\text{ref}}) = -\\mathbb{E}_{(x, y_w, y_l)} \\left[ \\log \\sigma \\left( \\beta \\log \\frac{\\pi_\\theta(y_w|x)}{\\pi_{\\text{ref}}(y_w|x)} - \\beta \\log \\frac{\\pi_\\theta(y_l|x)}{\\pi_{\\text{ref}}(y_l|x)} \\right) \\right]$$

Intuitively, DPO increases the relative log-probability of $y_w$ over $y_l$ compared to the frozen reference model $\\pi_{\\text{ref}}$, while $\\beta$ (typically \`0.1\`–\`0.5\`) controls how tightly the policy stays anchored to $\\pi_{\\text{ref}}$.

| Feature | RLHF (PPO) | DPO (Direct Preference Optimization) | GRPO (Group Relative Policy Optimization) |
| :--- | :--- | :--- | :--- |
| **Models in Memory** | 4 (Actor, Critic, Reference, Reward) | 2 (Policy, Reference — or 1 with LoRA adapter toggle) | 2 (Policy, Reference) + deterministic verifier |
| **Training Stability** | Hard (hyperparameter sensitive, reward hacking) | High (standard supervised-style gradient descent) | High (no critic network needed) |
| **Data Type** | Online rollouts + Reward Model | Offline preference pairs $(x, y_w, y_l)$ | Online group rollouts + verifiable rewards (math/code) |
| **Best Use Case** | Frontier-scale general alignment | Fast, practical enterprise preference tuning | Reasoning models (e.g., DeepSeek-R1 style) |

---

## Practical QLoRA SFT + DPO Implementation in Python (\`peft\` & \`trl\`)

\`\`\`python
import torch
from datasets import Dataset
from peft import LoraConfig, prepare_model_for_kbit_training
from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig
from trl import DPOConfig, DPOTrainer, SFTConfig, SFTTrainer

MODEL_ID = "meta-llama/Llama-3.1-8B-Instruct"


def load_qlora_base(model_id: str):
    """Load a 4-bit NF4 quantized base model with double quantization."""
    bnb_config = BitsAndBytesConfig(
        load_in_4bit=True,
        bnb_4bit_quant_type="nf4",
        bnb_4bit_use_double_quant=True,
        bnb_4bit_compute_dtype=torch.bfloat16,
    )
    tokenizer = AutoTokenizer.from_pretrained(model_id)
    tokenizer.pad_token = tokenizer.eos_token
    tokenizer.padding_side = "right"

    model = AutoModelForCausalLM.from_pretrained(
        model_id,
        quantization_config=bnb_config,
        device_map="auto",
        attn_implementation="sdpa",
    )
    model = prepare_model_for_kbit_training(model, use_gradient_checkpointing=True)
    return model, tokenizer


def build_lora_config() -> LoraConfig:
    """Target all attention and MLP linear projections for maximum quality."""
    return LoraConfig(
        r=16,
        lora_alpha=32,
        lora_dropout=0.05,
        bias="none",
        task_type="CAUSAL_LM",
        target_modules=[
            "q_proj", "k_proj", "v_proj", "o_proj",
            "gate_proj", "up_proj", "down_proj",
        ],
    )


def run_qlora_sft(train_dataset: Dataset, output_dir: str = "./sft-adapter"):
    model, tokenizer = load_qlora_base(MODEL_ID)
    peft_config = build_lora_config()

    sft_config = SFTConfig(
        output_dir=output_dir,
        num_train_epochs=2,
        per_device_train_batch_size=4,
        gradient_accumulation_steps=4,      # Effective batch size = 16
        learning_rate=2e-4,
        lr_scheduler_type="cosine",
        warmup_ratio=0.05,
        bf16=True,
        optim="paged_adamw_8bit",           # Paged optimizer prevents OOM spikes
        max_length=2048,
        logging_steps=10,
        save_strategy="epoch",
    )

    trainer = SFTTrainer(
        model=model,
        processing_class=tokenizer,
        train_dataset=train_dataset,
        peft_config=peft_config,
        args=sft_config,
    )
    trainer.train()
    trainer.save_model(output_dir)


def run_dpo_alignment(pref_dataset: Dataset, sft_model_path: str, output_dir: str = "./dpo-adapter"):
    """Align SFT model on (prompt, chosen, rejected) pairs using DPO.
    When peft_config is passed and ref_model=None, TRL disables the adapter
    temporarily to compute reference log-probs without loading a second model!
    """
    model, tokenizer = load_qlora_base(sft_model_path)
    peft_config = build_lora_config()

    dpo_config = DPOConfig(
        output_dir=output_dir,
        beta=0.1,                           # KL regularization strength
        learning_rate=5e-5,                 # Lower LR than SFT to prevent collapse
        per_device_train_batch_size=2,
        gradient_accumulation_steps=8,
        num_train_epochs=1,
        bf16=True,
        optim="paged_adamw_8bit",
        max_length=2048,
        max_prompt_length=1024,
    )

    trainer = DPOTrainer(
        model=model,
        ref_model=None,                     # Implicit reference via disabled LoRA
        args=dpo_config,
        train_dataset=pref_dataset,
        processing_class=tokenizer,
        peft_config=peft_config,
    )
    trainer.train()
    trainer.save_model(output_dir)
\`\`\`
`,
      keyConcepts: [
        'LoRA freezes W0 and learns low-rank update (alpha/r) * B * A, where A is Gaussian-initialized and B is zero-initialized.',
        'Targeting all linear layers (attention + MLP projections) matches full fine-tuning much more closely than targeting only q_proj and v_proj.',
        'QLoRA uses 4-bit NormalFloat (NF4), double quantization of scaling factors, and paged optimizers to fit 65B–70B fine-tuning on a single GPU.',
        'RLHF uses a separate Reward Model and PPO with a KL penalty; DPO eliminates both by optimizing preferences directly via a closed-form classification loss.',
        'With LoRA + DPO, ref_model=None allows TRL to compute reference log-probabilities by simply disabling the adapter weights.',
      ],
      quickRevision: [
        'LoRA formula: W_eff = W0 + (alpha / r) * B @ A; mergeable at inference for zero latency overhead.',
        'B = 0 at initialization so ΔW = 0 at step 0.',
        'QLoRA pillars: NF4 + Double Quantization + Paged Optimizers (BF16 compute dtype).',
        'DPO hyperparameter beta (0.1–0.5) controls KL divergence from the reference policy.',
        'Use a lower learning rate for DPO (~5e-6 to 5e-5) than SFT (~1e-4 to 2e-4).',
      ],
      commonMistakes: [
        'De-quantizing NF4 weights and merging LoRA naively in 4-bit instead of merging adapters into the FP16/BF16 base weights (causes severe precision loss).',
        'Using the same high learning rate in DPO as in SFT, causing both chosen and rejected log-probabilities to collapse.',
        'Only attaching LoRA to q_proj and v_proj when adapting to complex coding or structured reasoning tasks.',
        'Setting r too high on a tiny dataset (<500 rows), leading to rapid memorization and overfitting.',
      ],
      realWorldApplications: [
        'Multi-tenant SaaS AI platforms serving 50+ customer-specific LoRA adapters dynamically on a single vLLM base model (Multi-LoRA serving).',
        'Using DPO on thumbs-up / thumbs-down production feedback logs to eliminate verbose apologies and hallucinated citations.',
        'Fine-tuning Llama-3.1 70B on a single 48GB/80GB GPU with QLoRA for specialized healthcare or financial extraction.',
      ],
      interviewQuestions: [
        {
          id: 'm15-c2-iq1',
          level: 'Beginner',
          question: 'Why is matrix B initialized to zeros and matrix A initialized to random Gaussian noise in LoRA?',
          directAnswer:
            'Initializing B to zeros ensures that the product BA = 0 at step 0 so the model starts identically to the pretrained base model, while random initialization of A breaks symmetry so gradients can flow into B on the very first backward pass.',
          explanation:
            'If both A and B were initialized to zero, the gradient with respect to both matrices would be zero (saddle point) and neither would learn. If both were random, initial noise would corrupt the pretrained representations right at the start of training.',
          realWorldContext:
            'This zero-initialized residual branch pattern is used across modern adapters, ControlNet, and MoE routers to preserve pretrained knowledge at initialization.',
          followUps: [
            'What happens if you swap them (A = 0, B = Gaussian)?',
            'How does the scaling factor alpha/r affect learning rate tuning?',
          ],
          commonMistakes: [
            'Saying both A and B are initialized to zero.',
            'Forgetting that LoRA adapters can be merged into W0 for zero inference overhead.',
          ],
        },
        {
          id: 'm15-c2-iq2',
          level: 'Intermediate',
          question: 'Explain the three core innovations of QLoRA and how each saves GPU memory.',
          directAnswer:
            'QLoRA introduces (1) 4-bit NormalFloat (NF4) quantization tailored to normally distributed weights, (2) Double Quantization that quantizes the block-wise quantization constants to FP8, and (3) Paged Optimizers that offload optimizer state spikes to CPU RAM via NVIDIA Unified Memory.',
          explanation:
            'Base model weights dominate static VRAM; NF4 shrinks them ~4x compared to FP16 while dequantizing to BF16 during matmuls so compute stays accurate. Double quantization saves an extra ~0.37 bits/param on scaling metadata. Paged optimizers eliminate OOM crashes caused by occasional long-sequence activation spikes.',
          realWorldContext:
            'Allows a single 24GB RTX 4090 or A10G to fine-tune a 13B–14B model, or a single 48GB A6000/L40S to fine-tune a 70B model.',
          followUps: [
            'Why is NF4 better than standard INT4 for LLM weights?',
            'What is the speed trade-off of QLoRA compared to BF16 LoRA?',
          ],
          commonMistakes: [
            'Confusing QLoRA (4-bit base + 16-bit LoRA training) with post-training quantization of the final deployed model.',
            'Forgetting to set bnb_4bit_compute_dtype=torch.bfloat16 (defaulting to fp32 makes training painfully slow).',
          ],
        },
        {
          id: 'm15-c2-iq3',
          level: 'Advanced',
          question: 'Compare RLHF (PPO) and DPO. Why does DPO often struggle with distribution shift compared to online RLHF?',
          directAnswer:
            'DPO replaces RLHF’s Reward Model and PPO loop with a direct supervised-style loss over static offline preference pairs, making it far simpler and more stable—but because it is offline, it cannot explore and receive feedback on its own newly generated errors (distribution shift).',
          explanation:
            'In online RLHF/PPO (or online/iterative DPO), the policy generates fresh rollouts that are scored by a reward model or verifier, actively correcting out-of-distribution failure modes. Standard offline DPO only trains on fixed pairs; as the policy drifts away from the data-generating policy, it can assign high probability to unseen degenerate completions.',
          realWorldContext:
            'Frontier labs address this with Iterative DPO (re-sampling new pairs every epoch and scoring them with a judge) or online RL methods like GRPO.',
          followUps: [
            'What happens if beta in DPO is set too low vs. too high?',
            'Why do both chosen and rejected log-probabilities sometimes decrease together during DPO?',
          ],
          commonMistakes: [
            'Assuming DPO always beats PPO—on complex reasoning and open-ended generation, online RL (PPO/GRPO) consistently outperforms offline DPO.',
            'Running DPO directly on a base model without an SFT warm-up stage first.',
          ],
        },
        {
          id: 'm15-c2-iq4',
          level: 'Senior',
          question: 'How would you architect a Multi-LoRA serving platform for 100 enterprise tenants, and how do you handle merging vs. dynamic adapter routing?',
          directAnswer:
            'Keep one shared frozen base model (BF16 or FP8) in GPU memory, store tenant LoRA adapters (uniform rank or bucketed ranks) in fast object storage + host RAM LRU cache, and use vLLM’s Punica/SGMV batched LoRA kernels to apply per-request adapters dynamically without merging.',
          explanation:
            'Merging 100 adapters would require 100 full copies of the base weights (terabytes of VRAM). Dynamic Multi-LoRA executes the shared base matmul W0*x in a single large batch across all tenants, then computes each request’s small low-rank branch (B_i A_i x_i) using fused segmented gather matrix-vector (SGMV) kernels, adding <10% latency overhead while supporting hundreds of tenants on a single GPU node.',
          realWorldContext:
            'Platforms like Predibase (LoRAX) and vLLM Multi-LoRA use this exact architecture to serve hundreds of specialized models at near-base-model cost.',
          followUps: [
            'How do you isolate tenant adapter weights and prevent cross-tenant KV cache leakage?',
            'When SHOULD you merge a LoRA adapter into the base model?',
          ],
          commonMistakes: [
            'Trying to merge adapters dynamically per request (merging mutates W0 and breaks concurrent batching for other tenants).',
            'Mixing incompatible base model checkpoints or tokenizer versions across adapters.',
          ],
        },
      ],
      quiz: [
        {
          id: 'm15-c2-q1',
          question: 'In LoRA, if a weight matrix W0 has shape (4096, 4096) and you choose rank r = 16, how many trainable parameters does that single LoRA adapter introduce?',
          options: [
            '16,777,216 parameters',
            '131,072 parameters',
            '65,536 parameters',
            '4,096 parameters',
          ],
          correctIndex: 1,
          explanation:
            'A has shape (16, 4096) = 65,536 and B has shape (4096, 16) = 65,536. Total = 131,072 parameters—just 0.78% of the original 16.7M parameters.',
        },
        {
          id: 'm15-c2-q2',
          question: 'What does the hyperparameter beta control in Direct Preference Optimization (DPO)?',
          options: [
            'The LoRA rank reduction ratio',
            'The strength of the KL-divergence penalty keeping the policy close to the reference model',
            'The quantization bit-width of the reward model',
            'The dropout probability on rejected completions',
          ],
          correctIndex: 1,
          explanation:
            'Higher beta enforces a stronger penalty against diverging from the frozen reference policy pi_ref; lower beta allows larger policy shifts.',
        },
        {
          id: 'm15-c2-q3',
          question: 'Why does TRL’s DPOTrainer allow passing ref_model=None when training with a PEFT/LoRA config?',
          options: [
            'DPO does not mathematically require a reference model',
            'It uses the unmerged frozen base weights by temporarily disabling the LoRA adapter to compute reference log-probs',
            'It approximates reference probabilities using uniform random noise',
            'It offloads the reference model to an external API',
          ],
          correctIndex: 1,
          explanation:
            'Because the base model weights W0 are frozen during LoRA training, disabling the adapter yields the exact SFT reference model at zero extra VRAM cost.',
        },
      ],
      flashcards: [
        {
          id: 'm15-c2-fc1',
          front: 'Write the LoRA forward pass equation.',
          back: 'h = W0 * x + (alpha / r) * B * A * x, where W0 is frozen, A ~ N(0, sigma^2), and B = 0 at initialization.',
          tag: 'LoRA',
        },
        {
          id: 'm15-c2-fc2',
          front: 'What is 4-bit NormalFloat (NF4) in QLoRA?',
          back: 'An information-theoretically optimal 4-bit quantization data type whose 16 bin centroids are spaced by quantiles of a standard normal distribution N(0,1), matching pretrained LLM weight distributions.',
          tag: 'QLoRA',
        },
        {
          id: 'm15-c2-fc3',
          front: 'How does DPO simplify RLHF?',
          back: 'DPO reparameterizes the reward function directly in terms of the optimal policy and reference policy, eliminating the separate Reward Model and unstable PPO loop in favor of a binary cross-entropy preference loss.',
          tag: 'Alignment',
        },
      ],
    },
    {
      id: 'm15-c3',
      moduleId: 'm15',
      number: '15.3',
      title: 'Quantization, Distillation & High-Throughput Inference',
      subtitle:
        'PTQ (GPTQ, AWQ, FP8), pruning, knowledge distillation, SLERP/TIES model merging, GPU VRAM math, and vLLM serving with PagedAttention, continuous batching, and speculative decoding',
      difficulty: 'Expert',
      estimatedMinutes: 85,
      prerequisites: [
        'Chapter 15.2: PEFT & QLoRA',
        'Transformer KV Cache Mechanics',
        'GPU Memory Hierarchy (HBM Bandwidth vs. FLOPS)',
      ],
      topicsCovered: [
        'Why LLM Decoding is Memory-Bandwidth Bound (Prefill vs. Decode)',
        'Post-Training Quantization: GPTQ, AWQ, FP8 (W8A8) & GGUF/INT4',
        'Pruning (Structured/2:4 Sparsity), Knowledge Distillation & Model Merging (SLERP, TIES, DARE)',
        'Exact GPU VRAM Sizing Formula (Weights + KV Cache + Activations)',
        'vLLM Architecture: PagedAttention & Continuous (Iteration-Level) Batching',
        'Speculative Decoding (Draft + Target Verification) & Prefix Caching',
      ],
      content: `## Prefill vs. Decode: Why Inference Optimization Matters

LLM inference has two distinct computational phases with opposite hardware bottlenecks:

1. **Prefill (Prompt Processing)**: Processes all $N$ input tokens in parallel via large matrix-matrix multiplications (GEMMs). **Compute-bound** (governed by GPU TFLOPS). Determines **TTFT (Time to First Token)**.
2. **Decode (Autoregressive Token Generation)**: Generates one token at a time using matrix-vector multiplications (GEMVs), loading the *entire* model weights + KV cache from GPU HBM for every single token. **Memory-bandwidth-bound** (governed by HBM GB/s). Determines **ITL (Inter-Token Latency)** and tokens/sec.

Because decoding is memory-bandwidth bound, **reducing weight bytes via quantization** and **increasing effective batch size via PagedAttention + continuous batching** directly multiply throughput.

---

## Quantization: GPTQ, AWQ, FP8 & GGUF

**Post-Training Quantization (PTQ)** maps FP16/BF16 weights (and optionally activations) to lower-precision formats after training.

| Method | Precision | Calibration Required? | How It Preserves Accuracy | Best Deployment Target |
| :--- | :--- | :--- | :--- | :--- |
| **FP8 (W8A8)** | 8-bit weights & activations | Minimal / Dynamic | Native Hopper/Ada (H100/L40S) FP8 Tensor Cores; near-lossless (<0.2% drop) | Production datacenter serving (H100 / B200) |
| **AWQ** | W4A16 (4-bit weights, FP16 act.) | Yes (~128 samples) | Identifies top ~1% **salient weight channels** (based on activation magnitudes) and scales them up before quantizing | Fast GPU serving (vLLM, TensorRT-LLM) |
| **GPTQ** | W4A16 | Yes (~128 samples) | Second-order Hessian-based layer-wise weight updates to compensate for quantization error | Legacy/mid-tier GPUs (A100, A10G, T4) |
| **GGUF (K-Quants)** | Q4_K_M, Q5_K_M, Q8_0 | No | Mixed-precision super-blocks (higher bits for sensitive attention/output layers) | Local CPU / Apple Silicon / Edge (\`llama.cpp\`, Ollama) |

---

## Pruning, Knowledge Distillation & Model Merging

- **Structured Pruning & 2:4 Sparsity**: Removes entire attention heads, MLP channels, or enforces NVIDIA's 2:4 semi-structured sparsity (2 zeros in every 4 weights) for 2x Tensor Core throughput, followed by short recovery fine-tuning.
- **Knowledge Distillation**: Trains a smaller **student** model (e.g., 8B) to match a larger **teacher** model (e.g., 70B/405B):
  - *Black-box (Data) Distillation*: Train on teacher-generated synthetic outputs/CoT traces (standard SFT).
  - *White-box (Logit) Distillation*: Minimize KL divergence between student and teacher next-token probability distributions $D_{\\text{KL}}(P_{\\text{teacher}} \\parallel P_{\\text{student}})$ with temperature smoothing.
- **Model Merging**: Combines multiple fine-tuned checkpoints of the *same base architecture* with zero GPU training:
  - **SLERP (Spherical Linear Interpolation)**: Interpolates two models along a great-circle arc on the hypersphere, preserving weight norms better than naive linear averaging.
  - **TIES-Merging**: Trims small delta parameters ($\\Delta W$), resolves sign conflicts across task vectors via majority magnitude vote, and merges only agreeing signs.
  - **DARE**: Randomly drops 70–90% of delta parameters and rescales the remainder before merging, dramatically reducing interference across 3+ specialist models.

---

## Exact GPU VRAM Math for Production Sizing

Never guess GPU count—calculate exact memory:

$$\\text{VRAM}_{\\text{total}} = \\text{VRAM}_{\\text{weights}} + \\text{VRAM}_{\\text{KV}} + \\text{VRAM}_{\\text{overhead}}$$

1. **Model Weights**: $\\text{Params} \\times \\frac{\\text{bits}}{8}$ (e.g., 70B in FP16 = $70 \\times 2 = 140\\text{ GB}$; in FP8 = $70\\text{ GB}$; in INT4 = $35\\text{ GB}$).
2. **KV Cache per Token (with GQA)**:
   $$\\text{KV}_{\\text{bytes/token}} = 2 \\times L \\times n_{\\text{kv\\_heads}} \\times d_{\\text{head}} \\times \\text{bytes}_{\\text{dtype}}$$
   For **Llama-3.1 8B** ($L=32$, $n_{\\text{kv\\_heads}}=8$, $d_{\\text{head}}=128$, BF16 = 2 bytes):
   $$2 \\times 32 \\times 8 \\times 128 \\times 2 = 131,072\\text{ bytes} = 128\\text{ KB/token}$$
   At 8,192 context length, 1 request uses **1.0 GB** of KV cache; 32 concurrent requests use **32 GB**!
3. **Activations & CUDA Graph Overhead**: Reserve 10–15% headroom (typically 2–6 GB).

---

## High-Throughput Serving: vLLM, PagedAttention, Continuous Batching & Speculative Decoding

\`\`\`mermaid
flowchart LR
    Req["Incoming Requests"] --> CB["Continuous Batching Scheduler (Iteration-Level)"]
    CB --> PA["PagedAttention KV Block Table (Non-Contiguous GPU Pages)"]
    PA --> PC["Automatic Prefix Caching (Shared System Prompt Blocks)"]
    PC --> SD["Speculative Decoding (Draft Model Proposes K Tokens -> Target Verifies in 1 Pass)"]
    SD --> Out["High-Throughput Token Stream"]
\`\`\`

- **PagedAttention (vLLM)**: Traditional engines pre-allocate a contiguous KV tensor up to \`max_seq_len\`, wasting **60–80%** of GPU memory to internal/external fragmentation. Inspired by OS virtual memory, PagedAttention splits each sequence's KV cache into fixed-size **blocks** (e.g., 16 tokens) mapped via a logical-to-physical block table. Waste drops to **<4%**, enabling 2–4x larger batch sizes and zero-copy **Prefix Caching** (sharing system prompt KV blocks across requests).
- **Continuous (Iteration-Level) Batching**: Static batching waits for the *longest* sequence in a batch to finish before admitting new requests, leaving GPUs idle. Continuous batching schedules at the **token iteration level**: the instant one request emits \`EOS\`, a waiting request slots in on the very next forward pass.
- **Speculative Decoding**: Uses a tiny, fast **draft model** (or Eagle/Medusa draft heads) to propose $K$ tokens (e.g., $K=5$), then runs a **single parallel forward pass** of the large target model to verify all $K$ tokens simultaneously. Using rejection sampling, accepted tokens match the target model's *exact* probability distribution mathematically—yielding **1.8x–3x lower latency** with **zero quality degradation**.

### Python VRAM Calculator & vLLM Production Serving Example

\`\`\`python
from dataclasses import dataclass


@dataclass
class ModelArch:
    name: str
    params_billions: float
    num_layers: int
    num_kv_heads: int
    head_dim: int


def estimate_vram_gb(
    arch: ModelArch,
    weight_bits: int,
    kv_bytes: int,
    seq_len: int,
    concurrent_requests: int,
    overhead_gb: float = 3.0,
) -> dict[str, float]:
    """Calculate exact GPU VRAM budget for weights, KV cache, and overhead."""
    weights_gb = (arch.params_billions * 1e9 * (weight_bits / 8)) / (1024**3)
    kv_bytes_per_token = 2 * arch.num_layers * arch.num_kv_heads * arch.head_dim * kv_bytes
    kv_total_gb = (kv_bytes_per_token * seq_len * concurrent_requests) / (1024**3)
    total_gb = weights_gb + kv_total_gb + overhead_gb
    return {
        "weights_gb": round(weights_gb, 2),
        "kv_cache_gb": round(kv_total_gb, 2),
        "overhead_gb": overhead_gb,
        "total_vram_gb": round(total_gb, 2),
    }


if __name__ == "__main__":
    llama3_70b = ModelArch("Llama-3.1-70B", 70.0, 80, 8, 128)
    print("FP8 on 8k ctx x 32 reqs:", estimate_vram_gb(llama3_70b, 8, 2, 8192, 32))
    print("AWQ INT4 on 8k ctx x 32 reqs:", estimate_vram_gb(llama3_70b, 4, 2, 8192, 32))
\`\`\`

\`\`\`python
# High-throughput offline/batch inference with vLLM (Prefix Caching + Quantization)
from vllm import LLM, SamplingParams


def run_vllm_batch(prompts: list[str]) -> list[str]:
    llm = LLM(
        model="Qwen/Qwen2.5-14B-Instruct-AWQ",
        quantization="awq",
        dtype="half",
        gpu_memory_utilization=0.90,
        enable_prefix_caching=True,     # Reuses KV blocks for shared system prompts
        max_model_len=8192,
        tensor_parallel_size=1,
    )
    sampling = SamplingParams(temperature=0.2, top_p=0.95, max_tokens=512)
    outputs = llm.generate(prompts, sampling)
    return [out.outputs[0].text for out in outputs]
\`\`\`
`,
      keyConcepts: [
        'Prefill is compute-bound (TTFT); autoregressive decode is memory-bandwidth-bound (ITL / tokens per second).',
        'AWQ protects the top ~1% activation-salient weight channels before 4-bit quantization; FP8 (W8A8) delivers near-lossless speedups on H100/L40S GPUs.',
        'PagedAttention eliminates 60–80% KV cache fragmentation by mapping logical token blocks to non-contiguous physical GPU memory pages.',
        'Continuous batching inserts new requests at every token step instead of waiting for the longest sequence in a static batch to complete.',
        'Speculative decoding uses a small draft model + single-pass parallel target verification to achieve 2–3x speedups with mathematically identical output distributions.',
      ],
      quickRevision: [
        'KV cache per token = 2 * L * n_kv_heads * d_head * bytes_per_element.',
        'GQA (Grouped-Query Attention) shrinks KV cache by n_heads / n_kv_heads (e.g., 4x–8x smaller).',
        'AWQ = activation-aware scaling of salient channels; GPTQ = Hessian error compensation.',
        'SLERP interpolates 2 models on a hypersphere; TIES trims & resolves sign conflicts across N models.',
        'Prefix caching shares identical prompt KV blocks across concurrent requests for huge TTFT drops.',
      ],
      commonMistakes: [
        'Sizing GPUs only for model weights and forgetting that KV cache at high concurrency/long context can exceed weight memory.',
        'Running AWQ/INT4 on H100 GPUs at very high batch sizes without benchmarking FP8—W4A16 dequantization overhead can lose to native FP8 Tensor Cores at large batch sizes.',
        'Using speculative decoding at very high batch sizes (where the GPU is already compute-bound), which can actually reduce throughput.',
        'Assuming model merging works across different base architectures or different tokenizers.',
      ],
      realWorldApplications: [
        'Serving a 70B FP8 model on 2x H100 80GB GPUs with vLLM continuous batching and automatic prefix caching to handle 100+ concurrent RAG queries.',
        'Using speculative decoding on a code-completion endpoint (draft: 1.5B, target: 32B) where deterministic boilerplate code achieves >80% token acceptance rate and 2.8x lower latency.',
        'Quantizing a fine-tuned 8B model to GGUF Q4_K_M to run offline on edge laptops or mobile devices.',
      ],
      interviewQuestions: [
        {
          id: 'm15-c3-iq1',
          level: 'Beginner',
          question: 'Why is LLM autoregressive decoding memory-bandwidth bound rather than compute bound?',
          directAnswer:
            'During decoding, generating a single token requires reading the entire model’s weights and KV cache from GPU HBM memory for just one matrix-vector multiplication, resulting in very low arithmetic intensity (FLOPs per byte loaded).',
          explanation:
            'Modern GPUs like the H100 perform nearly 1,000 TFLOPS of FP16 compute but only have ~3.35 TB/s of HBM bandwidth. For batch size 1, a 70B FP16 model loads 140 GB of weights just to do 140 GFLOPs—leaving the Tensor Cores idle >95% of the time waiting for memory transfers.',
          realWorldContext:
            'This is why quantization (fewer bytes loaded per token) and larger batch sizes (amortizing each weight load across many requests) dramatically speed up decoding.',
          followUps: [
            'How does the bottleneck differ during the prefill phase?',
            'What is the theoretical maximum tokens/sec for a 70B FP16 model at batch size 1 on a 3.35 TB/s H100?',
          ],
          commonMistakes: [
            'Assuming a GPU with higher TFLOPS will automatically double batch-1 decode speed even if HBM bandwidth is unchanged.',
            'Confusing prefill latency (TTFT) with decode latency (ITL).',
          ],
        },
        {
          id: 'm15-c3-iq2',
          level: 'Intermediate',
          question: 'How does PagedAttention in vLLM solve KV cache memory waste, and what secondary optimization does it unlock?',
          directAnswer:
            'PagedAttention partitions each sequence’s KV cache into fixed-size blocks stored in non-contiguous physical GPU memory mapped by a block table, reducing fragmentation from 60–80% to under 4% and unlocking zero-copy Automatic Prefix Caching.',
          explanation:
            'Without paging, serving engines must reserve a contiguous buffer sized for max_model_len upfront because output length is unknown. PagedAttention allocates blocks on demand as tokens are generated. Because blocks are addressed by content hash, multiple requests sharing the same system prompt or RAG document simply point to the same physical KV blocks.',
          realWorldContext:
            'In agentic workflows where a 4,000-token system prompt + tool definitions are sent on every turn, prefix caching cuts TTFT by 5x–10x.',
          followUps: [
            'How does PagedAttention work with beam search or parallel sampling (n > 1)?',
            'What happens when GPU KV blocks run out mid-generation (preemption / swapping)?',
          ],
          commonMistakes: [
            'Thinking PagedAttention compresses or quantizes the KV cache—it is a memory layout/management optimization (though it can be combined with FP8 KV cache).',
          ],
        },
        {
          id: 'm15-c3-iq3',
          level: 'Advanced',
          question: 'Explain how Speculative Decoding accelerates inference without changing the target model’s output distribution.',
          directAnswer:
            'A fast draft model autoregressively proposes K candidate tokens, the target model scores all K+1 positions in a single parallel forward pass, and a modified rejection-sampling step accepts or resamples tokens so the final distribution mathematically equals the target model’s distribution.',
          explanation:
            'Verifying K tokens in parallel costs almost the same time as decoding 1 token because the GPU is memory-bandwidth bound—loading the target weights once checks K tokens at once. If draft token x_i has target probability p(x_i) >= draft probability q(x_i), it is always accepted; otherwise it is accepted with probability p(x_i)/q(x_i), and on rejection we sample from the normalized residual distribution max(0, p - q).',
          realWorldContext:
            'Ideal for low-batch, latency-sensitive endpoints like IDE autocomplete or voice agents where predictable tokens yield high acceptance rates.',
          followUps: [
            'When does speculative decoding fail or hurt throughput?',
            'How do draft-free methods like Medusa or EAGLE differ from a separate draft model?',
          ],
          commonMistakes: [
            'Claiming speculative decoding is an approximation that slightly degrades quality—with proper rejection sampling, it is mathematically lossless.',
            'Enabling it on saturated high-batch throughput workloads where the GPU is already compute-bound.',
          ],
        },
        {
          id: 'm15-c3-iq4',
          level: 'Senior',
          question: 'You must serve Llama-3.1 70B to 64 concurrent users with 8k average context, p95 TTFT < 500ms, and p95 ITL < 40ms. Walk through your hardware sizing, quantization, and serving architecture.',
          directAnswer:
            'Calculate weights + KV cache (~70 GB weights in FP8 + ~160 GB KV cache in FP16, or ~80 GB KV in FP8), deploy on 4x H100 80GB GPUs (320 GB total VRAM) using Tensor Parallelism (TP=4) with FP8 W8A8 weights, FP8 KV cache, vLLM continuous batching, chunked prefill, and prefix caching.',
          explanation:
            'For Llama-3.1 70B (L=80, n_kv_heads=8, d_head=128), BF16 KV cache is 320 KB/token. At 8,192 tokens x 64 concurrent requests, KV cache alone is ~160 GB (80 GB if quantized to FP8). On 2x H100 (160 GB), 70 GB FP8 weights + 80 GB FP8 KV leaves almost no headroom and risks preemption. Moving to 4x H100 (TP=4) gives 320 GB VRAM, 4x aggregate HBM bandwidth (~13.4 TB/s) for <20ms ITL, and chunked prefill prevents long prompts from stalling active decode steps.',
          realWorldContext:
            'Disaggregated prefill/decode (e.g., Mooncake / vLLM disaggregated serving) can further separate TTFT-heavy prefill nodes from ITL-sensitive decode nodes at large scale.',
          followUps: [
            'Why does Chunked Prefill improve p95 inter-token latency?',
            'When should you choose Tensor Parallelism (TP) vs. Data Parallelism (DP) vs. Pipeline Parallelism (PP)?',
          ],
          commonMistakes: [
            'Forgetting GQA when computing KV cache (using 64 attention heads instead of 8 KV heads overestimates KV by 8x).',
            'Ignoring prefill-decode interference where a single 16k-token prefill stalls decode latency for all other users.',
          ],
        },
      ],
      quiz: [
        {
          id: 'm15-c3-q1',
          question: 'What is the core idea behind AWQ (Activation-Aware Weight Quantization)?',
          options: [
            'Quantizing both weights and activations to 2-bit integers',
            'Identifying the ~1% most salient weight channels using activation magnitudes and scaling them before 4-bit quantization',
            'Dropping 50% of attention heads before quantization',
            'Training a small draft model to quantize the target model',
          ],
          correctIndex: 1,
          explanation:
            'AWQ observes that a tiny fraction (~1%) of weights corresponding to large activation channels dominate model error; scaling those channels up before quantization preserves accuracy without mixed-precision hardware complexity.',
        },
        {
          id: 'm15-c3-q2',
          question: 'How does Continuous Batching improve throughput over static batching?',
          options: [
            'It compresses all prompts to 512 tokens',
            'It schedules requests at every token generation iteration, admitting new requests as soon as any sequence finishes',
            'It merges multiple LoRA adapters into one weight matrix',
            'It skips the prefill phase entirely',
          ],
          correctIndex: 1,
          explanation:
            'Static batching forces finished requests to wait for the longest sequence in the batch; continuous (iteration-level) batching immediately swaps in queued requests on the next token step.',
        },
        {
          id: 'm15-c3-q3',
          question: 'Which model-merging technique trims small delta weights and resolves sign conflicts across multiple fine-tuned task vectors before averaging?',
          options: [
            'SLERP',
            'TIES-Merging',
            'QLoRA',
            'Speculative Decoding',
          ],
          correctIndex: 1,
          explanation:
            'TIES (Trim, Elect Sign, and Merge) removes redundant small parameter updates and resolves opposing signs across specialist checkpoints before merging.',
        },
      ],
      flashcards: [
        {
          id: 'm15-c3-fc1',
          front: 'What is the KV cache bytes-per-token formula?',
          back: '2 * num_layers * num_kv_heads * head_dim * bytes_per_dtype (factor of 2 is for K and V tensors).',
          tag: 'VRAM Math',
        },
        {
          id: 'm15-c3-fc2',
          front: 'What does PagedAttention do in vLLM?',
          back: 'Divides KV cache into fixed-size logical blocks mapped to non-contiguous physical GPU memory pages, cutting memory waste from 60–80% to <4% and enabling prefix caching.',
          tag: 'vLLM',
        },
        {
          id: 'm15-c3-fc3',
          front: 'Why is Speculative Decoding lossless?',
          back: 'The target model verifies K draft tokens in parallel and uses rejection sampling with residual distribution max(0, p - q), guaranteeing exact mathematical equivalence to the target model’s distribution.',
          tag: 'Inference',
        },
      ],
    },
  ],
};
