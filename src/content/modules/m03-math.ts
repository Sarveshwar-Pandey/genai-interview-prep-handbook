import type { Module } from '../../types/curriculum';

export const module03Math: Module = {
  id: 'm03-math',
  number: 3,
  slug: 'math-statistics-probability',
  title: 'Mathematics, Linear Algebra, Calculus & Probability for AI',
  shortTitle: 'Math & Probability',
  description:
    'Build rock-solid mathematical intuition for embeddings, attention, LoRA, backpropagation, AdamW optimization, Bayesian reasoning, and statistical evaluation—complete with solved numerical walkthroughs and runnable NumPy code.',
  phase: 'Foundations',
  difficulty: 'Intermediate',
  estimatedHours: 14,
  prerequisites: ['Module 1: Python Engineering & Internals'],
  chapters: [
    {
      id: 'm03-c01',
      moduleId: 'm03-math',
      number: '3.1',
      title: 'Linear Algebra for Embeddings & Deep Learning',
      subtitle: 'Vectors, matrices, norms, cosine similarity, eigenvalues, SVD, and PCA with solved numerical examples',
      difficulty: 'Intermediate',
      estimatedMinutes: 65,
      prerequisites: ['1.1 Python Fundamentals & CPython Internals'],
      topicsCovered: [
        'Vectors, Matrices, Matrix Multiplication & Shapes',
        'Transpose, Inverse, Rank & Determinants',
        'Dot Product, L1/L2 Norms & Cosine Similarity',
        'Eigenvalues, Eigenvectors & Spectral Intuition',
        'Singular Value Decomposition (SVD) & LoRA Low-Rank Intuition',
        'Principal Component Analysis (PCA) for Dimensionality Reduction',
      ],
      content: `## Linear Algebra: The Native Language of Neural Networks & RAG

Every neural network layer is a linear transformation \`y = Wx + b\` followed by a non-linearity; every text chunk in a RAG system is a vector in \`R^d\` (e.g., \`d = 1536\`); and **LoRA (Low-Rank Adaptation)** directly applies low-rank matrix factorization from **SVD**.

### Vectors, Norms & Similarity Metrics

Given two embedding vectors \`u, v in R^d\`:
- **Dot Product**: \`u . v = sum(u_i * v_i)\` — measures both directional alignment AND magnitude.
- **L1 Norm (Manhattan)**: \`||u||_1 = sum(|u_i|)\` — encourages sparsity (L1/Lasso regularization).
- **L2 Norm (Euclidean)**: \`||u||_2 = sqrt(sum(u_i^2))\` — standard geometric length (L2/Ridge regularization).
- **Cosine Similarity**: \`cos(u, v) = (u . v) / (||u||_2 * ||v||_2) in [-1, 1]\` — pure angular similarity, invariant to vector magnitude.

| Metric | Formula | Range | When to Use in Vector Search / ML |
| --- | --- | --- | --- |
| **Dot Product** | \`u^T v\` | \`(-inf, +inf)\` | Unit-normalized embeddings (identical to cosine, faster!), attention logits \`QK^T\` |
| **Cosine Similarity** | \`(u^T v) / (||u||_2 ||v||_2)\` | \`[-1, 1]\` | Text/semantic embeddings where direction encodes meaning |
| **Euclidean (L2)** | \`||u - v||_2\` | \`[0, +inf)\` | Spatial features, k-Means clustering, unnormalized image features |

### Solved Numerical Example 1: Norms & Cosine Similarity

Let \`u = [3, 4]\` and \`v = [1, 2]\`:
1. **Dot product**: \`u . v = (3)(1) + (4)(2) = 3 + 8 = 11\`
2. **L1 norm of u**: \`||u||_1 = |3| + |4| = 7\`
3. **L2 norms**: \`||u||_2 = sqrt(3^2 + 4^2) = sqrt(25) = 5\`; \`||v||_2 = sqrt(1^2 + 2^2) = sqrt(5) ≈ 2.236\`
4. **Cosine similarity**: \`cos(u, v) = 11 / (5 * 2.236) ≈ 0.9839\` (nearly parallel vectors!)

### Matrix Multiplication, Determinant, Inverse & Eigenvalues

For \`A in R^(m x k)\` and \`B in R^(k x n)\`, \`C = AB in R^(m x n)\` requires inner dimensions \`k\` to match, costing \`O(m * k * n)\` FLOPs.
- **Transpose**: \`(A^T)_{ij} = A_{ji}\`, and \`(AB)^T = B^T A^T\`.
- **Determinant (\`det(A)\`)**: Measures the signed volume scaling factor of linear transformation \`A\`. If \`det(A) == 0\`, \`A\` collapses space into a lower dimension (**singular / non-invertible**).
- **Inverse (\`A^-1\`)**: Exists iff \`A\` is square and \`det(A) != 0\`, satisfying \`A A^-1 = I\`.
- **Eigenvalues & Eigenvectors**: \`A v = lambda v\`. Eigenvector \`v\` only stretches/flips by scalar \`lambda\` under transformation \`A\`.

### SVD & PCA: Compression and Low-Rank Adaptation

Any rectangular matrix \`M in R^(m x n)\` decomposes via **Singular Value Decomposition (SVD)** into:
\`M = U * Sigma * V^T\`
where \`U\` (\`m x m\`) and \`V\` (\`n x n\`) are orthogonal matrices and \`Sigma\` holds non-negative singular values \`sigma_1 >= sigma_2 >= ... >= 0\`. Keeping only the top \`r\` singular values gives the **best rank-\`r\` approximation** (Eckart-Young theorem)—the exact mathematical justification for **PCA** (projecting centered data onto top eigenvectors of the covariance matrix) and **LoRA** (approximating weight updates \`Delta W = B A\` with rank \`r << d\`).

\`\`\`mermaid
flowchart LR
    X["Centered Data Matrix X (n x d)"] --> SVD["SVD: X = U * Sigma * V^T"]
    SVD --> TOP["Keep top-k right singular vectors V_k (d x k)"]
    TOP --> PROJ["Projected Embeddings Z = X @ V_k (n x k)"]
    PROJ --> APP["Faster Vector Search / Visualization / Noise Reduction"]
\`\`\`

### Runnable Example: Cosine Similarity, Eigenvalues, SVD & PCA in NumPy

\`\`\`python
import numpy as np


def cosine_similarity(u: np.ndarray, v: np.ndarray) -> float:
    return float(np.dot(u, v) / (np.linalg.norm(u) * np.linalg.norm(v)))


def pca_via_svd(X: np.ndarray, n_components: int) -> tuple[np.ndarray, np.ndarray]:
    """Numerically stable PCA using SVD (avoids explicitly squaring X^T X)."""
    X_centered = X - X.mean(axis=0, keepdims=True)
    U, S, Vt = np.linalg.svd(X_centered, full_matrices=False)
    components = Vt[:n_components]                      # shape: (k, d)
    projected = X_centered @ components.T               # shape: (n, k)
    explained_var_ratio = (S**2) / np.sum(S**2)
    return projected, explained_var_ratio[:n_components]


if __name__ == "__main__":
    # 1. Verify solved numerical example
    u = np.array([3.0, 4.0])
    v = np.array([1.0, 2.0])
    print(f"Dot={np.dot(u, v):.1f}, L1(u)={np.linalg.norm(u, 1):.1f}, "
          f"L2(u)={np.linalg.norm(u, 2):.1f}, CosSim={cosine_similarity(u, v):.4f}")

    # 2. Eigenvalues of a symmetric covariance-like matrix
    A = np.array([[4.0, 2.0], [2.0, 3.0]])
    eigvals, eigvecs = np.linalg.eigh(A)
    print("Determinant:", round(float(np.linalg.det(A)), 4), "| Eigenvalues:", np.round(eigvals, 4))

    # 3. Low-rank SVD compression & PCA
    rng = np.random.default_rng(42)
    base = rng.normal(size=(100, 2))
    # Embed 2D signal into 8D space with small noise
    X = base @ rng.normal(size=(2, 8)) + 0.05 * rng.normal(size=(100, 8))
    Z, var_ratio = pca_via_svd(X, n_components=2)
    print(f"PCA shape: {Z.shape}, Explained variance (top-2): {var_ratio.sum():.4f}")
\`\`\``,
      keyConcepts: [
        'For L2-normalized unit vectors (||u||_2 = ||v||_2 = 1), cosine similarity equals the dot product u . v, and L2 distance is monotonically equivalent: ||u - v||_2^2 = 2(1 - cos(u, v)).',
        'Matrix multiplication (m x k) @ (k x n) costs O(mkn) FLOPs and is the dominant compute cost in Transformers.',
        'A square matrix is invertible iff its determinant is non-zero (full rank).',
        'SVD (M = U Sigma V^T) generalizes eigendecomposition to any rectangular matrix and gives the optimal rank-r approximation.',
        'PCA projects mean-centered data onto the top-k right singular vectors (eigenvectors of the covariance matrix) maximizing retained variance.',
      ],
      quickRevision: [
        'Always normalize embeddings to unit L2 length before indexing if using inner-product (IP) vector indexes.',
        'Never compute `np.linalg.inv(A) @ b` in numerical code — use `np.linalg.solve(A, b)` (faster and far more numerically stable).',
        'Use SVD (`np.linalg.svd`) instead of forming `X^T X` for PCA to avoid squaring the condition number.',
        'Rank-r LoRA replaces a `d x d` update (`d^2` params) with `B (d x r)` and `A (r x d)` (`2dr` params) — e.g., for d=4096, r=16: 131K vs 16.7M params (128x smaller!).',
        'A symmetric positive semi-definite matrix (like any covariance matrix) always has real, non-negative eigenvalues.',
      ],
      commonMistakes: [
        'Forgetting to mean-center `X` before computing PCA via SVD, causing the first component to point toward the data mean instead of maximum variance.',
        'Comparing unnormalized embeddings with dot product when document length or norm varies, biasing retrieval toward high-norm vectors.',
        'Inverting nearly singular matrices (`det(A) ~ 0`) without Ridge regularization (`A + lambda * I`), causing exploding weights.',
      ],
      realWorldApplications: [
        'Vector similarity search (Cosine / Inner Product) in Pinecone, Qdrant, FAISS, and pgvector.',
        'LoRA fine-tuning of 70B+ LLMs using low-rank matrix decomposition (`W + B @ A`).',
        'Compressing 3072-d OpenAI embeddings to 256-d/512-d via PCA or Matryoshka Representation Learning to slash vector DB RAM.',
        'Scaled dot-product self-attention `softmax(QK^T / sqrt(d_k)) V` in every Transformer block.',
      ],
      interviewQuestions: [
        {
          id: 'm03-c01-iq1',
          level: 'Beginner',
          question: 'When are Dot Product, Cosine Similarity, and Euclidean (L2) Distance guaranteed to produce the exact same top-k ranking?',
          directAnswer:
            'When all vectors are L2-normalized to unit length (`||u||_2 = ||v||_2 = 1`). Under unit normalization, `cos(u, v) = u . v` and `||u - v||_2^2 = 2 - 2(u . v)`.',
          explanation:
            'Because `||u||_2^2 = 1` and `||v||_2^2 = 1`, squared Euclidean distance simplifies to `2(1 - u . v)`, which is a strictly decreasing function of the dot product. This is why vector databases normalize embeddings once at ingestion time and then execute ultra-fast SIMD dot products at query time.',
          realWorldContext:
            'OpenAI `text-embedding-3-*` models output unit-normalized vectors by default so dot-product indexes give exact cosine ranking without dividing by norms on every query.',
          followUps: [
            'What happens to the ranking if vectors are NOT normalized and you use dot product instead of cosine similarity?',
          ],
          commonMistakes: [
            'Claiming Cosine and L2 always give the same ranking even for unnormalized vectors.',
          ],
        },
        {
          id: 'm03-c01-iq2',
          level: 'Intermediate',
          question: 'Why does L1 regularization produce sparse weight vectors (exact zeros) while L2 regularization shrinks weights smoothly toward zero without zeroing them out?',
          directAnswer:
            'Geometrically, the L1 ball (`|w1| + |w2| <= c`) has sharp corners on the coordinate axes where the loss contours are likely to intersect; algebraically, L1’s gradient is constant `±lambda` all the way to 0, whereas L2’s gradient `2 * lambda * w` vanishes as `w -> 0`.',
          explanation:
            'Because L2’s penalty slope shrinks proportionally to `w`, small weights experience almost no push toward exact zero. L1 applies constant shrinkage pressure regardless of magnitude, driving irrelevant features to exact 0 (implicit feature selection).',
          realWorldContext:
            'L2 weight decay (AdamW) is standard in LLM pretraining/fine-tuning for generalization, while L1 sparsity is used in Sparse Autoencoders (SAEs) for mechanistic interpretability of LLMs.',
          followUps: [
            'Why is L1 not differentiable at `w = 0`, and how do optimizers handle it (subgradients / proximal operators)?',
          ],
          commonMistakes: [
            'Saying L1 simply penalizes large weights more than L2 (the opposite is true for `|w| > 1` where `w^2 > |w|`).',
          ],
        },
        {
          id: 'm03-c01-iq3',
          level: 'Advanced',
          question: 'How does SVD connect to PCA, and why is computing PCA via SVD of the centered data matrix `X` better than eigendecomposition of `X^T X`?',
          directAnswer:
            'If `X = U Sigma V^T` (mean-centered), then `X^T X = V Sigma^2 V^T`, so the right singular vectors `V` are the exact principal axes and `Sigma^2 / (n - 1)` are the eigenvalues. Direct SVD avoids explicitly forming `X^T X`, which squares the condition number and destroys floating-point precision for small singular values.',
          explanation:
            'If `X` has condition number `10^8`, `X^T X` has condition number `10^16`, exceeding float64 precision (~15-17 digits) and losing smaller principal components entirely. SVD operates directly on `X` in `O(min(n, d)^2 * max(n, d))`.',
          realWorldContext:
            'Scikit-learn’s `PCA` uses LAPACK/randomized SVD under the hood for exactly this numerical stability reason.',
          followUps: [
            'How does Randomized SVD scale PCA to matrices with millions of rows?',
          ],
          commonMistakes: [
            'Forgetting to mean-center `X` before running SVD for PCA.',
          ],
        },
        {
          id: 'm03-c01-iq4',
          level: 'Senior',
          question: 'Why does Transformer scaled dot-product attention divide `Q K^T` by `sqrt(d_k)`? Derive it using linear algebra and variance.',
          directAnswer:
            'If components of `q` and `k` are independent zero-mean unit-variance random variables, their dot product `q . k = sum_{i=1}^{d_k} q_i k_i` has mean 0 and variance `d_k` (std `sqrt(d_k)`). Without dividing by `sqrt(d_k)`, large `d_k` produces huge logits that push `softmax` into flat saturation regions with vanishing gradients.',
          explanation:
            'For independent `q_i, k_i` with `E=0, Var=1`, `Var(q_i k_i) = E[q_i^2] E[k_i^2] = 1`. Summing `d_k` independent terms gives `Var(q . k) = d_k`. Dividing by `sqrt(d_k)` restores unit variance (`Var = 1`) regardless of head dimension `d_k` (e.g., 64 or 128), keeping softmax gradients healthy.',
          realWorldContext:
            'Explains why `1 / sqrt(d_k)` is mandatory in multi-head attention and why changing initialization scales or head dimensions requires careful attention-logit scaling (e.g., muP / QK-Norm).',
          followUps: [
            'Why do modern LLMs (like Gemma 2 / Qwen3) also add QK-LayerNorm or logit soft-capping?',
          ],
          commonMistakes: [
            'Dividing by `d_k` instead of `sqrt(d_k)` (variance scales linearly with `d_k`, so standard deviation scales with `sqrt(d_k)`).',
          ],
        },
      ],
      quiz: [
        {
          id: 'm03-c01-q1',
          question: 'For two unit-length vectors `u` and `v` (`||u||_2 = ||v||_2 = 1`) with dot product `u . v = 0.5`, what is their squared Euclidean distance `||u - v||_2^2`?',
          options: ['0.25', '0.5', '1.0', '2.0'],
          correctIndex: 2,
          explanation: '`||u - v||_2^2 = ||u||^2 + ||v||^2 - 2(u . v) = 1 + 1 - 2(0.5) = 1.0`.',
        },
        {
          id: 'm03-c01-q2',
          question: 'What does `det(A) = 0` imply about a square matrix `A`?',
          options: [
            'A is an orthogonal matrix',
            'A is singular (not invertible) and has linearly dependent rows/columns',
            'All eigenvalues of A are equal to 1',
            'A is symmetric positive definite',
          ],
          correctIndex: 1,
          explanation: 'A zero determinant means at least one eigenvalue is 0, so the matrix collapses volume and has no inverse.',
        },
        {
          id: 'm03-c01-q3',
          question: 'If matrix `Q` has shape `(32, 512, 64)` and `K^T` has shape `(32, 64, 512)`, what is the shape of `Q @ K^T`?',
          options: ['(32, 64, 64)', '(32, 512, 512)', '(512, 512)', '(32, 512, 64)'],
          correctIndex: 1,
          explanation: 'Batched matrix multiplication contracts the inner dimension `64`, producing `(32, 512, 512)`.',
        },
      ],
      flashcards: [
        {
          id: 'm03-c01-fc1',
          front: 'What is the cosine similarity between orthogonal vectors?',
          back: '0 (since their dot product is 0 and cos(90 deg) = 0).',
          tag: 'Linear Algebra',
        },
        {
          id: 'm03-c01-fc2',
          front: 'In SVD `M = U Sigma V^T`, what do the diagonal entries of `Sigma` represent?',
          back: 'The non-negative singular values ordered from largest to smallest, measuring the energy/stretch along each orthogonal axis.',
          tag: 'SVD',
        },
        {
          id: 'm03-c01-fc3',
          front: 'Why does LoRA reduce trainable parameters so dramatically?',
          back: 'Instead of updating a full `d x d` weight matrix (`d^2` params), LoRA learns two low-rank matrices `B (d x r)` and `A (r x d)` with `2dr` parameters where `r << d`.',
          tag: 'GenAI Math',
        },
      ],
    },
    {
      id: 'm03-c02',
      moduleId: 'm03-math',
      number: '3.2',
      title: 'Calculus & Optimization Internals',
      subtitle: 'Derivatives, chain rule, gradients, GD/SGD, Momentum, RMSProp, and Adam/AdamW with worked numerical steps',
      difficulty: 'Intermediate',
      estimatedMinutes: 65,
      prerequisites: ['3.1 Linear Algebra for Embeddings & Deep Learning'],
      topicsCovered: [
        'Limits, Derivatives & Partial Derivatives',
        'The Chain Rule & Backpropagation Intuition',
        'Gradient Vector, Directional Steepest Ascent & Jacobians',
        'Gradient Descent (Batch, Mini-Batch, SGD) & Learning Rate Dynamics',
        'Local Minima, Saddle Points & Loss Landscapes',
        'Momentum, RMSProp, Adam & AdamW (Decoupled Weight Decay)',
      ],
      content: `## How Neural Networks Actually Learn

Training any ML model or LLM is an iterative optimization problem: minimize a scalar loss function \`L(theta)\` with respect to millions or billions of parameters \`theta\` using **first-order gradient information**.

### Derivatives, Partial Derivatives & The Chain Rule

- **Derivative** \`df/dx = lim_{h->0} (f(x + h) - f(x)) / h\`: instantaneous rate of change.
- **Partial Derivative** \`dL/dw_i\`: derivative with respect to \`w_i\` holding all other parameters fixed.
- **Gradient** \`grad L(w) = [dL/dw_1, ..., dL/dw_d]^T\`: points in the direction of **steepest ascent**; moving in \`-grad L(w)\` decreases the loss fastest locally.
- **Chain Rule**: For composite function \`L(g(w))\`, \`dL/dw = (dL/dg) * (dg/dw)\`. **Backpropagation** is simply reverse-mode automatic differentiation applying the chain rule from the scalar loss backward through every layer in one pass!

\`\`\`mermaid
flowchart LR
    X["Input x"] --> Z["z = w*x + b"]
    Z --> Y["y_hat = sigma(z)"]
    Y --> L["Loss L = 0.5*(y_hat - y)^2"]
    L -. "dL/dy_hat" .-> Y
    Y -. "dL/dz = dL/dy_hat * dy_hat/dz" .-> Z
    Z -. "dL/dw = dL/dz * x" .-> W["Update w <- w - lr * dL/dw"]
\`\`\`

### Worked Numerical Example: One Step of Backprop + Gradient Descent

Suppose \`y_hat = w * x\`, loss \`L(w) = 0.5 * (y_hat - y)^2\`, with \`x = 2.0\`, \`y = 10.0\`, initial \`w_0 = 3.0\`, learning rate \`eta = 0.1\`:
1. **Forward pass**: \`y_hat = 3.0 * 2.0 = 6.0\`; \`L = 0.5 * (6.0 - 10.0)^2 = 8.0\`.
2. **Backward pass (Chain Rule)**:
   - \`dL / dy_hat = (y_hat - y) = 6.0 - 10.0 = -4.0\`
   - \`dy_hat / dw = x = 2.0\`
   - \`dL / dw = (-4.0) * (2.0) = -8.0\`
3. **Gradient Descent Update**:
   - \`w_1 = w_0 - eta * (dL/dw) = 3.0 - 0.1 * (-8.0) = 3.8\`
4. **New Loss**: \`y_hat = 3.8 * 2.0 = 7.6\`; \`L = 0.5 * (7.6 - 10.0)^2 = 2.88\` (down from \`8.0\`!).

### Optimizer Evolution: From SGD to AdamW

| Optimizer | Update Mechanism | Strengths | Memory Overhead (per param) |
| --- | --- | --- | --- |
| **SGD** | \`w <- w - lr * g\` | Simple, great generalization on vision CNNs | \`0\` extra states |
| **SGD + Momentum** | \`v <- beta*v + g\`; \`w <- w - lr * v\` | Dampens oscillations in ravines, escapes flat regions | \`1x\` (velocity \`v\`) |
| **RMSProp** | Divides \`g\` by \`sqrt(EMA(g^2))\` | Adapts per-parameter learning rate for sparse/varying scales | \`1x\` (second moment \`s\`) |
| **Adam** | Combines Momentum (\`m\`) + RMSProp (\`v\`) + bias correction | Fast convergence out of the box | \`2x\` (\`m\` and \`v\`) |
| **AdamW** | Adam + **decoupled weight decay** \`w <- w * (1 - lr * wd)\` | Standard optimizer for ALL modern Transformers/LLMs | \`2x\` (\`m\` and \`v\`) |

> **Why AdamW beats Adam + L2:** In plain Adam, adding L2 penalty \`lambda * w\` into the gradient \`g\` gets divided by \`sqrt(v_t)\`, weakening weight decay on parameters with large historical gradients. **AdamW** decouples weight decay so every weight decays uniformly by \`lr * wd * w\`.

### Runnable Example: Comparing GD, Momentum & AdamW from Scratch in NumPy

\`\`\`python
import numpy as np


def rosenbrock_grad(xy: np.ndarray) -> np.ndarray:
    """Gradient of Rosenbrock banana valley f(x,y) = (1-x)^2 + 100*(y-x^2)^2."""
    x, y = xy
    dx = -2.0 * (1.0 - x) - 400.0 * x * (y - x**2)
    dy = 200.0 * (y - x**2)
    return np.array([dx, dy])


def run_adamw(
    start: np.ndarray,
    lr: float = 0.05,
    beta1: float = 0.9,
    beta2: float = 0.999,
    eps: float = 1e-8,
    weight_decay: float = 0.0,
    steps: int = 500,
) -> np.ndarray:
    w = start.astype(float).copy()
    m = np.zeros_like(w)
    v = np.zeros_like(w)

    for t in range(1, steps + 1):
        g = rosenbrock_grad(w)
        # 1. Decoupled weight decay (AdamW)
        w *= (1.0 - lr * weight_decay)
        # 2. First & second moment estimates
        m = beta1 * m + (1.0 - beta1) * g
        v = beta2 * v + (1.0 - beta2) * (g * g)
        # 3. Bias correction for early steps (crucial when t is small!)
        m_hat = m / (1.0 - beta1**t)
        v_hat = v / (1.0 - beta2**t)
        # 4. Adaptive parameter step
        w -= lr * m_hat / (np.sqrt(v_hat) + eps)
    return w


def run_sgd_momentum(start: np.ndarray, lr: float = 0.001, beta: float = 0.9, steps: int = 500) -> np.ndarray:
    w = start.astype(float).copy()
    vel = np.zeros_like(w)
    for _ in range(steps):
        g = rosenbrock_grad(w)
        vel = beta * vel + g
        w -= lr * vel
    return w


if __name__ == "__main__":
    init = np.array([-1.2, 1.0])  # Global minimum is at [1.0, 1.0]
    w_mom = run_sgd_momentum(init)
    w_adamw = run_adamw(init)
    print("SGD+Momentum ->", np.round(w_mom, 4))
    print("AdamW        ->", np.round(w_adamw, 4))
\`\`\``,
      keyConcepts: [
        'The gradient vector points in the direction of steepest ascent; gradient descent steps in the opposite direction.',
        'Backpropagation is reverse-mode automatic differentiation applying the chain rule efficiently from scalar loss to all weights.',
        'In high-dimensional neural network loss landscapes, saddle points are vastly more common than poor local minima.',
        'Adam combines exponentially weighted moving averages of gradients (momentum) and squared gradients (adaptive scaling) with bias correction.',
        'AdamW decouples weight decay from the adaptive gradient step, making regularization consistent across parameters.',
      ],
      quickRevision: [
        'Learning rate too high -> loss diverges/oscillates; learning rate too low -> painfully slow convergence or stalls in plateaus.',
        'Cosine annealing with linear warmup is the standard LR schedule for Transformer training.',
        'Adam/AdamW stores 2 float32 states (`m`, `v`) per parameter = 8 bytes/param in GPU VRAM (e.g., 56 GB just for optimizer states on a 7B model!).',
        'Gradient clipping (`clip_grad_norm_`) caps gradient L2 norm to prevent exploding gradients in deep networks.',
        'Bias correction `m / (1 - beta1^t)` prevents initial updates from being shrunk toward zero because `m_0 = 0, v_0 = 0`.',
      ],
      commonMistakes: [
        'Confusing Adam + L2 regularization with AdamW (decoupled weight decay).',
        'Forgetting `optimizer.zero_grad()` in PyTorch, causing gradients to accumulate across batches unintentionally.',
        'Underestimating GPU VRAM needed for training because people count only model weights and forget optimizer states (`m`, `v`) and activations.',
        'Assuming `grad L = 0` guarantees a global minimum (it could be a local minimum, maximum, or saddle point).',
      ],
      realWorldApplications: [
        'Pretraining and fine-tuning Transformers (GPT, Llama, Claude, Gemini) with AdamW + linear warmup + cosine decay.',
        'Memory-efficient fine-tuning (8-bit AdamW, Adafactor, QLoRA) to shrink optimizer state VRAM.',
        'Diagnosing vanishing/exploding gradients via gradient norm logging during training runs.',
        'Using gradient accumulation across micro-batches to simulate large effective batch sizes on limited GPUs.',
      ],
      interviewQuestions: [
        {
          id: 'm03-c02-iq1',
          level: 'Beginner',
          question: 'Why do we use Mini-Batch Gradient Descent instead of full Batch Gradient Descent or pure single-sample SGD?',
          directAnswer:
            'Full Batch GD is too slow and memory-heavy on large datasets; pure SGD (batch size 1) has high gradient variance and underutilizes GPU matrix parallelism. Mini-batch GD balances GPU SIMD utilization with regularizing gradient noise.',
          explanation:
            'Modern GPUs achieve peak Tensor Core throughput on batched matrix multiplications (GEMMs). A mini-batch (e.g., 32–256 samples) saturates GPU compute while providing a low-variance gradient estimate that still has enough stochastic noise to escape sharp local minima.',
          realWorldContext:
            'In LLM pretraining, global batch sizes often reach 2–4 million tokens via data parallelism + gradient accumulation.',
          followUps: [
            'How does gradient accumulation simulate a batch size of 64 when your GPU only fits batch size 8?',
          ],
          commonMistakes: [
            'Forgetting to divide the loss by `accumulation_steps` during gradient accumulation, effectively multiplying the learning rate by `accumulation_steps`.',
          ],
        },
        {
          id: 'm03-c02-iq2',
          level: 'Intermediate',
          question: 'Why does Adam require bias correction (`m_hat = m / (1 - beta1^t)` and `v_hat = v / (1 - beta2^t)`)?',
          directAnswer:
            'Because `m_0` and `v_0` are initialized to `0`, the exponential moving averages are heavily biased toward zero during the first few steps (especially `v_t` since `beta2 = 0.999`). Dividing by `1 - beta^t` unbiases them.',
          explanation:
            'At `t = 1` with `beta2 = 0.999`, `v_1 = 0.001 * g_1^2`, which is 1000x smaller than the true squared gradient! Without bias correction, dividing by `sqrt(v_1)` would produce a 31x oversized initial step. As `t -> inf`, `1 - beta^t -> 1` and correction vanishes naturally.',
          realWorldContext:
            'Explains why early-step instability still occurs in Transformers and why linear learning-rate warmup is paired with AdamW.',
          followUps: [
            'What happens to Adam’s behavior if `beta2` is lowered from `0.999` to `0.95` (common in LLM pretraining)?',
          ],
          commonMistakes: [
            'Thinking bias correction is related to model bias parameters `b` in `Wx + b`.',
          ],
        },
        {
          id: 'm03-c02-iq3',
          level: 'Advanced',
          question: 'Explain the exact mathematical difference between Adam with L2 regularization and AdamW (Decoupled Weight Decay).',
          directAnswer:
            'In Adam + L2, the weight penalty `lambda * w` is added to the gradient `g` BEFORE computing `m`, `v`, and dividing by `sqrt(v_t)`, so weights with large gradients get weaker regularization. In AdamW, weight decay `-lr * lambda * w` is applied directly to the weights outside the adaptive step.',
          explanation:
            'For plain SGD, L2 regularization and weight decay are mathematically identical. For adaptive optimizers like Adam, coupling L2 into `g` rescales the penalty inversely by `sqrt(v_t)`. Loshchilov & Hutter (2019) proved decoupling weight decay restores proper regularization and dramatically improves Transformer generalization.',
          realWorldContext:
            'Every major LLM training recipe (GPT-3, Llama 3, Mistral, PyTorch `torch.optim.AdamW`) uses AdamW—and excludes LayerNorm/RMSNorm and bias terms from weight decay.',
          followUps: [
            'Why do we typically set `weight_decay = 0.0` for bias terms and LayerNorm/RMSNorm weights?',
          ],
          commonMistakes: [
            'Assuming `weight_decay` in PyTorch `torch.optim.Adam` does the same thing as `torch.optim.AdamW`.',
          ],
        },
        {
          id: 'm03-c02-iq4',
          level: 'Senior',
          question: 'Calculate the approximate GPU VRAM required to train a 7-billion parameter model in mixed precision (BF16 weights + FP32 master weights) with AdamW, excluding activations.',
          directAnswer:
            'Roughly **112 GB** of VRAM (16 bytes per parameter): 2 bytes (BF16 weights) + 2 bytes (BF16 gradients) + 4 bytes (FP32 master weights) + 4 bytes (FP32 Adam `m`) + 4 bytes (FP32 Adam `v`).',
          explanation:
            'Pure BF16 inference takes only `7B * 2 = 14 GB`. Full mixed-precision AdamW training multiplies that by 8x (`16 bytes/param * 7B = 112 GB`) BEFORE counting activation memory! This math explains why single-GPU fine-tuning requires LoRA/QLoRA (freezing base weights so AdamW states only exist for ~1% of params) or ZeRO/FSDP sharding across multiple GPUs.',
          realWorldContext:
            'Back-of-the-envelope VRAM budgeting is a mandatory Senior AI Engineer skill before provisioning expensive A100/H100 clusters.',
          followUps: [
            'How does Activation Checkpointing (Gradient Checkpointing) trade compute for VRAM?',
          ],
          commonMistakes: [
            'Thinking a 7B model in BF16 (14 GB) can be full-parameter fine-tuned with AdamW on a single 24 GB RTX 4090.',
          ],
        },
      ],
      quiz: [
        {
          id: 'm03-c02-q1',
          question: 'Which direction does the gradient vector `grad L(w)` point?',
          options: [
            'Direction of steepest descent of L',
            'Direction of steepest ascent of L',
            'Perpendicular to the loss change',
            'Always toward the origin',
          ],
          correctIndex: 1,
          explanation:
            'The gradient points in the direction of steepest ascent; therefore Gradient Descent subtracts `lr * grad L(w)` to descend.',
        },
        {
          id: 'm03-c02-q2',
          question: 'How many extra floating-point state tensors per parameter does AdamW maintain compared to plain SGD?',
          options: ['0', '1', '2', '4'],
          correctIndex: 2,
          explanation:
            'AdamW maintains two per-parameter tensors: the first moment `m` (exponential moving average of gradients) and second moment `v` (exponential moving average of squared gradients).',
        },
        {
          id: 'm03-c02-q3',
          question: 'What is the primary cause of "vanishing gradients" in deep networks with sigmoid activations?',
          options: [
            'The learning rate is too high',
            'The derivative of sigmoid is at most 0.25, so multiplying many derivatives via the chain rule shrinks gradients exponentially toward 0',
            'Weight decay sets all gradients to zero',
            'Batch size is too large',
          ],
          correctIndex: 1,
          explanation:
            'By the chain rule, multiplying `L` terms each `<= 0.25` decays gradients as `0.25^L -> 0`, which is why ReLU/GELU/SiLU and residual skip connections are used.',
        },
      ],
      flashcards: [
        {
          id: 'm03-c02-fc1',
          front: 'What is backpropagation in one sentence?',
          back: 'Reverse-mode automatic differentiation that computes gradients of a scalar loss with respect to all model parameters in one backward pass via the chain rule.',
          tag: 'Calculus',
        },
        {
          id: 'm03-c02-fc2',
          front: 'What is the exact memory cost per parameter for mixed-precision (BF16 + FP32 master) AdamW training?',
          back: '16 bytes/param: 2B (BF16 weight) + 2B (BF16 grad) + 4B (FP32 master weight) + 4B (Adam m) + 4B (Adam v).',
          tag: 'Optimization',
        },
        {
          id: 'm03-c02-fc3',
          front: 'Why are saddle points more problematic than local minima in deep learning?',
          back: 'In million-dimensional spaces, having all Hessian eigenvalues positive (a true local minimum) is exponentially rare, whereas saddle points (mixed positive/negative curvature) have near-zero gradients that stall naive GD.',
          tag: 'Optimization',
        },
      ],
    },
    {
      id: 'm03-c03',
      moduleId: 'm03-math',
      number: '3.3',
      title: 'Probability & Statistics for ML and LLMs',
      subtitle: 'Distributions, Bayes’ theorem, expectation, variance, hypothesis testing, sampling, and bias-variance trade-off',
      difficulty: 'Intermediate',
      estimatedMinutes: 65,
      prerequisites: ['3.1 Linear Algebra for Embeddings & Deep Learning'],
      topicsCovered: [
        'Conditional Probability, Independence & Bayes’ Theorem',
        'Random Variables, Expectation (Mean), Variance & Standard Deviation',
        'Key Distributions: Bernoulli, Binomial, Categorical & Normal (Gaussian)',
        'Covariance, Correlation & Law of Large Numbers / CLT',
        'Hypothesis Testing, p-values & Confidence Intervals (A/B Testing Prompts/Models)',
        'Bias-Variance Trade-off & LLM Cross-Entropy / Perplexity Intuition',
      ],
      content: `## Probability: The Engine Behind LLMs & Evaluation

An LLM is literally a conditional probability distribution over the next token:
\`P(w_t | w_1, w_2, ..., w_{t-1}) = softmax(logits / T)\`.
And deciding whether Prompt B actually beats Prompt A on an evaluation benchmark is a **statistical hypothesis test**, not a gut-feel check on 5 examples.

### Conditional Probability & Bayes’ Theorem

\`P(A | B) = [P(B | A) * P(A)] / P(B)\`
- \`P(A)\`: **Prior** probability before seeing evidence \`B\`.
- \`P(B | A)\`: **Likelihood** of observing \`B\` assuming \`A\` is true.
- \`P(A | B)\`: **Posterior** updated belief after seeing \`B\`.

### Solved Numerical Example 1: Bayes’ Theorem in Hallucination / Guardrail Detection

Suppose 2% of LLM responses contain a factual hallucination (\`P(H) = 0.02\`). Your guardrail detector catches 90% of hallucinations (\`P(Flag | H) = 0.90\`), but has a 5% false-positive rate on accurate answers (\`P(Flag | ~H) = 0.05\`).
If the detector flags a response, what is the probability it is *actually* a hallucination?
1. Total flag probability:
   \`P(Flag) = P(Flag | H)P(H) + P(Flag | ~H)P(~H) = (0.90)(0.02) + (0.05)(0.98) = 0.018 + 0.049 = 0.067\`
2. Posterior probability:
   \`P(H | Flag) = 0.018 / 0.067 ≈ 26.87%\`!
Even with 90% sensitivity and 95% specificity, **73% of flagged alerts are false positives** because the base rate (\`2%\`) is low (the classic **Base Rate Fallacy**!).

### Key Probability Distributions in AI

| Distribution | Support | Parameters | Mean / Variance | AI / ML Use Case |
| --- | --- | --- | --- | --- |
| **Bernoulli** | \`{0, 1}\` | \`p\` | \`p\` / \`p(1-p)\` | Binary classification, single pass/fail eval |
| **Binomial** | \`{0, ..., n}\` | \`n, p\` | \`np\` / \`np(1-p)\` | Number of passing test cases out of \`n\` prompts |
| **Categorical** | \`{1, ..., V}\` | \`p_1..p_V\` | — | Next-token distribution over vocabulary size \`V\` |
| **Normal (Gaussian)** | \`(-inf, +inf)\` | \`mu, sigma^2\` | \`mu\` / \`sigma^2\` | Weight initialization, diffusion noise, CLT eval scores |

### Bias-Variance Trade-off

For any estimator \`f_hat(x)\`, expected squared prediction error decomposes into three terms:
\`E[(y - f_hat(x))^2] = Bias^2 + Variance + Irreducible Noise\`

\`\`\`mermaid
flowchart LR
    ERR["Total Test Error"] --> B["Bias^2 (Underfitting: model too simple)"]
    ERR --> V["Variance (Overfitting: model memorizes noise)"]
    ERR --> N["Irreducible Noise (Bayes optimal floor)"]
\`\`\`

### Hypothesis Testing & Confidence Intervals for LLM Evals

When comparing two prompts or models on \`n\` test examples:
- **Null Hypothesis (\`H_0\`)**: Model A and Model B have equal accuracy.
- **p-value**: Probability of observing a difference at least this extreme *assuming \`H_0\` is true*. (It is **NOT** the probability that \`H_0\` is true!)
- **95% Confidence Interval for accuracy \`p_hat\`**: \`p_hat ± 1.96 * sqrt(p_hat * (1 - p_hat) / n)\`.
  - **Numerical check**: On \`n = 50\` evals with \`p_hat = 0.80\`, margin of error is \`1.96 * sqrt(0.16 / 50) = ±11.1%\`! You need \`n >= 400\` just to shrink the 95% CI to \`±4%\`.

### Runnable Example: Bayes, Bootstrap Confidence Interval & Paired Significance Test

\`\`\`python
import math
import numpy as np


def bayes_posterior(prior: float, sensitivity: float, false_positive_rate: float) -> float:
    evidence = sensitivity * prior + false_positive_rate * (1.0 - prior)
    return (sensitivity * prior) / evidence


def wilson_or_wald_ci(successes: int, n: int, z: float = 1.96) -> tuple[float, float]:
    """95% normal-approximation confidence interval for eval pass rate."""
    p = successes / n
    se = math.sqrt(p * (1.0 - p) / n)
    return (max(0.0, p - z * se), min(1.0, p + z * se))


def paired_bootstrap_pvalue(scores_a: np.ndarray, scores_b: np.ndarray, n_boot: int = 10_000) -> float:
    """
    Non-parametric paired bootstrap test for Model B > Model A on the exact same eval set.
    Much higher statistical power than unpaired tests!
    """
    rng = np.random.default_rng(42)
    diffs = scores_b - scores_a
    n = len(diffs)
    boot_means = rng.choice(diffs, size=(n_boot, n), replace=True).mean(axis=1)
    # Fraction of bootstrap samples where Model B fails to beat Model A
    return float(np.mean(boot_means <= 0.0))


if __name__ == "__main__":
    post = bayes_posterior(prior=0.02, sensitivity=0.90, false_positive_rate=0.05)
    print(f"P(Hallucination | Flagged) = {post:.2%}")

    lo, hi = wilson_or_wald_ci(successes=80, n=100)
    print(f"80/100 eval accuracy 95% CI: [{lo:.3f}, {hi:.3f}]")

    # Compare Prompt A vs Prompt B on 200 shared questions
    rng = np.random.default_rng(7)
    a = rng.binomial(1, 0.72, size=200)
    b = np.clip(a + rng.binomial(1, 0.15, size=200) - rng.binomial(1, 0.03, size=200), 0, 1)
    p_val = paired_bootstrap_pvalue(a, b)
    print(f"Mean A={a.mean():.3f}, Mean B={b.mean():.3f}, Paired bootstrap p-value={p_val:.4f}")
\`\`\``,
      keyConcepts: [
        'Bayes’ theorem updates prior beliefs with likelihoods; ignoring low base rates causes the Base Rate Fallacy in classifiers and guardrails.',
        'Expectation is linear (E[aX + bY] = aE[X] + bE[Y]), while Variance scales quadratically (Var(aX) = a^2 Var(X)) and adds only for uncorrelated variables.',
        'The Central Limit Theorem (CLT) states that the mean of n i.i.d. samples approaches a Normal distribution with standard error sigma / sqrt(n).',
        'A p-value is P(data >= observed | H_0 is true), NOT the probability that H_0 is true.',
        'Expected squared error decomposes into Bias^2 + Variance + Irreducible Noise.',
      ],
      quickRevision: [
        'Standard error shrinks as `1 / sqrt(n)`: cutting confidence-interval width in half requires **4x** as many evaluation examples.',
        'Covariance measures linear co-movement in raw units; Pearson Correlation normalizes it to `[-1, +1]`.',
        'Correlation does NOT imply causation (always watch for confounders and selection bias).',
        'Cross-entropy loss `-log P(y_true)` is negative log-likelihood; Perplexity is `exp(average cross-entropy)`.',
        'Always use **paired** statistical tests (paired bootstrap / McNemar’s test) when evaluating two LLMs on the exact same benchmark prompts.',
      ],
      commonMistakes: [
        'Declaring Prompt B "better" than Prompt A after seeing 82% vs 78% on only 50 examples (completely inside statistical noise!).',
        'Interpreting `p = 0.03` as "there is a 3% chance the null hypothesis is true" (wrong — it is `P(data | H_0)`, not `P(H_0 | data)`).',
        'Assuming `Cov(X, Y) = 0` implies `X` and `Y` are independent (zero covariance only rules out *linear* correlation, e.g., `Y = X^2` with symmetric `X`).',
        'Ignoring the Base Rate Fallacy when evaluating rare-event detectors (fraud, PII leaks, hallucinations) using accuracy instead of Precision/Recall/PR-AUC.',
      ],
      realWorldApplications: [
        'Running statistically rigorous A/B tests and paired bootstrap evaluations for prompt engineering and model upgrades.',
        'Controlling LLM decoding randomness via Temperature scaling (`softmax(z / T)`), Top-K, and Nucleus (Top-p) sampling.',
        'Evaluating rare-event safety guardrails (hallucination / jailbreak classifiers) with Precision-Recall curves rather than accuracy.',
        'Understanding Perplexity (`exp(CE)`) and KL Divergence (`D_KL(P || Q)`) in RLHF / DPO alignment.',
      ],
      interviewQuestions: [
        {
          id: 'm03-c03-iq1',
          level: 'Beginner',
          question: 'Why is Accuracy a terrible metric for a rare-event classifier (e.g., 0.5% jailbreak or fraud rate), and what should you use instead?',
          directAnswer:
            'A dummy classifier that always predicts "safe" achieves 99.5% accuracy while catching 0% of attacks. Use Precision, Recall, F1-score, and Precision-Recall AUC (PR-AUC), which directly measure minority-class detection.',
          explanation:
            'Accuracy is dominated by True Negatives on imbalanced datasets. Even ROC-AUC can look deceptively high when True Negatives dwarf False Positives. PR-AUC focuses strictly on the positive class (`Precision = TP / (TP + FP)`, `Recall = TP / (TP + FN)`).',
          realWorldContext:
            'In production LLM guardrails (PII detection, prompt-injection filters), tuning the decision threshold on a Precision-Recall curve balances safety against frustrating false-positive refusals.',
          followUps: [
            'When would you optimize for high Recall vs high Precision?',
          ],
          commonMistakes: [
            'Relying solely on ROC-AUC for heavily imbalanced (1:1000) datasets.',
          ],
        },
        {
          id: 'm03-c03-iq2',
          level: 'Intermediate',
          question: 'What is the exact meaning of a p-value of 0.04, and why is "peeking" at an A/B test every hour until `p < 0.05` statistically invalid?',
          directAnswer:
            'A p-value of 0.04 means that IF the null hypothesis (no true difference) were true, you would see a result at least this extreme 4% of the time by random chance. Repeatedly peeking and stopping the moment `p < 0.05` inflates the true false-positive rate far above 5% (the multiple-testing / optional-stopping problem).',
          explanation:
            'Under `H_0`, a running p-value performs a random walk that will eventually cross 0.05 even when there is zero real effect. To stop early legitimately, use sequential testing methods (e.g., alpha-spending / SPRT / always-valid p-values) or fix sample size `n` in advance via power analysis.',
          realWorldContext:
            'Teams running live A/B tests on RAG ranking algorithms routinely ship placebo changes because they stop the experiment the first morning `p` dips below `0.05`.',
          followUps: [
            'What is the Bonferroni correction when testing 20 prompt variants simultaneously?',
          ],
          commonMistakes: [
            'Defining `p = 0.04` as "96% probability that Variant B is better than Variant A."',
          ],
        },
        {
          id: 'm03-c03-iq3',
          level: 'Advanced',
          question: 'Explain the relationship between Cross-Entropy, KL Divergence, and LLM Perplexity.',
          directAnswer:
            'Cross-entropy `H(P, Q) = H(P) + D_KL(P || Q)` measures average bits/nats needed to encode true distribution `P` using model `Q`. Since true data entropy `H(P)` is constant, minimizing Cross-Entropy is mathematically identical to minimizing KL Divergence `D_KL(P || Q)`. Perplexity is `exp(H(P, Q))`, representing the model’s effective branching factor per token.',
          explanation:
            'If a language model assigns probability `0.1` to every true next token, its cross-entropy is `-ln(0.1) = 2.302` nats and its perplexity is `exp(2.302) = 10` — equivalent to guessing uniformly among 10 equally likely tokens at each step.',
          realWorldContext:
            'KL Divergence is also used explicitly as a penalty term in RLHF (`reward - beta * D_KL(pi || pi_ref)`) to prevent the fine-tuned policy from drifting too far from the base model and hacking the reward model.',
          followUps: [
            'Why is KL Divergence asymmetric (`D_KL(P || Q) != D_KL(Q || P)`), and what is the difference between forward KL (mean-seeking) and reverse KL (mode-seeking)?',
          ],
          commonMistakes: [
            'Calling KL Divergence a true mathematical distance metric (it is neither symmetric nor satisfies the triangle inequality).',
          ],
        },
        {
          id: 'm03-c03-iq4',
          level: 'Senior',
          question: 'Your team runs an LLM-as-a-Judge evaluation on 100 prompts comparing Model A (76%) vs Model B (81%). How do you determine whether this +5% gain is real or noise, and how would you design the eval to maximize statistical power?',
          directAnswer:
            'Run a **paired** significance test (McNemar’s test or paired bootstrap) on the per-prompt differences `b_i - a_i`, because both models are scored on the exact same 100 prompts, canceling out question-difficulty variance. Also account for LLM-judge variance by setting `temperature=0`, running position-swapped pairwise comparisons to remove position bias, and estimating the minimum detectable effect via power analysis.',
          explanation:
            'An unpaired two-proportion z-test on 100 samples has a standard error of `~5.8%`, making a `+5%` gain statistically indistinguishable from noise (`p ~ 0.39`). Pairing on the same prompts removes shared item variance (when both models get easy questions right and hard questions wrong), sharply shrinking SE. If still underpowered, expand the eval set (4x samples halves SE).',
          realWorldContext:
            'Avoids shipping regressions disguised as "+3% benchmark gains" in enterprise RAG and agentic evaluation pipelines.',
          followUps: [
            'How do you calibrate an LLM-as-a-Judge’s bias against a small gold human-labeled set?',
          ],
          commonMistakes: [
            'Using an unpaired t-test on paired prompt evaluations, throwing away statistical power, or ignoring LLM judge position bias.',
          ],
        },
      ],
      quiz: [
        {
          id: 'm03-c03-q1',
          question: 'To cut the width of a 95% confidence interval in half, how much larger must your sample size `n` be?',
          options: ['2x larger', '4x larger', '8x larger', '10x larger'],
          correctIndex: 1,
          explanation: 'Standard error scales as `1 / sqrt(n)`, so halving the margin of error requires `2^2 = 4x` as many samples.',
        },
        {
          id: 'm03-c03-q2',
          question: 'In the Bias-Variance decomposition, a deep decision tree that achieves 100% training accuracy and 62% test accuracy suffers primarily from:',
          options: ['High Bias', 'High Variance (Overfitting)', 'Zero Irreducible Noise', 'Low Sample Size Bias'],
          correctIndex: 1,
          explanation:
            'Perfect training performance paired with poor generalization indicates the model memorized training noise — classic High Variance (overfitting).',
        },
        {
          id: 'm03-c03-q3',
          question: 'If an LLM has an average cross-entropy loss of `ln(8)` nats per token on a test corpus, what is its Perplexity?',
          options: ['3', '8', '64', 'ln(8)'],
          correctIndex: 1,
          explanation: 'Perplexity is `exp(cross_entropy) = exp(ln(8)) = 8`, meaning an effective branching factor of 8 tokens per step.',
        },
      ],
      flashcards: [
        {
          id: 'm03-c03-fc1',
          front: 'Write Bayes’ Theorem and name its three right-hand terms.',
          back: '`P(A | B) = P(B | A) * P(A) / P(B)` — Likelihood `P(B|A)`, Prior `P(A)`, and Marginal Evidence `P(B)`.',
          tag: 'Probability',
        },
        {
          id: 'm03-c03-fc2',
          front: 'What is the difference between Variance and Standard Deviation?',
          back: 'Variance is the average squared deviation from the mean (`Var(X) = E[(X - mu)^2]`); Standard Deviation is `sqrt(Var(X))`, bringing it back to the original units of `X`.',
          tag: 'Statistics',
        },
        {
          id: 'm03-c03-fc3',
          front: 'Why is a paired bootstrap test better than an unpaired test for comparing two LLM prompts on the same benchmark?',
          back: 'Evaluating both prompts on the exact same questions cancels out question-difficulty variance, drastically increasing statistical power.',
          tag: 'LLM Evals',
        },
      ],
    },
  ],
};
