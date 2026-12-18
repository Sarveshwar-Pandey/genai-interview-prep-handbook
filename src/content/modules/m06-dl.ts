import type { Module } from '../../types/curriculum';

export const module06Dl: Module = {
  id: 'm06-dl',
  number: 6,
  slug: 'deep-learning',
  title: 'Deep Learning Foundations & Practical PyTorch',
  shortTitle: 'Deep Learning',
  description:
    'Master neural network mechanics, backpropagation, modern architectures (CNN, RNN/LSTM, VAE, GAN, Diffusion, Attention), optimization, normalization, and production PyTorch with AMP mixed precision.',
  phase: 'ML & Deep Learning',
  difficulty: 'Intermediate',
  estimatedHours: 14,
  prerequisites: ['Classical Machine Learning', 'Linear Algebra & Multivariable Calculus'],
  chapters: [
    {
      id: 'ch-06-01',
      moduleId: 'm06-dl',
      number: '6.1',
      title: 'Neural Network Foundations & Backpropagation',
      subtitle:
        'Perceptrons, modern activations (ReLU/GELU/SiLU), loss functions, computational graphs, chain-rule backprop, initialization, and gradient stability.',
      difficulty: 'Intermediate',
      estimatedMinutes: 80,
      prerequisites: ['Matrix multiplication', 'Partial derivatives & chain rule'],
      topicsCovered: [
        'Perceptrons, MLPs, weights, biases & Universal Approximation Theorem',
        'Activation functions: Sigmoid, Tanh, ReLU, GELU, SiLU/Swish, Softmax',
        'Forward pass & loss functions: MSE, Binary & Categorical Cross-Entropy',
        'Computational graphs & reverse-mode automatic differentiation (Backpropagation)',
        'Xavier/Glorot vs Kaiming/He weight initialization',
        'Vanishing & exploding gradients and architectural remedies',
      ],
      content: `## 1. From Perceptrons to Multi-Layer Perceptrons (MLPs)

A single artificial neuron computes an affine transformation followed by a **non-linear activation** $\\phi$:

$$z = w^T x + b, \\qquad a = \\phi(z)$$

Without non-linear activations, stacking 100 linear layers collapses into a single linear matrix ($W_2(W_1 x) = (W_2 W_1)x$). Non-linearity allows even a shallow network with sufficient width to approximate any continuous function on a compact domain (**Universal Approximation Theorem**), while **depth** lets networks learn compositional hierarchies with exponentially fewer parameters.

---

## 2. Activation Functions: Classic to Modern LLM Standard

| Activation | Formula | Range | Key Properties & Where Used |
| :--- | :--- | :--- | :--- |
| **Sigmoid** | $\\sigma(z) = \\frac{1}{1+e^{-z}}$ | $(0, 1)$ | Binary output probabilities; saturates ($\\sigma' \\le 0.25$) causing vanishing gradients in hidden layers |
| **Tanh** | $\\tanh(z)$ | $(-1, 1)$ | Zero-centered, still saturates at large $|z|$; used in LSTM/GRU gates |
| **ReLU** | $\\max(0, z)$ | $[0, \\infty)$ | Fast, non-saturating for $z>0$; risks "Dying ReLU" (zero gradient for $z<0$) |
| **GELU** | $z \\cdot \\Phi(z)$ | $(-0.17, \\infty)$ | Smooth stochastic-like gating; standard in **BERT, GPT-2, GPT-3, ViT** |
| **SiLU (Swish)** | $z \\cdot \\sigma(z)$ | $(-0.28, \\infty)$ | Smooth, non-monotonic; powers **SwiGLU** in **Llama, Mistral, Qwen, Gemma** |
| **Softmax** | $\\frac{e^{z_k}}{\\sum_j e^{z_j}}$ | $(0, 1)$, sums to 1 | Multi-class & next-token probability distributions over vocabulary |

> **Numerical Stability**: Never compute \`softmax(logits)\` followed by \`log\`. Use \`F.cross_entropy(logits, targets)\`, which fuses the **log-sum-exp trick** (subtracting $\\max(z)$ before exponentiating) to prevent float32/float16 overflow (\`NaN\`).

---

## 3. Computational Graphs & Backpropagation

**Backpropagation** is reverse-mode automatic differentiation: it applies the multivariable **chain rule** backwards from scalar loss $\\mathcal{L}$ to every weight in a single backward pass, costing roughly $2\\times$ the compute of the forward pass regardless of how many millions of parameters exist.

\`\`\`mermaid
flowchart LR
    X["Input x"] --> Z["z = Wx + b"]
    W["Weights W, b"] --> Z
    Z --> A["a = GELU(z)"]
    A --> L["Loss L(a, y)"]
    L -. "dL/da" .-> A
    A -. "dL/dz = dL/da * GELU'(z)" .-> Z
    Z -. "dL/dW = (dL/dz) x^T" .-> W
\`\`\`

### Minimal NumPy 2-Layer MLP Forward + Backward Pass
\`\`\`python
import numpy as np

def relu(z):
    return np.maximum(0.0, z)

def relu_grad(z):
    return (z > 0.0).astype(float)

def softmax(logits):
    shifted = logits - np.max(logits, axis=1, keepdims=True)
    exp_z = np.exp(shifted)
    return exp_z / np.sum(exp_z, axis=1, keepdims=True)

# He (Kaiming) initialization for ReLU layers
rng = np.random.default_rng(42)
N, D_in, H, C = 64, 16, 32, 4
X = rng.standard_normal((N, D_in))
y = rng.integers(0, C, size=N)

W1 = rng.standard_normal((D_in, H)) * np.sqrt(2.0 / D_in)
b1 = np.zeros((1, H))
W2 = rng.standard_normal((H, C)) * np.sqrt(2.0 / H)
b2 = np.zeros((1, C))

# Forward pass
z1 = X @ W1 + b1
a1 = relu(z1)
logits = a1 @ W2 + b2
probs = softmax(logits)

# Cross-entropy loss
loss = -np.mean(np.log(probs[np.arange(N), y] + 1e-12))

# Backward pass (exact analytical gradients)
dlogits = probs.copy()
dlogits[np.arange(N), y] -= 1.0
dlogits /= N

dW2 = a1.T @ dlogits
db2 = np.sum(dlogits, axis=0, keepdims=True)
da1 = dlogits @ W2.T
dz1 = da1 * relu_grad(z1)
dW1 = X.T @ dz1
db1 = np.sum(dz1, axis=0, keepdims=True)

print(f"Initial CE loss: {loss:.4f} (expected ~ln({C}) = {np.log(C):.4f})")
print(f"Gradient norm ||dW1||: {np.linalg.norm(dW1):.4f}")
\`\`\`

---

## 4. Initialization & Vanishing / Exploding Gradients

If weights are initialized to all zeros, every neuron in a layer receives identical gradients (**symmetry problem**) and learns the exact same feature. If weights are too small or too large, activations and gradients shrink exponentially to $0$ (**vanishing**) or blow up to \`Inf/NaN\` (**exploding**) across $L$ layers ($\\propto \\lambda^L$).

| Initialization | Variance Formula | Designed For |
| :--- | :--- | :--- |
| **Xavier / Glorot** | $\\text{Var}(W) = \\frac{2}{n_{\\text{in}} + n_{\\text{out}}}$ | Linear, Tanh, Sigmoid activations |
| **Kaiming / He** | $\\text{Var}(W) = \\frac{2}{n_{\\text{in}}}$ | ReLU / GELU / SiLU (compensates for half-zeroed variance) |

### Production Remedies for Gradient Instability
1. **Residual (Skip) Connections** ($y = x + F(x)$): Creates an unimpeded gradient highway ($\\frac{\\partial y}{\\partial x} = I + \\frac{\\partial F}{\\partial x}$).
2. **Normalization** (LayerNorm / RMSNorm / BatchNorm): Keeps activation variance near 1 across depth.
3. **Non-saturating activations** (ReLU, GELU, SiLU) + proper **He/Xavier init**.
4. **Gradient Clipping** (\`clip_grad_norm_(params, max_norm=1.0)\`): Caps exploding gradient spikes—standard in every LLM training loop.
`,
      keyConcepts: [
        'Non-linear activations prevent multi-layer networks from collapsing into a single linear transformation',
        'Backpropagation computes exact gradients for all parameters in O(1) backward passes via reverse-mode autodiff',
        'Softmax + Cross-Entropy has the remarkably clean gradient (probs - y_one_hot) / N',
        'He initialization preserves activation variance through ReLU/GELU layers; Xavier is for Tanh/Sigmoid',
        'Residual connections, normalization, and gradient clipping are the core pillars enabling very deep networks',
      ],
      quickRevision: [
        'Never initialize weights to zero (breaks symmetry); biases can be initialized to zero.',
        'Always pass raw logits (NOT softmax probabilities) to PyTorch nn.CrossEntropyLoss().',
        'Sigmoid max derivative is 0.25 -> stacking 10 sigmoid layers shrinks gradients by at least 0.25^10 ≈ 10^-6.',
        'GELU and SiLU/SwiGLU are the modern defaults in Transformers and LLMs.',
        'Use gradient norm clipping (max_norm=1.0) to tame exploding gradients in RNNs and Transformers.',
      ],
      commonMistakes: [
        'Applying Softmax inside model.forward() and then passing probabilities into nn.CrossEntropyLoss() (applies log-softmax twice!).',
        'Initializing all weights to 0.0, causing every hidden unit in a layer to remain identical forever.',
        'Using Sigmoid in deep hidden layers instead of ReLU/GELU/SiLU.',
        'Forgetting to check for NaN/Inf gradients when training with high learning rates without gradient clipping.',
      ],
      realWorldApplications: [
        'Every Transformer MLP block (SwiGLU / GELU feed-forward layer) and next-token Cross-Entropy head in modern LLMs.',
        'Custom differentiable loss functions (contrastive InfoNCE loss for embedding models, DPO loss for alignment).',
        'Diagnosing exploding loss spikes during LLM pretraining via per-layer gradient norm telemetry.',
      ],
      interviewQuestions: [
        {
          id: 'iq-06-01-1',
          level: 'Beginner',
          question:
            'What happens if you initialize all weights of a neural network to zero? What about biases?',
          directAnswer:
            'Initializing all weights to zero causes the symmetry problem: every neuron in a layer computes the exact same output and receives the exact same gradient, so the entire layer behaves like a single neuron. Biases, however, can safely be initialized to zero because random weights already break symmetry.',
          explanation:
            'If $W = 0$, every hidden unit outputs $a_j = \\phi(b_j)$ identically, and every row of $\\frac{\\partial \\mathcal{L}}{\\partial W}$ is identical. No matter how many epochs you train, neurons in the same layer never specialize. Breaking symmetry requires random initialization scaled by fan-in (He/Xavier) so activations maintain unit variance across layers.',
          realWorldContext:
            'In LoRA fine-tuning, matrix A is initialized randomly (Kaiming) while matrix B is initialized to exact zeros so the adapter starts as a clean identity residual ($\\Delta W = B A = 0$) while still breaking symmetry on step 1.',
          followUps: [
            'Why does LoRA initialize B = 0 and A = random rather than both zero or both random?',
            'Why does He initialization use sqrt(2 / n_in) instead of sqrt(1 / n_in)?',
          ],
          commonMistakes: [
            'Saying weights cannot be zero because gradients will be zero—for the last layer biases/weights, some gradients are non-zero, but symmetry prevents hidden neurons from differentiating.',
          ],
        },
        {
          id: 'iq-06-01-2',
          level: 'Intermediate',
          question:
            'Why should you never apply Softmax before nn.CrossEntropyLoss in PyTorch, and how does the log-sum-exp trick prevent numerical overflow?',
          directAnswer:
            'nn.CrossEntropyLoss expects raw unnormalized logits and internally computes LogSoftmax + NLLLoss. Applying Softmax first double-normalizes probabilities, slows convergence, and loses the numerical stability of the fused log-sum-exp trick.',
          explanation:
            'For large logits like $z = [1000, 1001]$, computing $e^{1000}$ overflows float32 to Inf, yielding Inf/Inf = NaN. The log-sum-exp trick subtracts $m = \\max_j z_j$ first: $\\log \\sum_j e^{z_j} = m + \\log \\sum_j e^{z_j - m}$. Since $z_j - m \\le 0$, every exponent is in $(0, 1]$, guaranteeing zero overflow and accurate gradients even for extreme logits.',
          codeExample: `import torch
import torch.nn.functional as F

logits = torch.tensor([[1000.0, 1001.0]])
target = torch.tensor([1])
# Safe: fused log-sum-exp inside cross_entropy
loss = F.cross_entropy(logits, target)  # tensor(0.3133)`,
          codeLanguage: 'python',
          realWorldContext:
            'This is one of the most common subtle PyTorch bugs—models still "train" slowly with double-softmax, making it hard to spot without inspecting logits.',
          followUps: [
            'What is the exact gradient of Cross-Entropy loss with respect to the pre-softmax logits?',
            'How does label smoothing modify the Cross-Entropy target distribution?',
          ],
          commonMistakes: [
            'Putting nn.Softmax(dim=-1) at the end of a classification model\'s forward() method.',
          ],
        },
        {
          id: 'iq-06-01-3',
          level: 'Advanced',
          question:
            'Why do modern LLMs (Llama, Mistral, Qwen) use SiLU/SwiGLU or GELU instead of plain ReLU?',
          directAnswer:
            'ReLU has a hard zero cutoff for negative inputs (causing dead neurons and non-smooth gradients at 0), whereas GELU and SiLU are smooth everywhere with a slight negative dip that improves gradient flow. SwiGLU adds a multiplicative gating branch that empirically yields lower perplexity per FLOP.',
          explanation:
            'In SwiGLU, the FFN computes $\\text{SwiGLU}(x) = (\\text{SiLU}(x W_1) \\odot (x W_3)) W_2$. The elementwise gate $x W_3$ lets the network dynamically modulate information flow per feature channel. To keep total parameter count and FLOPs equal to a standard 4d FFN, SwiGLU sets the hidden dimension to $\\frac{8}{3}d$ (rounded to a multiple of 256 for GPU Tensor Core alignment).',
          realWorldContext:
            'Almost every open-weight frontier LLM since PaLM and Llama-1 adopted SwiGLU after Shazeer (2020) showed consistent pretraining loss improvements over ReLU and GELU.',
          followUps: [
            'Why is the SwiGLU hidden dimension set to ~(8/3)*d_model instead of 4*d_model?',
            'When might plain ReLU still be preferred in inference-optimized LLMs (e.g., activation sparsity)?',
          ],
          commonMistakes: [
            'Forgetting that SwiGLU requires 3 weight matrices (gate, up, down) instead of 2.',
          ],
        },
        {
          id: 'iq-06-01-4',
          level: 'Senior',
          question:
            'During training of a 24-layer neural network, you observe the loss suddenly spikes to NaN at step 4,200. How do you systematically diagnose and fix it?',
          directAnswer:
            'Log per-layer gradient norms, activation max-abs values, and weight norms around step 4,200; check for missing gradient clipping, overly high learning rate / short warmup, Pre-Norm vs Post-Norm instability, fp16 underflow/overflow (switch to bf16), or corrupted/extreme outlier batches.',
          explanation:
            'Loss spikes in deep models typically arise from: (1) Exploding gradients on an outlier batch—fix with global gradient norm clipping (max_norm=1.0) and cosine LR warmup. (2) FP16 dynamic range overflow (max ~65,504)—switch to BF16 (same exponent range as FP32, no GradScaler needed). (3) Attention logit growth (QK^T exploding)—fix with QK-Norm or z-loss regularization. (4) Post-Norm Transformer instability—switch to Pre-Norm (RMSNorm before Attention/FFN). Inspect the exact micro-batch at step 4,200 to rule out NaN inputs or division by zero in custom losses.',
          realWorldContext:
            'Large-scale pretraining runs (PaLM, OPT, Llama 3) routinely automate spike detection: rolling back to the last checkpoint, skipping the poisoned micro-batch, and lowering LR if spikes recur.',
          followUps: [
            'Why does BF16 eliminate most overflow NaNs compared to FP16?',
            'What is QK-Norm and why do modern Vision-Language and Frontier models use it?',
          ],
          commonMistakes: [
            'Only reducing the learning rate blindly without checking whether FP16 overflow or an unclipped gradient spike caused the NaN.',
          ],
        },
      ],
      quiz: [
        {
          id: 'q-06-01-1',
          question:
            'Why is He (Kaiming) initialization preferred over Xavier (Glorot) initialization for deep ReLU networks?',
          options: [
            'He initialization sets all weights to 1.0',
            'He initialization doubles the variance (2 / n_in) to compensate for ReLU zeroing out half of the activations',
            'Xavier initialization only works on 1D vectors',
            'He initialization eliminates the need for backpropagation',
          ],
          correctIndex: 1,
          explanation:
            'Because ReLU sets negative inputs to zero, it roughly halves activation variance at each layer; He initialization multiplies variance by 2 (2/n_in) to keep forward/backward signal variance constant.',
        },
        {
          id: 'q-06-01-2',
          question:
            'What is the exact gradient of Cross-Entropy Loss with respect to pre-softmax logits z for a single sample with one-hot label y and softmax probabilities p?',
          options: ['p * y', 'p - y', 'log(p) - y', 'y / p'],
          correctIndex: 1,
          explanation:
            'The derivative of Cross-Entropy composed with Softmax simplifies cleanly to (p - y).',
        },
        {
          id: 'q-06-01-3',
          question:
            'Why do residual connections (y = x + F(x)) dramatically mitigate vanishing gradients?',
          options: [
            'They remove all activation functions from the network',
            'They add an identity term (I) to the Jacobian, allowing gradients to flow directly to early layers without shrinking exponentially',
            'They force all weights to remain positive',
            'They double the batch size automatically',
          ],
          correctIndex: 1,
          explanation:
            'dy/dx = I + dF/dx ensures gradients have an unimpeded additive path back through the entire network.',
        },
      ],
      flashcards: [
        {
          id: 'fc-06-01-1',
          front: 'What is the "Dying ReLU" problem?',
          back: 'If a ReLU neuron\'s weights shift such that its pre-activation is always <= 0, its gradient is permanently 0 and it stops updating forever.',
          tag: 'Activations',
        },
        {
          id: 'fc-06-01-2',
          front: 'What is the time complexity of reverse-mode autodiff (backprop) relative to the forward pass?',
          back: 'Roughly 2x the forward pass compute, independent of the number of parameters, making it ideal for scalar losses with millions/billions of weights.',
          tag: 'Backpropagation',
        },
        {
          id: 'fc-06-01-3',
          front: 'Why does SwiGLU scale its FFN hidden dimension to ~(8/3)*d_model instead of 4*d_model?',
          back: 'SwiGLU uses 3 linear projections (gate, up, down) instead of 2; scaling hidden size by 2/3 keeps total parameter count and FLOPs matched to a standard 4d MLP.',
          tag: 'LLM Architecture',
        },
      ],
    },
    {
      id: 'ch-06-02',
      moduleId: 'm06-dl',
      number: '6.2',
      title: 'Deep Learning Architectures: CNN, RNN/LSTM, Autoencoders, GANs, Diffusion & Attention',
      subtitle:
        'Inductive biases across vision, sequences, latent generative models, and how Attention bridged the gap to Transformers.',
      difficulty: 'Intermediate',
      estimatedMinutes: 85,
      prerequisites: ['6.1 Neural Network Foundations'],
      topicsCovered: [
        'Feedforward MLPs vs inductive biases',
        'CNNs: Convolutions, stride, padding, pooling, receptive field & ResNets',
        'RNNs, LSTMs & GRUs: Sequential hidden states, gating & BPTT bottlenecks',
        'Autoencoders & Variational Autoencoders (VAEs, ELBO, reparameterization trick)',
        'GANs: Generator vs Discriminator minimax game & mode collapse',
        'Diffusion Models: Forward noising, reverse denoising & Latent Diffusion',
        'Bahdanau & Scaled Dot-Product Attention: The bridge to Transformers',
      ],
      content: `## 1. Architecture Evolution & Inductive Biases

Every deep learning architecture encodes an **inductive bias**—structural assumptions about the data that reduce sample complexity.

| Architecture | Core Inductive Bias | Primary Domain | Key Limitation Solved by Next Era |
| :--- | :--- | :--- | :--- |
| **MLP (Feedforward)** | None (dense all-to-all) | Tabular, FFN blocks inside Transformers | Parameter explosion on images; no sequence order |
| **CNN (ResNet/ConvNeXt)** | Translation equivariance & spatial locality | Images, video, audio spectrograms | Limited global receptive field without deep stacking |
| **RNN / LSTM / GRU** | Sequential recurrence ($h_t = f(h_{t-1}, x_t)$) | Time series, streaming speech | Sequential bottleneck (no training parallelism); fixed-size context bottleneck |
| **Autoencoder / VAE** | Low-dimensional smooth latent manifold | Compression, anomaly detection, image latents | Blurry image reconstructions under pixel MSE |
| **GAN** | Adversarial realism game | Sharp image synthesis, super-resolution | Unstable minimax training & mode collapse |
| **Diffusion (DDPM / DiT)** | Iterative score/noise-prediction refinement | Photorealistic image & video generation | Multi-step sampling latency (mitigated by flow matching/distillation) |
| **Attention / Transformer** | Dynamic content-based all-to-all routing | Language, multimodal, code, reasoning | $O(T^2)$ attention compute/memory with sequence length |

---

## 2. CNNs & Residual Networks

Convolutional layers slide small shared kernels (e.g., $3 \\times 3$) across an image, drastically reducing parameters via **weight sharing** and exploiting **spatial locality**. Output spatial size for input $W$, kernel $K$, padding $P$, stride $S$ is:

$$W_{\\text{out}} = \\left\\lfloor \\frac{W - K + 2P}{S} \\right\\rfloor + 1$$

**ResNet** introduced skip connections ($y = x + F(x)$), enabling 100+ layer vision backbones without degradation. Modern multimodal LLMs (like LLaVA/Qwen-VL) pair a Vision Transformer (ViT) or ConvNeXt encoder with an LLM.

---

## 3. RNNs, LSTMs & Why Attention Replaced Them

Vanilla RNNs multiply the same hidden matrix $W_{hh}$ at every timestep during Backpropagation Through Time (BPTT), causing gradients to vanish over >20 tokens. **LSTMs** introduced a linear **cell state highway** $c_t$ controlled by Forget, Input, and Output gates—enabling longer memory, while **GRUs** simplified this to 2 gates (Reset & Update).

Yet even LSTMs have two fatal scaling flaws:
1. **No training parallelism across tokens**: Step $t$ must wait for $h_{t-1}$.
2. **Information bottleneck**: Compressing a 500-word document into a single fixed-size vector $h_T$ loses fine details.

---

## 4. Generative Models: VAE, GAN & Diffusion

- **VAE (Variational Autoencoder)**: Encodes input $x$ into a Gaussian distribution $(\\mu, \\sigma)$ and maximizes the **ELBO** (Reconstruction Loss + KL Divergence to $\\mathcal{N}(0, I)$). Uses the **reparameterization trick** ($z = \\mu + \\sigma \\odot \\epsilon, \\epsilon \\sim \\mathcal{N}(0, I)$) so gradients flow through sampling. VAEs serve as the **image tokenizer** in Stable Diffusion and Flux!
- **GAN (Generative Adversarial Network)**: Generator $G$ tries to fool Discriminator $D$ via minimax optimization. Produces sharp images in 1 forward pass, but suffers from training instability and **mode collapse** (generating only a few varieties).
- **Diffusion Models**: Gradually add Gaussian noise over $T$ steps (forward process) and train a U-Net or Diffusion Transformer (**DiT**) to predict the added noise $\\epsilon_\\theta(x_t, t)$ (or velocity in Flow Matching). **Latent Diffusion** runs diffusion inside a compact VAE latent space (e.g., $64 \\times 64 \\times 4$ instead of $512 \\times 512 \\times 3$), cutting compute by >40x.

---

## 5. Attention: The Bridge to Transformers

**Bahdanau Attention (2014)** removed the seq2seq bottleneck by letting the decoder dynamically weight *all* encoder hidden states at every step. **Vaswani et al. (2017)** generalized this into **Scaled Dot-Product Self-Attention**, removing recurrence entirely:

$$\\text{Attention}(Q, K, V) = \\text{softmax}\\left(\\frac{Q K^T}{\\sqrt{d_k}}\\right) V$$

Dividing by $\\sqrt{d_k}$ keeps dot-product variance at $1$ (preventing softmax saturation into tiny gradients).

\`\`\`mermaid
flowchart LR
    X["Token Embeddings X (B, T, d)"] --> Q["Q = X W_Q"]
    X --> K["K = X W_K"]
    X --> V["V = X W_V"]
    Q --> S["Scores = Q K^T / sqrt(d_k)"]
    K --> S
    S --> M["Optional Causal Mask (-inf for future)"]
    M --> SM["Softmax -> Attention Weights (B, T, T)"]
    SM --> O["Context Output = Weights @ V"]
    V --> O
\`\`\`

### Clean PyTorch Scaled Dot-Product Attention (From Scratch)
\`\`\`python
import math
import torch
import torch.nn as nn
import torch.nn.functional as F

class CausalSelfAttention(nn.Module):
    def __init__(self, d_model: int, n_heads: int):
        super().__init__()
        assert d_model % n_heads == 0
        self.n_heads = n_heads
        self.d_head = d_model // n_heads
        self.qkv = nn.Linear(d_model, 3 * d_model, bias=False)
        self.out_proj = nn.Linear(d_model, d_model, bias=False)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        B, T, C = x.shape
        qkv = self.qkv(x).view(B, T, 3, self.n_heads, self.d_head)
        q, k, v = qkv.unbind(dim=2)  # each: (B, T, H, d_head)
        q, k, v = q.transpose(1, 2), k.transpose(1, 2), v.transpose(1, 2)

        scores = (q @ k.transpose(-2, -1)) / math.sqrt(self.d_head)
        causal_mask = torch.triu(torch.ones(T, T, device=x.device, dtype=torch.bool), diagonal=1)
        scores = scores.masked_fill(causal_mask, float("-inf"))

        weights = F.softmax(scores, dim=-1)
        out = (weights @ v).transpose(1, 2).contiguous().view(B, T, C)
        return self.out_proj(out)

x = torch.randn(2, 16, 128)
attn = CausalSelfAttention(d_model=128, n_heads=4)
print("Output shape:", attn(x).shape)  # torch.Size([2, 16, 128])
\`\`\`
`,
      keyConcepts: [
        'CNNs leverage spatial locality and weight sharing; RNNs/LSTMs leverage sequential recurrence',
        'LSTMs mitigate vanishing gradients via an additive cell-state highway, but cannot parallelize across timesteps during training',
        'VAEs use the reparameterization trick to backpropagate through stochastic latent sampling',
        'Diffusion models train stably via noise/velocity prediction and power modern image/video generation (often in VAE latent space)',
        'Scaled Dot-Product Attention enables O(1) path length between any two tokens and full GPU training parallelism',
      ],
      quickRevision: [
        'Scaling QK^T by 1/sqrt(d_k) prevents large dot products from pushing Softmax into flat saturated gradients.',
        'Causal masking sets future attention logits to -inf BEFORE Softmax so future tokens get exact 0 probability.',
        'GANs = 1-step sharp generation but unstable/mode collapse; Diffusion = stable & diverse but iterative sampling.',
        'Latent Diffusion (Stable Diffusion/Flux) uses a VAE to compress images into a compact latent space before diffusing.',
        'In production PyTorch, use F.scaled_dot_product_attention() to invoke FlashAttention automatically.',
      ],
      commonMistakes: [
        'Applying the causal mask AFTER Softmax (breaks probability normalization) or filling with 0 instead of -inf (exp(0) = 1 leaks future tokens!).',
        'Forgetting the 1/sqrt(d_k) scaling factor in attention, causing unstable training at larger head dimensions.',
        'Using an RNN/LSTM for long-document NLP tasks where a pretrained Transformer parallelizes far better and captures long-range dependencies.',
      ],
      realWorldApplications: [
        'Transformers and Multi-Head Self-Attention powering all modern LLMs (GPT, Claude, Gemini, Llama).',
        'Latent Diffusion + DiT + VAE architectures generating images and video (Flux, Sora, Veo).',
        'CNNs and ViTs running real-time OCR, medical imaging, and visual document parsing for multimodal RAG.',
      ],
      interviewQuestions: [
        {
          id: 'iq-06-02-1',
          level: 'Beginner',
          question:
            'Why do CNNs work dramatically better than dense MLPs on images?',
          directAnswer:
            'CNNs exploit two image inductive biases: spatial locality (nearby pixels form edges/textures) and translation equivariance via shared convolution kernels—requiring orders of magnitude fewer parameters than connecting every pixel to every hidden neuron.',
          explanation:
            'A 224x224x3 image has 150,528 input features. A single MLP hidden layer with 1,000 units requires 150 million weights and would have to re-learn what a cat ear looks like at every pixel coordinate separately. A 3x3 convolution kernel has only 27 weights per channel, slides across the whole image, and builds hierarchical features (edges -> textures -> parts -> objects).',
          realWorldContext:
            'Lightweight CNNs (MobileNet, ConvNeXt) remain the go-to choice for edge vision and low-latency OCR preprocessing.',
          followUps: [
            'What is the difference between translation equivariance and translation invariance?',
            'How do Vision Transformers (ViTs) process images without convolutions?',
          ],
          commonMistakes: [
            'Saying CNNs are strictly translation invariant—convolutions are translation equivariant; pooling/global average pooling introduces approximate invariance.',
          ],
        },
        {
          id: 'iq-06-02-2',
          level: 'Intermediate',
          question:
            'Why did Transformers replace LSTMs for large-scale language modeling?',
          directAnswer:
            'Two primary reasons: (1) Transformers process all sequence tokens in parallel during training (maximizing GPU utilization), whereas LSTMs are inherently sequential across time; (2) Self-Attention gives an O(1) direct path between any two tokens, avoiding the fixed-size hidden-state bottleneck of LSTMs.',
          explanation:
            'Because LSTM step $t$ depends on $h_{t-1}$, training on 4,096-token sequences cannot parallelize across the sequence dimension. Transformers compute $QK^T$ as a single massive batched matrix multiplication on GPU Tensor Cores, enabling trillion-token pretraining. The tradeoff is $O(T^2)$ attention cost at long contexts (though FlashAttention and KV-caching make inference fast).',
          realWorldContext:
            'This parallelism advantage is why modern State Space Models (Mamba) and Linear Attention architectures specifically design parallel scan algorithms to compete with Transformers.',
          followUps: [
            'What is the inference-time memory tradeoff of Transformers (KV cache) compared to LSTMs (constant-size hidden state)?',
            'How does FlashAttention reduce attention memory from O(T^2) to O(T)?',
          ],
          commonMistakes: [
            'Claiming Transformers have lower asymptotic complexity than LSTMs—vanilla self-attention is O(T^2 d) vs LSTM\'s O(T d^2), so Transformers are actually more expensive per token at very long T, but vastly more parallelizable.',
          ],
        },
        {
          id: 'iq-06-02-3',
          level: 'Advanced',
          question:
            'Why do we divide by sqrt(d_k) in Scaled Dot-Product Attention, and what happens if we omit it?',
          directAnswer:
            'If query and key elements have zero mean and unit variance, their dot product has variance d_k. Dividing by sqrt(d_k) restores unit variance so logits stay moderate; omitting it pushes Softmax into saturated regions where gradients approach zero.',
          explanation:
            'Let $q_i, k_i \\sim \\mathcal{N}(0, 1)$ independently. Then $\\text{Var}(\\sum_{i=1}^{d_k} q_i k_i) = d_k$, so the standard deviation grows as $\\sqrt{d_k}$. For $d_k = 128$, dot products easily swing to $\\pm 30$, causing Softmax to output near one-hot distributions ($[0.9999, 0.0001, \\dots]$) whose Jacobian is almost zero, stalling learning.',
          realWorldContext:
            'In very wide models or muP (Maximal Update Parametrization), researchers even test $1/d_k$ scaling to keep attention logit distributions stable across model widths.',
          followUps: [
            'Why must the causal mask fill future positions with -inf instead of 0 before Softmax?',
            'What is the benefit of Multi-Head Attention over a single large attention head?',
          ],
          commonMistakes: [
            'Saying sqrt(d_k) is just an arbitrary heuristic rather than a variance-normalization derivation.',
          ],
        },
        {
          id: 'iq-06-02-4',
          level: 'Senior',
          question:
            'Explain the Reparameterization Trick in VAEs and why Diffusion models largely superseded GANs for production image generation.',
          directAnswer:
            'The reparameterization trick writes stochastic sampling $z \\sim \\mathcal{N}(\\mu, \\sigma^2)$ as $z = \\mu + \\sigma \\odot \\epsilon$ ($\\epsilon \\sim \\mathcal{N}(0, I)$), moving randomness to an external input so gradients flow cleanly through $\\mu$ and $\\sigma$. Diffusion models superseded GANs because their denoising MSE objective is non-adversarial, stable to scale, and avoids mode collapse.',
          explanation:
            'Backpropagation cannot differentiate through a random sampling node directly. Reparameterization isolates stochasticity in $\\epsilon$, making $z$ a deterministic, differentiable function of the encoder outputs. Meanwhile, GANs require balancing a fragile two-player minimax game that frequently collapses onto a few modes of the data distribution. Diffusion models optimize a simple, well-behaved supervised denoising loss at every noise level $t$, scaling predictably with data and compute—and modern Latent Diffusion (VAE + DiT + Flow Matching + step distillation) achieves photorealism in 4–20 steps.',
          realWorldContext:
            'Every major modern image/video generator (Stable Diffusion 3, Flux, Midjourney, Veo) builds on Latent Diffusion/Flow Matching paired with a VAE encoder-decoder.',
          followUps: [
            'How does Classifier-Free Guidance (CFG) trade sample diversity for prompt adherence in diffusion models?',
            'Why does Latent Diffusion run inside a VAE latent space instead of raw RGB pixel space?',
          ],
          commonMistakes: [
            'Thinking VAEs are obsolete—they are critical components inside almost every Latent Diffusion pipeline.',
          ],
        },
      ],
      quiz: [
        {
          id: 'q-06-02-1',
          question:
            'In causal self-attention, what value should replace future (upper-triangular) attention scores BEFORE applying Softmax?',
          options: ['0.0', '1.0', '-inf (negative infinity)', '-1.0'],
          correctIndex: 2,
          explanation:
            'exp(-inf) = 0, guaranteeing zero attention weight on future tokens. Filling with 0 would give exp(0) = 1 and leak future information.',
        },
        {
          id: 'q-06-02-2',
          question:
            'Why does a Variational Autoencoder (VAE) need the reparameterization trick?',
          options: [
            'To make the encoder deeper without vanishing gradients',
            'To allow backpropagation through the stochastic latent sampling step by expressing z = mu + sigma * eps',
            'To eliminate the KL divergence loss term',
            'To convert images into discrete tokens',
          ],
          correctIndex: 1,
          explanation:
            'Moving randomness into an external standard normal variable eps makes z differentiable with respect to mu and sigma.',
        },
        {
          id: 'q-06-02-3',
          question:
            'What is the primary role of the VAE inside a Latent Diffusion model (like Stable Diffusion)?',
          options: [
            'To classify whether generated images are real or fake',
            'To compress high-resolution pixel images into a compact latent space where diffusion is 40x+ cheaper, then decode latents back to pixels',
            'To tokenize the text prompt',
            'To replace the attention layers',
          ],
          correctIndex: 1,
          explanation:
            'Running iterative denoising in a compressed VAE latent space dramatically reduces memory and compute while preserving perceptual quality.',
        },
      ],
      flashcards: [
        {
          id: 'fc-06-02-1',
          front: 'Why does Scaled Dot-Product Attention divide QK^T by sqrt(d_k)?',
          back: 'To normalize dot-product variance back to 1 so Softmax does not saturate into near-zero gradients as head dimension d_k grows.',
          tag: 'Attention',
        },
        {
          id: 'fc-06-02-2',
          front: 'What is Mode Collapse in GANs?',
          back: 'A failure mode where the Generator learns to produce only a narrow subset of realistic outputs that fool the Discriminator, ignoring the full diversity of the data distribution.',
          tag: 'Generative Models',
        },
        {
          id: 'fc-06-02-3',
          front: 'How does an LSTM cell state prevent vanishing gradients better than a vanilla RNN?',
          back: 'The cell state updates via an additive gated highway (c_t = f_t * c_{t-1} + i_t * g_t), allowing gradients to flow across many timesteps without repeated matrix multiplications.',
          tag: 'Sequence Models',
        },
      ],
    },
    {
      id: 'ch-06-03',
      moduleId: 'm06-dl',
      number: '6.3',
      title: 'Optimization, Regularization & Practical PyTorch',
      subtitle:
        'SGD vs AdamW, BatchNorm vs LayerNorm vs RMSNorm, LR schedules, PyTorch internals, DataLoaders, checkpointing, and AMP mixed precision.',
      difficulty: 'Advanced',
      estimatedMinutes: 85,
      prerequisites: ['6.1 Neural Network Foundations', '6.2 Deep Learning Architectures'],
      topicsCovered: [
        'Optimizers: SGD + Momentum, RMSProp, Adam vs AdamW (decoupled weight decay)',
        'Normalization: BatchNorm vs LayerNorm vs RMSNorm',
        'Regularization: Dropout, Weight Decay, Early Stopping & Label Smoothing',
        'Learning Rate Schedules: Linear Warmup + Cosine Annealing',
        'PyTorch vs TensorFlow/Keras ecosystem & CUDA memory mechanics',
        'Production PyTorch training loop: DataLoader, gradient clipping, checkpointing & torch.amp mixed precision',
      ],
      content: `## 1. Optimizers: SGD, Adam & AdamW

- **SGD + Momentum**: Smooths noisy mini-batch gradients via an exponential moving average of velocity ($v_t = \\beta v_{t-1} + g_t$). Great generalization on CNNs, but requires careful LR tuning on Transformers.
- **Adam**: Maintains per-parameter 1st moment (mean $m_t$) and 2nd moment (uncentered variance $v_t$) with bias correction, adapting step sizes automatically per weight.
- **AdamW (The Modern Standard)**: In vanilla Adam, L2 regularization is added to the gradient and gets scaled by $1/\\sqrt{v_t}$, weakening weight decay on large-gradient weights. **AdamW decouples weight decay** directly into the weight update: $\\theta_{t+1} = (1 - \\eta \\lambda)\\theta_t - \\eta \\frac{\\hat{m}_t}{\\sqrt{\\hat{v}_t} + \\epsilon}$.

> **Memory Note**: AdamW stores 2 extra fp32 states ($m_t, v_t$) per parameter—that is **8 extra bytes per parameter** (32 GB of optimizer state alone for a 4B parameter model!).

---

## 2. Normalization: BatchNorm vs LayerNorm vs RMSNorm

| Norm Type | Normalizes Across | Depends on Batch Size? | Train vs Eval Behavior | Dominant Use Case |
| :--- | :--- | :--- | :--- | :--- |
| **BatchNorm** | Batch + Spatial $(N, H, W)$ per channel | **Yes** (breaks at tiny batch size) | Uses running stats at eval | Vision CNNs (ResNet) |
| **LayerNorm** | Feature dimension $(D)$ per token | **No** | Identical train & eval | GPT-2/3, BERT, ViT |
| **RMSNorm** | Feature dim $(D)$ using root-mean-square only (no mean subtraction) | **No** | Identical train & eval | **Llama, Mistral, Qwen, Gemma** (~10–15% faster than LayerNorm) |

$$\\text{RMSNorm}(x) = \\frac{x}{\\sqrt{\\frac{1}{d}\\sum_{i=1}^d x_i^2 + \\epsilon}} \\odot \\gamma$$

---

## 3. Regularization & Learning Rate Schedules

- **Dropout**: Randomly zeroes activations with probability $p$ during training (inverted dropout scales remaining units by $\\frac{1}{1-p}$ so inference needs no rescaling). Always call \`model.eval()\` during validation/inference to disable Dropout and freeze BatchNorm!
- **Weight Decay**: Shrinks weights on every step (avoid applying weight decay to biases and LayerNorm/RMSNorm gain parameters).
- **Linear Warmup + Cosine Decay**: Warm up LR linearly from $0 \\to \\text{LR}_{\\max}$ over the first 2–5% of steps so early noisy Adam variance estimates do not destabilize weights, then decay smoothly along a cosine curve to $0.1 \\times \\text{LR}_{\\max}$.
- **Early Stopping**: Track validation loss/metric and restore the best checkpoint once validation stalls for $P$ epochs.

---

## 4. PyTorch vs TensorFlow/Keras & CUDA Essentials

**PyTorch** dominates AI research and GenAI production (Hugging Face, vLLM, DeepSpeed, FSDP, \`torch.compile\`) thanks to eager define-by-run execution, clean Python debugging, and direct GPU kernel tooling (Triton). TensorFlow/Keras remains strong in legacy enterprise pipelines and TFLite mobile deployments.

### GPU Mixed Precision (\`torch.amp\`)
- **BF16 (Brain Float 16)** on Ampere+ GPUs (A100, H100, RTX 30xx/40xx): Same 8-bit exponent range as FP32—**no GradScaler needed**, 2x faster Tensor Core matmuls, ~50% activation memory reduction.
- **FP16 (Float 16)** on older GPUs (T4, V100): Narrow exponent range—requires \`torch.amp.GradScaler\` to scale loss up before backward and unscale before clipping/stepping so tiny gradients do not underflow to zero.

---

## 5. Production-Grade PyTorch Training Loop (AMP + Clipping + Checkpointing)

\`\`\`python
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, TensorDataset

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
use_bf16 = device.type == "cuda" and torch.cuda.is_bf16_supported()
amp_dtype = torch.bfloat16 if use_bf16 else torch.float16
use_scaler = device.type == "cuda" and not use_bf16

# Synthetic dataset + optimized DataLoader
X = torch.randn(4096, 64)
y = torch.randint(0, 5, (4096,))
train_loader = DataLoader(
    TensorDataset(X, y),
    batch_size=128,
    shuffle=True,
    num_workers=2,
    pin_memory=(device.type == "cuda"),
)

model = nn.Sequential(
    nn.Linear(64, 256),
    nn.RMSNorm(256),
    nn.SiLU(),
    nn.Dropout(0.1),
    nn.Linear(256, 5),
).to(device)

# Decoupled weight decay: skip decay on 1D norm/bias params
decay_params = [p for p in model.parameters() if p.ndim >= 2]
no_decay_params = [p for p in model.parameters() if p.ndim < 2]
optimizer = torch.optim.AdamW(
    [
        {"params": decay_params, "weight_decay": 0.01},
        {"params": no_decay_params, "weight_decay": 0.0},
    ],
    lr=3e-4,
)

epochs = 10
scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(
    optimizer, T_max=epochs * len(train_loader)
)
criterion = nn.CrossEntropyLoss(label_smoothing=0.05)
scaler = torch.amp.GradScaler("cuda", enabled=use_scaler)

best_loss = float("inf")
for epoch in range(epochs):
    model.train()
    running_loss = 0.0

    for xb, yb in train_loader:
        xb = xb.to(device, non_blocking=True)
        yb = yb.to(device, non_blocking=True)

        optimizer.zero_grad(set_to_none=True)  # faster than zeroing memory
        with torch.amp.autocast(device_type=device.type, dtype=amp_dtype, enabled=(device.type == "cuda")):
            logits = model(xb)
            loss = criterion(logits, yb)

        scaler.scale(loss).backward()
        scaler.unscale_(optimizer)  # unscale BEFORE gradient clipping
        torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=1.0)
        scaler.step(optimizer)
        scaler.update()
        scheduler.step()

        running_loss += loss.item() * xb.size(0)

    epoch_loss = running_loss / len(train_loader.dataset)
    if epoch_loss < best_loss:
        best_loss = epoch_loss
        torch.save(
            {
                "epoch": epoch,
                "model_state_dict": model.state_dict(),
                "optimizer_state_dict": optimizer.state_dict(),
                "scheduler_state_dict": scheduler.state_dict(),
                "best_loss": best_loss,
            },
            "best_checkpoint.pt",
        )

# Evaluation mode: disables Dropout and autograd graph tracking
model.eval()
with torch.inference_mode():
    sample_logits = model(X[:8].to(device))
    preds = sample_logits.argmax(dim=-1)
\`\`\`
`,
      keyConcepts: [
        'AdamW decouples weight decay from adaptive gradient scaling, outperforming vanilla Adam with L2 regularization',
        'LayerNorm and RMSNorm normalize across features per token—independent of batch size—making them ideal for Transformers',
        'Linear LR warmup + cosine decay stabilizes early adaptive optimizer steps and converges smoothly',
        'Always call model.eval() and torch.inference_mode() at inference time to disable Dropout and save GPU memory',
        'AMP mixed precision (BF16 on Ampere+, FP16 + GradScaler on older GPUs) accelerates training ~2x and cuts activation VRAM',
      ],
      quickRevision: [
        'Use optimizer.zero_grad(set_to_none=True) to clear gradients faster with less memory traffic.',
        'When using GradScaler with FP16, always call scaler.unscale_(optimizer) BEFORE clip_grad_norm_().',
        'Do not apply weight decay to biases or LayerNorm/RMSNorm parameters.',
        'Save full training checkpoints (model + optimizer + scheduler + epoch), not just model.state_dict(), so interrupted runs resume cleanly.',
        'Use pin_memory=True and non_blocking=True in DataLoader to overlap CPU-to-GPU transfers with compute.',
      ],
      commonMistakes: [
        'Forgetting optimizer.zero_grad(), causing gradients to accumulate silently across every batch.',
        'Forgetting model.eval() and torch.inference_mode() during evaluation, causing noisy Dropout outputs and CUDA OOM from saved activation graphs.',
        'Calling clip_grad_norm_() on FP16 scaled gradients without calling scaler.unscale_(optimizer) first.',
        'Accumulating loss += loss (a tensor with autograd history) instead of loss.item(), leaking GPU memory every step until OOM.',
      ],
      realWorldApplications: [
        'Fine-tuning LLMs and embedding models with AdamW, cosine LR warmup, BF16 autocast, and gradient checkpointing.',
        'Resuming multi-day GPU training jobs seamlessly from full optimizer/scheduler checkpoints after spot-instance preemption.',
        'Optimizing PyTorch inference throughput with torch.inference_mode() and torch.compile().',
      ],
      interviewQuestions: [
        {
          id: 'iq-06-03-1',
          level: 'Beginner',
          question:
            'What happens in PyTorch if you forget to call optimizer.zero_grad(), or if you forget model.eval() + torch.inference_mode() during validation?',
          directAnswer:
            'Forgetting zero_grad() causes PyTorch to sum gradients across consecutive batches indefinitely, corrupting updates. Forgetting model.eval() keeps Dropout active and updates BatchNorm running stats during validation; forgetting inference_mode() retains the entire autograd graph, wasting huge amounts of VRAM.',
          explanation:
            'PyTorch accumulates gradients into param.grad by design so you can easily implement gradient accumulation across micro-batches when simulating larger batch sizes. However, in a standard loop you must clear gradients each step (preferably with set_to_none=True). At eval time, model.eval() switches Dropout/BatchNorm behavior, while torch.inference_mode() disables autograd tracking (even faster than torch.no_grad()).',
          realWorldContext:
            'A classic production bug is deploying a PyTorch API without torch.inference_mode()—VRAM climbs steadily or latency doubles under concurrent requests.',
          followUps: [
            'How do you intentionally use gradient accumulation to simulate a batch size of 256 on a GPU that only fits batch size 32?',
            'What is the difference between torch.no_grad() and torch.inference_mode()?',
          ],
          commonMistakes: [
            'Thinking model.eval() disables gradient computation—it only changes layer behavior (Dropout/BatchNorm); you still need torch.inference_mode().',
          ],
        },
        {
          id: 'iq-06-03-2',
          level: 'Intermediate',
          question:
            'Why do Transformers and LLMs use LayerNorm or RMSNorm instead of BatchNorm?',
          directAnswer:
            'BatchNorm normalizes across the batch dimension, which breaks with variable-length sequences, small micro-batches (common in LLM training), and autoregressive single-token generation. LayerNorm and RMSNorm normalize independently per token across its feature dimension, behaving identically at any batch size.',
          explanation:
            'In NLP, sequence lengths vary and batch statistics across different token positions are noisy and non-stationary. Furthermore, distributed LLM training often uses micro-batch size 1 or 2 per GPU, where BatchNorm variance estimates collapse. LayerNorm normalizes each token vector independently; RMSNorm drops mean-centering (re-scaling only by root-mean-square), giving identical LLM quality with ~10–15% less normalization overhead.',
          realWorldContext:
            'Llama, Mistral, Qwen, and Gemma all use Pre-RMSNorm (normalizing inputs *before* each Attention and SwiGLU block) for maximum training stability.',
          followUps: [
            'Why did LLMs switch from Post-Norm (original 2017 Transformer) to Pre-Norm?',
            'Why should you exclude LayerNorm/RMSNorm weights from AdamW weight decay?',
          ],
          commonMistakes: [
            'Assuming BatchNorm and LayerNorm compute the same statistics—BatchNorm normalizes per feature across the batch, whereas LayerNorm normalizes per sample/token across features.',
          ],
        },
        {
          id: 'iq-06-03-3',
          level: 'Advanced',
          question:
            'Explain the exact difference between Adam with L2 regularization and AdamW, and why BF16 does not need GradScaler while FP16 does.',
          directAnswer:
            'In Adam + L2, the weight decay term is added to the gradient and divided by sqrt(v_t), shrinking decay unevenly across parameters; AdamW applies weight decay directly to the weights independent of adaptive gradient scaling. BF16 has an 8-bit exponent (same dynamic range as FP32, up to ~3e38) so gradients do not underflow, whereas FP16 has a 5-bit exponent (min ~6e-5) requiring GradScaler to keep small gradients representable.',
          explanation:
            'With FP16, small gradients (< 6e-5) round to exact zero (underflow), halting training. GradScaler multiplies the loss by a large dynamic factor (e.g., 65,536) before backward() so gradients sit comfortably inside FP16 range, then unscales them before gradient clipping and optimizer.step() (skipping the step and halving the scale if any Inf/NaN is detected). BF16 trades mantissa precision (7 bits vs 10 bits) for FP32\'s 8-bit exponent, eliminating underflow/overflow without GradScaler overhead.',
          realWorldContext:
            'On H100/A100 GPUs, BF16 + AdamW is the universal default for LLM pretraining and fine-tuning.',
          followUps: [
            'Why do mixed-precision optimizers still keep master weights and AdamW moments (m, v) in FP32?',
            'How does 8-bit AdamW (bitsandbytes) cut optimizer memory by 75%?',
          ],
          commonMistakes: [
            'Using FP16 without GradScaler and wondering why the loss freezes or turns to NaN after a few steps.',
          ],
        },
        {
          id: 'iq-06-03-4',
          level: 'Senior',
          question:
            'Your PyTorch training script runs on an A100 GPU, yet nvidia-smi shows GPU utilization fluctuating between 15% and 40% while VRAM is only 30% full. How do you profile and fix this bottleneck?',
          directAnswer:
            'Low GPU utilization with spare VRAM almost always indicates a CPU data-loading/preprocessing bottleneck, frequent CPU-GPU synchronization stalls, or tiny batch sizes. Profile with torch.profiler, increase batch size, set DataLoader num_workers + pin_memory=True + persistent_workers=True, remove per-step .item()/.cpu() syncs, and apply torch.compile().',
          explanation:
            'Calling loss.item(), print(tensor), or .cpu() inside the inner step forces the CPU to stall until the entire asynchronous CUDA stream finishes. Similarly, decoding images or tokenizing text on a single CPU thread (num_workers=0) starves the A100. Fix systematically: (1) Run torch.profiler to inspect CPU vs CUDA kernel timeline gaps. (2) Move tokenization/preprocessing offline (WebDataset/Parquet/memmap) and enable num_workers=4..8, pin_memory=True, persistent_workers=True, non_blocking=True. (3) Increase batch size to saturate Tensor Cores with BF16 autocast. (4) Log metrics every N steps rather than calling .item() every step. (5) Wrap the model in torch.compile() to fuse elementwise ops and reduce Python dispatch overhead.',
          realWorldContext:
            'Fixing data-pipeline starvation routinely yields 3–5x training speedups on expensive A100/H100 clusters without changing a single line of model math.',
          followUps: [
            'What is activation checkpointing (gradient checkpointing), and when do you trade compute for VRAM?',
            'How does torch.compile() speed up PyTorch models under the hood (TorchDynamo + Triton)?',
          ],
          commonMistakes: [
            'Buying more GPUs (DDP) when a single GPU is already 70% idle due to CPU DataLoader starvation.',
          ],
        },
      ],
      quiz: [
        {
          id: 'q-06-03-1',
          question:
            'Why does BF16 mixed precision on Ampere/Hopper GPUs not require torch.amp.GradScaler, unlike FP16?',
          options: [
            'BF16 has higher mantissa precision than FP32',
            'BF16 shares the same 8-bit exponent dynamic range as FP32, preventing gradient underflow/overflow',
            'BF16 disables backpropagation',
            'GradScaler only works on CPUs',
          ],
          correctIndex: 1,
          explanation:
            'BF16 preserves FP32\'s 8-bit exponent range (up to ~3.4e38), avoiding the narrow 5-bit exponent underflow/overflow issues of FP16.',
        },
        {
          id: 'q-06-03-2',
          question:
            'In a PyTorch training loop, what bug is introduced by writing running_loss += loss instead of running_loss += loss.item()?',
          options: [
            'Syntax error',
            'The entire computation graph of every batch stays attached in GPU memory, causing a VRAM memory leak / OOM',
            'The optimizer stops updating weights',
            'The loss becomes negative',
          ],
          correctIndex: 1,
          explanation:
            'Adding the autograd tensor loss directly retains references to every batch\'s computation graph across the epoch until GPU memory exhausts.',
        },
        {
          id: 'q-06-03-3',
          question:
            'How does AdamW improve upon vanilla Adam with L2 regularization?',
          options: [
            'It removes momentum completely',
            'It decouples weight decay from the adaptive gradient variance scaling, applying decay directly to parameters',
            'It requires zero extra GPU memory for optimizer states',
            'It eliminates the need for a learning rate',
          ],
          correctIndex: 1,
          explanation:
            'Decoupled weight decay ensures consistent regularization regardless of per-parameter adaptive gradient magnitudes.',
        },
      ],
      flashcards: [
        {
          id: 'fc-06-03-1',
          front: 'How much extra GPU memory do AdamW optimizer states (fp32 m and v) consume per parameter?',
          back: '8 bytes per parameter (4 bytes for first moment m + 4 bytes for second moment v), before even counting weights, gradients, and activations.',
          tag: 'Optimization',
        },
        {
          id: 'fc-06-03-2',
          front: 'What is the difference between LayerNorm and RMSNorm?',
          back: 'LayerNorm subtracts the mean and divides by standard deviation across features; RMSNorm skips mean-centering and only divides by the root-mean-square, running ~10-15% faster with equivalent LLM quality.',
          tag: 'Normalization',
        },
        {
          id: 'fc-06-03-3',
          front: 'What two things must you always enable during PyTorch validation/inference?',
          back: 'model.eval() (disables Dropout & freezes BatchNorm stats) AND with torch.inference_mode(): (disables autograd graph construction for lower memory and faster execution).',
          tag: 'PyTorch',
        },
      ],
    },
  ],
};
