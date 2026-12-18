import type { Module } from '../../types/curriculum';

export const module05Ml: Module = {
  id: 'm05-ml',
  number: 5,
  slug: 'machine-learning',
  title: 'Classical Machine Learning & Production Pipelines',
  shortTitle: 'Machine Learning',
  description:
    'Build rock-solid ML intuition covering generalization, bias-variance tradeoffs, supervised and unsupervised algorithms, evaluation metrics, and leak-free Scikit-Learn pipelines.',
  phase: 'ML & Deep Learning',
  difficulty: 'Intermediate',
  estimatedHours: 14,
  prerequisites: ['Python Fundamentals', 'Linear Algebra, Probability & Statistics'],
  chapters: [
    {
      id: 'ch-05-01',
      moduleId: 'm05-ml',
      number: '5.1',
      title: 'ML Foundations: Generalization, Bias-Variance, Cross-Validation & Data Leakage',
      subtitle:
        'How models actually learn from finite data, why test metrics lie when leakage occurs, and how to design trustworthy validation schemes.',
      difficulty: 'Beginner',
      estimatedMinutes: 65,
      prerequisites: ['Basic probability & statistics', 'NumPy & Pandas basics'],
      topicsCovered: [
        'AI vs Machine Learning vs Deep Learning vs GenAI',
        'Learning paradigms: Supervised, Unsupervised, Semi-Supervised, Self-Supervised & RL',
        'Train / Validation / Test split discipline',
        'Overfitting, underfitting & the Bias-Variance decomposition',
        'K-Fold, Stratified K-Fold, Group K-Fold & Time-Series Cross-Validation',
        'Data leakage taxonomy and strict prevention rules',
      ],
      content: `## 1. AI, Machine Learning, Deep Learning & GenAI

- **Artificial Intelligence (AI)**: Any system exhibiting intelligent decision-making (from rule-based chess engines to LLMs).
- **Machine Learning (ML)**: Algorithms that learn statistical patterns from data rather than hard-coded rules.
- **Deep Learning (DL)**: A subset of ML using multi-layer neural networks that learn hierarchical representations directly from raw inputs (text, pixels, audio).
- **Generative AI (GenAI)**: Deep learning models trained to generate new samples (tokens, images, code) by modeling $P(x)$ or $P(y \\mid x)$.

| Paradigm | Training Signal | Canonical Tasks | GenAI Connection |
| :--- | :--- | :--- | :--- |
| **Supervised** | Input-label pairs $(x_i, y_i)$ | Fraud detection, churn prediction, price regression | Supervised Fine-Tuning (SFT), reward models |
| **Unsupervised** | Unlabeled data $x_i$ | Customer clustering, PCA, anomaly detection | Embedding topic clustering, semantic deduplication |
| **Semi-Supervised** | Few labeled + many unlabeled | Medical imaging, document tagging | Active learning & pseudo-labeling |
| **Self-Supervised** | Labels derived from input itself | Next-token prediction, masked LM | LLM pretraining (GPT, Llama, BERT) |
| **Reinforcement Learning** | Environment rewards $r_t$ | Game playing, robotics, bidding | RLHF, GRPO, DPO alignment of LLMs |

---

## 2. Generalization & the Bias-Variance Tradeoff

The goal of ML is **not** to memorize training data—it is to **generalize** to unseen data drawn from the same distribution. For squared error loss, expected prediction error on an unseen point $x$ decomposes into:

$$\\mathbb{E}\\left[(y - \\hat{f}(x))^2\\right] = \\underbrace{\\text{Bias}[\\hat{f}(x)]^2}_{\\text{Underfitting}} + \\underbrace{\\text{Var}[\\hat{f}(x)]}_{\\text{Overfitting}} + \\underbrace{\\sigma^2}_{\\text{Irreducible Noise}}$$

- **High Bias (Underfitting)**: Model is too simple to capture the true signal (e.g., fitting a straight line to quadratic data). Both training error and validation error are high. *Fix*: increase model capacity, add richer features, reduce regularization.
- **High Variance (Overfitting)**: Model memorizes training noise. Training error is near zero, but validation error is high. *Fix*: gather more data, apply regularization (L1/L2, pruning, dropout), simplify features, or use ensembling (bagging).

\`\`\`mermaid
flowchart LR
    A["Raw Dataset"] --> B["Split FIRST (Before ANY Preprocessing)"]
    B --> C["Train + Validation Pool (80%)"]
    B --> D["Held-Out Test Set (20%, Locked Away)"]
    C --> E["K-Fold CV Inside Pipeline (Fit Scaler/Imputer per Fold)"]
    E --> F["Select Best Model & Hyperparameters"]
    F --> G["Refit on Full Train+Val Pool"]
    G --> H["Single Final Evaluation on Test Set"]
    D --> H
\`\`\`

---

## 3. Cross-Validation Strategies

A single 80/20 split is noisy on small or imbalanced datasets. **Cross-Validation (CV)** gives a lower-variance estimate of generalization performance:

| CV Strategy | When to Use | Why It Matters |
| :--- | :--- | :--- |
| **K-Fold CV** ($k=5$ or $10$) | Balanced regression / IID tabular data | Every sample is used for both training and validation |
| **Stratified K-Fold** | Imbalanced classification (e.g., 1% fraud) | Preserves exact class ratio in every fold |
| **Group K-Fold** | Multiple rows per user, patient, or document | Prevents the same user/document from appearing in both train and val |
| **TimeSeriesSplit** | Stock prices, demand forecasting, click logs | Always trains on the past and validates on the future—never peeks ahead |

---

## 4. Data Leakage: The #1 Silent Killer of ML Projects

**Data leakage** occurs when information from outside the training fold (validation/test statistics or future outcomes) sneaks into model training, producing unrealistically high offline metrics that collapse in production.

### Common Leakage Traps
1. **Preprocessing leakage**: Calling \`StandardScaler().fit_transform(X)\` or \`SimpleImputer\` on the entire dataset *before* \`train_test_split\`.
2. **Target leakage**: Including a feature that is only known *after* the target event (e.g., \`cancellation_email_sent\` when predicting customer churn).
3. **Group/Duplicate leakage**: Splitting chunked documents or augmented images randomly instead of by \`doc_id\`.
4. **Temporal leakage**: Random K-Fold on time-series data lets the model use Tuesday's market state to predict Monday.

\`\`\`python
import numpy as np
from sklearn.datasets import make_classification
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression

X, y = make_classification(
    n_samples=2000, n_features=20, weights=[0.92, 0.08], random_state=42
)

# 1. Lock away the test set FIRST
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, stratify=y, random_state=42
)

# 2. Wrap preprocessing inside Pipeline so scaling is fit ONLY on each training fold
pipe = Pipeline([
    ("scaler", StandardScaler()),
    ("clf", LogisticRegression(class_weight="balanced", max_iter=1000)),
])

cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
auc_scores = cross_val_score(pipe, X_train, y_train, cv=cv, scoring="roc_auc")
print(f"Leak-free 5-fold ROC-AUC: {auc_scores.mean():.4f} +/- {auc_scores.std():.4f}")

# 3. Final fit on full training pool and evaluate ONCE on test set
pipe.fit(X_train, y_train)
print(f"Final Test Accuracy: {pipe.score(X_test, y_test):.4f}")
\`\`\`
`,
      keyConcepts: [
        'Generalization to unseen data—not training accuracy—is the sole objective of ML',
        'Expected MSE decomposes into Bias^2 (underfitting) + Variance (overfitting) + Irreducible Noise',
        'Match the CV splitter to the data structure: Stratified for imbalanced classes, Group for entity clusters, TimeSeriesSplit for temporal data',
        'Always split data BEFORE any scaling, imputation, feature selection, or resampling (SMOTE)',
        'The held-out test set must remain untouched until final model selection is complete',
      ],
      quickRevision: [
        'High train error + high val error = High Bias (underfitting). Low train error + high val error = High Variance (overfitting).',
        'Never call fit_transform() on validation or test data—always fit() on train and transform() on val/test.',
        'Use GroupKFold whenever multiple rows share a user_id, patient_id, or document_id.',
        'Use TimeSeriesSplit for forecasting so future observations never leak into training folds.',
        'Encapsulate all preprocessing inside a Scikit-Learn Pipeline to guarantee zero preprocessing leakage during CV.',
      ],
      commonMistakes: [
        'Applying SMOTE or scaling to the full dataset before splitting into train and validation folds.',
        'Tuning hyperparameters repeatedly on the test set, which turns the test set into a leaked validation set.',
        'Using standard K-Fold on time-series data or multi-chunk RAG datasets without grouping by document.',
        'Confusing high training accuracy with a good model on imbalanced datasets (e.g., 99% accuracy by always predicting negative).',
      ],
      realWorldApplications: [
        'Building leak-free evaluation harnesses for RAG rerankers and hallucination classifiers using GroupKFold by document_id.',
        'Diagnosing whether a fine-tuned classifier needs more labeled data (high variance) or a stronger base model (high bias).',
        'Temporal backtesting for demand forecasting and fraud detection models.',
      ],
      interviewQuestions: [
        {
          id: 'iq-05-01-1',
          level: 'Beginner',
          question:
            'How do you tell whether a model is suffering from high bias (underfitting) or high variance (overfitting), and what are your first remedies for each?',
          directAnswer:
            'Compare training error against validation error: if both are high, the model has high bias (underfitting); if training error is low while validation error is much higher, the model has high variance (overfitting).',
          explanation:
            'High bias means the model lacks capacity or informative features to represent the underlying relationship—fix it by adding expressive features, using a more flexible model family (e.g., GBDT instead of linear), or reducing regularization strength. High variance means the model is fitting training noise—fix it by collecting more training examples, strengthening regularization (L2/L1, max_depth, dropout), removing noisy features, or ensembling via bagging.',
          realWorldContext:
            'Plotting learning curves (train vs validation error as sample size grows) saves weeks of wasted effort: adding more data helps high variance, whereas it barely moves the needle on high bias.',
          followUps: [
            'What happens to the validation curve when you add more training data to a high-bias model?',
            'Can a deep neural network simultaneously have zero training error and low test error (double descent)?',
          ],
          commonMistakes: [
            'Spending weeks collecting more training data when the model is actually underfitting (high bias).',
          ],
        },
        {
          id: 'iq-05-01-2',
          level: 'Intermediate',
          question:
            'Why does applying SMOTE (oversampling) or StandardScaler before train_test_split cause data leakage?',
          directAnswer:
            'Fitting a scaler before splitting leaks test-set mean and variance into training; applying SMOTE before splitting generates synthetic points interpolated between training and test samples, placing near-duplicates across both splits.',
          explanation:
            'SMOTE creates synthetic minority examples along line segments between nearest neighbors. If run before splitting, a test point can be a direct neighbor used to synthesize a training point, letting tree or KNN models memorize the test neighborhood and report inflated F1/AUC scores that vanish in production. Always put scaling and resampling inside a Pipeline (e.g., imblearn.pipeline.Pipeline) so they are fit strictly on each training fold.',
          codeExample: `from imblearn.pipeline import Pipeline as ImbPipeline
from imblearn.over_sampling import SMOTE
from sklearn.preprocessing import StandardScaler
from sklearn.ensemble import RandomForestClassifier

# SMOTE runs ONLY on the training fold during fit(), never on val/test
pipe = ImbPipeline([
    ("scaler", StandardScaler()),
    ("smote", SMOTE(random_state=42)),
    ("clf", RandomForestClassifier(random_state=42)),
])`,
          codeLanguage: 'python',
          realWorldContext:
            'Fraud detection teams frequently see 0.99 offline AUC drop to 0.72 in production purely because SMOTE was applied to the full dataframe before cross-validation.',
          followUps: [
            'Why is class_weight="balanced" or threshold tuning often preferred over SMOTE for calibrated probabilities?',
            'Does StandardScaler leakage matter more on small datasets or large datasets?',
          ],
          commonMistakes: [
            'Using sklearn.pipeline.Pipeline with SMOTE (which does not support resamplers) instead of imblearn.pipeline.Pipeline.',
          ],
        },
        {
          id: 'iq-05-01-3',
          level: 'Advanced',
          question:
            'You are training a classifier on 50,000 text chunks extracted from 1,200 enterprise PDFs. Why will StratifiedKFold overestimate production accuracy, and what should you use instead?',
          directAnswer:
            'StratifiedKFold splits chunks randomly, putting chunks from the same PDF in both train and validation folds. The model memorizes document-specific boilerplate/style rather than generalizing to new PDFs. Use StratifiedGroupKFold grouped by document_id.',
          explanation:
            'Chunks from the same PDF share headers, vocabulary, formatting artifacts, and topic distribution. Random chunk splitting leaks document identity across train and validation. StratifiedGroupKFold guarantees that all chunks from a given document_id reside strictly in either the training fold or the validation fold while still preserving class proportions across folds.',
          codeExample: `from sklearn.model_selection import StratifiedGroupKFold

sgkf = StratifiedGroupKFold(n_splits=5)
for train_idx, val_idx in sgkf.split(X, y, groups=df["document_id"]):
    # Zero document overlap between train_idx and val_idx
    pass`,
          codeLanguage: 'python',
          realWorldContext:
            'This exact pitfall occurs when evaluating RAG retrieval rerankers, medical scan classifiers (multiple slices per patient), and customer churn models (multiple monthly snapshots per user).',
          followUps: [
            'What if one enterprise customer owns 40% of all documents—how do you ensure fair evaluation across small and large customers?',
            'How does nested cross-validation prevent hyperparameter selection bias?',
          ],
          commonMistakes: [
            'Deduplicating exact text matches while forgetting near-duplicate chunks from the same source document.',
          ],
        },
        {
          id: 'iq-05-01-4',
          level: 'Senior',
          question:
            'A churn model achieves 0.96 ROC-AUC in offline validation, yet when deployed in production its live ROC-AUC is 0.61. Walk through a systematic root-cause investigation.',
          directAnswer:
            'Investigate in priority order: (1) target/temporal leakage in features, (2) training-serving skew in feature pipelines, (3) entity/group leakage in the offline split, and (4) covariate or concept drift between historical data and live traffic.',
          explanation:
            'A 0.35 AUC cliff almost always signals leakage or serving skew rather than mild drift. First, inspect top feature importances (SHAP/permutation importance): a single feature with suspiciously high importance (e.g., account_status_updated_at or support_ticket_close_reason) often reveals target leakage—data populated only after churn was triggered. Second, log live feature vectors at inference time and compare distributions against offline training snapshots to catch training-serving skew (null encoding differences, timezone bugs, stale feature store joins). Third, verify offline splits respected time order (TimeSeriesSplit) and customer grouping (GroupKFold).',
          realWorldContext:
            'Point-in-time feature joins (e.g., Feast/Tecton or SQL ASOF joins) exist specifically to eliminate offline-vs-online temporal leakage in production ML.',
          followUps: [
            'How does a Feature Store prevent training-serving skew?',
            'How would you detect silent covariate shift in production before ground-truth labels arrive 30 days later?',
          ],
          commonMistakes: [
            'Immediately trying a more complex model (e.g., switching to deep learning) instead of auditing feature timestamps and SHAP importances.',
          ],
        },
      ],
      quiz: [
        {
          id: 'q-05-01-1',
          question:
            'Which cross-validation strategy is most appropriate for predicting next-week product demand using 3 years of daily sales data?',
          options: [
            'Standard 5-Fold CV with shuffle=True',
            'Stratified 10-Fold CV',
            'TimeSeriesSplit (expanding or rolling window)',
            'Leave-One-Out CV',
          ],
          correctIndex: 2,
          explanation:
            'Shuffling time-series data allows future observations to leak into training folds. TimeSeriesSplit strictly trains on past windows and validates on future windows.',
        },
        {
          id: 'q-05-01-2',
          question:
            'A model gets 68% accuracy on the training set and 67% accuracy on the validation set, while human baseline accuracy is 95%. What is the primary issue?',
          options: [
            'High Variance (Overfitting)',
            'High Bias (Underfitting)',
            'Test set leakage',
            'Irreducible noise alone',
          ],
          correctIndex: 1,
          explanation:
            'Both training and validation errors are high relative to the 95% human baseline, indicating the model is underfitting (high bias).',
        },
        {
          id: 'q-05-01-3',
          question:
            'When should StandardScaler be fit in a cross-validation workflow?',
          options: [
            'Once on the entire dataset before train_test_split',
            'Separately on each training fold inside a Pipeline, then used only to transform the corresponding validation fold',
            'Separately on the validation fold using validation mean and std',
            'Only on the test set',
          ],
          correctIndex: 1,
          explanation:
            'Fitting the scaler exclusively on each training fold prevents validation statistics from leaking into training.',
        },
      ],
      flashcards: [
        {
          id: 'fc-05-01-1',
          front: 'What are the three terms in the Bias-Variance decomposition of MSE?',
          back: 'Expected MSE = Bias^2 (underfitting error) + Variance (sensitivity to training set fluctuations) + Irreducible Noise (sigma^2).',
          tag: 'ML Theory',
        },
        {
          id: 'fc-05-01-2',
          front: 'What is Target Leakage?',
          back: 'Including a training feature that contains information from after the prediction timestamp or directly encodes the outcome, unavailable at real inference time.',
          tag: 'Data Leakage',
        },
        {
          id: 'fc-05-01-3',
          front: 'When must you use GroupKFold instead of KFold?',
          back: 'Whenever multiple rows belong to the same entity (e.g., user_id, patient_id, document_id) so that all rows of an entity stay strictly in either train or validation.',
          tag: 'Validation',
        },
      ],
    },
    {
      id: 'ch-05-02',
      moduleId: 'm05-ml',
      number: '5.2',
      title: 'Supervised Learning Algorithms',
      subtitle:
        'Mathematical intuition, decision boundaries, tradeoffs, and production Scikit-Learn/XGBoost/LightGBM implementations.',
      difficulty: 'Intermediate',
      estimatedMinutes: 85,
      prerequisites: ['5.1 ML Foundations', 'Calculus & Linear Algebra basics'],
      topicsCovered: [
        'Linear, Multiple & Polynomial Regression (OLS, Ridge L2, Lasso L1)',
        'Logistic Regression, sigmoid odds & binary cross-entropy',
        'Decision Trees (Gini impurity, Entropy, Information Gain)',
        'Random Forests (Bagging & feature subsampling)',
        'Support Vector Machines (Max-margin hyperplane & kernel trick)',
        'K-Nearest Neighbors (KNN) & curse of dimensionality',
        'Naive Bayes (Bayes theorem & conditional independence)',
        'Gradient Boosting, XGBoost & LightGBM for tabular dominance',
      ],
      content: `## 1. Linear Models: Regression & Classification

### Linear, Ridge & Lasso Regression
Linear regression models $\\hat{y} = w^T x + b$ by minimizing Mean Squared Error (MSE). Adding polynomial features ($x^2, x_1 x_2$) lets linear models fit curves, but risks overfitting—solved via regularization:
- **Ridge (L2)**: $\\mathcal{L} = \\text{MSE} + \\lambda \\|w\\|_2^2$ shrinks weights smoothly toward zero (handles multicollinearity well).
- **Lasso (L1)**: $\\mathcal{L} = \\text{MSE} + \\lambda \\|w\\|_1$ drives weak feature weights to **exact zero** (built-in feature selection).

### Logistic Regression
Despite its name, Logistic Regression is a **linear classifier** modeling class probability via the sigmoid function $\\sigma(z) = \\frac{1}{1 + e^{-z}}$, trained by minimizing **Binary Cross-Entropy (Log Loss)**:

$$\\mathcal{L} = -\\frac{1}{N} \\sum_{i=1}^N \\left[ y_i \\log(\\hat{p}_i) + (1 - y_i) \\log(1 - \\hat{p}_i) \\right]$$

---

## 2. Trees, Bagging & Boosting

### Decision Trees
Recursively split features to maximize node purity using **Gini Impurity** ($1 - \\sum p_k^2$) or **Entropy** ($-\\sum p_k \\log_2 p_k$). Interpretable and invariant to monotonic feature scaling, but single deep trees have **high variance**.

### Random Forests (Bagging — Reduces Variance)
Trains $B$ deep trees in parallel on **bootstrap samples** of rows and random subsets of features ($\\sqrt{p}$ for classification) at each split, then averages predictions. Decorrelating trees sharply reduces variance.

### Gradient Boosting, XGBoost & LightGBM (Boosting — Reduces Bias)
Trains shallow trees **sequentially**, where each new tree fits the **negative gradient (pseudo-residuals)** of the loss function from the current ensemble:

$$F_m(x) = F_{m-1}(x) + \\eta \\cdot h_m(x)$$

- **XGBoost**: Uses second-order Taylor expansion (gradient + Hessian), L1/L2 leaf regularization, and learned default directions for missing values.
- **LightGBM**: Uses **histogram binning** and **leaf-wise** growth (splitting the leaf with highest loss reduction) instead of level-wise growth—often 5–10x faster on large tabular datasets.

\`\`\`mermaid
flowchart TD
    A["Supervised Tabular Problem"] --> B{"Need Strict Interpretability<br/>or High-Dim Sparse Data?"}
    B -- Yes --> C["Ridge / Lasso / Logistic Regression / Naive Bayes"]
    B -- No --> D{"Dataset Size & Latency"}
    D -- "Small (<10k), Smooth Boundaries" --> E["SVM (RBF) or Random Forest"]
    D -- "Medium to Large Tabular" --> F["LightGBM / XGBoost / CatBoost"]
    F --> G["Tune learning_rate, max_depth, min_child_samples, subsample"]
\`\`\`

---

## 3. SVM, KNN & Naive Bayes

- **Support Vector Machines (SVM)**: Finds the hyperplane maximizing the **margin** between classes. The **kernel trick** (e.g., RBF kernel $K(x, x') = \\exp(-\\gamma \\|x - x'\\|^2)$) projects data into higher dimensions implicitly. Requires feature scaling; training scales poorly ($O(N^2)$ to $O(N^3)$) for large $N$.
- **K-Nearest Neighbors (KNN)**: Non-parametric lazy learner—stores training data and predicts from the $k$ closest points. Requires feature scaling and suffers from the **curse of dimensionality** (distances converge in high dimensions).
- **Naive Bayes**: Applies Bayes' theorem assuming features are conditionally independent given the class: $P(y \\mid x) \\propto P(y) \\prod_j P(x_j \\mid y)$. Blazingly fast baseline for high-dimensional sparse text (TF-IDF spam/intent filtering).

---

## 4. Algorithm Comparison Matrix

| Algorithm | Needs Scaling? | Handles Missing? | Variance / Bias Profile | Best Production Niche |
| :--- | :--- | :--- | :--- | :--- |
| **Linear / Logistic** | Yes (with L1/L2) | No | High bias, low variance | Fast baselines, calibrated probabilities, sparse text |
| **Naive Bayes** | No | No | High bias, very low variance | Ultra-low-latency text routing & spam filtering |
| **KNN** | **Mandatory** | No | Low bias (small $k$), high variance | Small low-dim datasets, recommendation prototypes |
| **SVM (RBF)** | **Mandatory** | No | Balanced (tuned by $C, \\gamma$) | Medium datasets with complex margins |
| **Random Forest** | No | Partial | Low bias, low variance | Robust out-of-the-box tabular baseline |
| **XGBoost / LightGBM** | No | **Yes (native)** | Very low bias (watch overfitting) | State-of-the-art on tabular/structured ML |

---

## 5. Practical Multi-Model Benchmark in Python

\`\`\`python
from sklearn.datasets import make_classification
from sklearn.model_selection import StratifiedKFold, cross_val_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier, HistGradientBoostingClassifier
from sklearn.svm import SVC
from sklearn.neighbors import KNeighborsClassifier

X, y = make_classification(
    n_samples=3000, n_features=20, n_informative=12, random_state=42
)

models = {
    "LogisticRegression": make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000)),
    "SVM_RBF": make_pipeline(StandardScaler(), SVC(kernel="rbf", probability=True)),
    "KNN_15": make_pipeline(StandardScaler(), KNeighborsClassifier(n_neighbors=15)),
    "RandomForest": RandomForestClassifier(n_estimators=200, random_state=42, n_jobs=-1),
    # HistGradientBoostingClassifier is Scikit-Learn's built-in LightGBM-inspired GBDT
    "HistGBDT": HistGradientBoostingClassifier(
        max_iter=200, learning_rate=0.05, max_leaf_nodes=31, random_state=42
    ),
}

cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
for name, model in models.items():
    scores = cross_val_score(model, X, y, cv=cv, scoring="roc_auc")
    print(f"{name:20s} | ROC-AUC: {scores.mean():.4f} +/- {scores.std():.4f}")
\`\`\`
`,
      keyConcepts: [
        'Ridge (L2) shrinks correlated weights smoothly; Lasso (L1) induces sparsity by driving weights to exact zero',
        'Random Forests reduce variance via bagging + feature subsampling; Gradient Boosting reduces bias via sequential residual fitting',
        'Distance- and gradient-based models (Linear, SVM, KNN) require feature scaling; tree-based models are invariant to monotonic scaling',
        'XGBoost and LightGBM dominate tabular data due to second-order optimization, native missing-value handling, and regularized leaf splits',
        'Naive Bayes provides a fast, surprisingly strong baseline for sparse bag-of-words/TF-IDF text classification',
      ],
      quickRevision: [
        'Always scale features before Logistic Regression (regularized), SVM, and KNN; not required for Decision Trees, Random Forests, XGBoost, or LightGBM.',
        'Bagging = parallel deep trees -> reduces variance. Boosting = sequential shallow trees -> reduces bias.',
        'LightGBM grows trees leaf-wise (faster, watch max_leaf_nodes on small data); XGBoost defaults to depth-wise (level-wise).',
        'In SVM, larger C penalizes margin violations more (lower bias, higher variance).',
        'Always benchmark a simple Logistic Regression or LightGBM baseline before jumping to deep neural networks on tabular data.',
      ],
      commonMistakes: [
        'Training KNN or RBF-SVM on unscaled features where one column ranges 0–100,000 and another ranges 0–1.',
        'Using deep learning on small/medium tabular datasets where LightGBM/XGBoost trains 100x faster and achieves higher accuracy.',
        'Setting LightGBM num_leaves too high on small datasets, causing severe overfitting.',
        'Forgetting that Logistic Regression outputs well-calibrated probabilities while SVM margins and boosted trees often need calibration.',
      ],
      realWorldApplications: [
        'Fast LightGBM/XGBoost intent routers deciding whether a user query goes to a cheap small LLM or an expensive frontier model.',
        'Logistic Regression & GBDT rerankers scoring candidate RAG documents using lexical, semantic, and freshness features.',
        'Real-time fraud, credit risk, and churn scoring in fintech and SaaS.',
      ],
      interviewQuestions: [
        {
          id: 'iq-05-02-1',
          level: 'Beginner',
          question:
            'Why do KNN and SVM require feature scaling, whereas Random Forests and XGBoost do not?',
          directAnswer:
            'KNN and SVM compute Euclidean distances or dot products across features, so large-magnitude features dominate the geometry. Tree models split one feature at a time using threshold comparisons (x_j <= t), which are invariant to monotonic transformations like scaling.',
          explanation:
            'If salary is in dollars (50,000–200,000) and age is in years (20–70), Euclidean distance in KNN or the RBF kernel in SVM will be almost 100% determined by salary unless both are standardized. By contrast, a decision tree split like "age <= 35" partitions the exact same rows as "scaled_age <= -0.4", so monotonic scaling does not change tree structure or predictions.',
          realWorldContext:
            'When building a tabular pipeline that compares Logistic Regression and LightGBM side by side, put StandardScaler only on the linear model branch.',
          followUps: [
            'Does feature scaling affect unregularized Ordinary Least Squares (OLS) predictions?',
            'Why does L1/L2 regularized linear regression require feature scaling?',
          ],
          commonMistakes: [
            'Saying Linear Regression never needs scaling—regularized Ridge/Lasso penalizes weight magnitudes, so unscaled features receive uneven penalties.',
          ],
        },
        {
          id: 'iq-05-02-2',
          level: 'Intermediate',
          question:
            'Compare Bagging (Random Forests) vs Boosting (XGBoost/LightGBM) in terms of bias-variance tradeoff, training parallelism, and overfitting risk.',
          directAnswer:
            'Bagging trains independent deep trees in parallel on bootstrap samples to reduce variance and is hard to overfit by adding more trees. Boosting trains shallow trees sequentially on residuals to reduce bias, achieves higher tabular accuracy, but can overfit if learning rate or tree count is untuned.',
          explanation:
            'In Random Forests, averaging $B$ decorrelated low-bias/high-variance trees shrinks variance by roughly $1/B$ while leaving bias unchanged. In Gradient Boosting, each tree corrects errors made by previous trees, steadily reducing bias—making early stopping, small learning_rate (0.01–0.1), subsampling, and L2 leaf regularization essential to prevent overfitting.',
          realWorldContext:
            'Random Forests are ideal when you need a low-maintenance baseline with minimal tuning; LightGBM/XGBoost with early stopping is the production standard when every 0.5% AUC lift translates to revenue.',
          followUps: [
            'How does XGBoost use second-order gradients (Hessians) compared to vanilla Gradient Boosting?',
            'Why is LightGBM typically faster than exact-split XGBoost?',
          ],
          commonMistakes: [
            'Claiming adding more trees to a Random Forest causes overfitting (it converges to a variance floor; boosting is the one that can overfit with too many trees).',
          ],
        },
        {
          id: 'iq-05-02-3',
          level: 'Advanced',
          question:
            'Why does Lasso (L1) regularization produce exact zero weights while Ridge (L2) only shrinks weights toward zero?',
          directAnswer:
            'Geometrically, the L1 constraint region is a diamond with sharp corners on the coordinate axes, where elliptical loss contours are likely to intersect; algebraically, L1\'s subgradient has a constant magnitude lambda all the way to zero, whereas L2\'s gradient 2*lambda*w vanishes as w approaches zero.',
          explanation:
            'In L2 regularization, as a weight $w_j$ gets small (say 0.01), the penalty gradient $2\\lambda w_j$ becomes tiny, so the data loss easily holds $w_j$ slightly away from zero. In L1 regularization, the penalty gradient remains $\\pm \\lambda$ even near zero, pushing weak weights all the way to exact zero whenever the data gradient magnitude is smaller than $\\lambda$. ElasticNet combines both L1 and L2 when correlated features exist.',
          realWorldContext:
            'In high-dimensional bioinformatics or sparse TF-IDF models with 100,000 features, L1/ElasticNet yields compact, fast, interpretable models.',
          followUps: [
            'How does Lasso behave when two features are 99% correlated, and how does ElasticNet fix it?',
            'What Bayesian prior corresponds to L2 (Ridge) vs L1 (Lasso) regularization?',
          ],
          commonMistakes: [
            'Using Lasso alone on heavily collinear features and assuming the dropped feature is unimportant (Lasso arbitrarily picks one of the correlated pair).',
          ],
        },
        {
          id: 'iq-05-02-4',
          level: 'Senior',
          question:
            'You are designing an LLM query router that classifies incoming prompts into "Simple (route to 8B model)" vs "Complex (route to Frontier model)" within a 5ms P99 latency budget. Which model family do you pick and how do you engineer it?',
          directAnswer:
            'Use a calibrated LightGBM or Logistic Regression classifier on fast hybrid features (prompt length, code/JSON indicators, lexical TF-IDF/n-gram features, and optionally a lightweight 384-dim MiniLM embedding if GPU-batched), exported to ONNX Runtime for sub-2ms CPU inference.',
          explanation:
            'A heavy neural router defeats the latency and cost savings of routing. Start by collecting labeled offline routing pairs (where 8B quality >= 95% of Frontier quality as judged by an LLM-as-a-Judge). Engineer cheap deterministic features (token count, regex signals for math/code/multi-step instructions, conversation turn count) plus TF-IDF SVD or fast quantized embeddings. Train a LightGBM model with probability calibration (isotonic/Platt scaling) so you can tune the confidence threshold dynamically based on traffic load and SLA targets. Export via onnxmltools to ONNX Runtime for ~0.5–2ms P99 latency.',
          realWorldContext:
            'Production AI gateways cut LLM inference bills by 40–60% using lightweight supervised routers in front of tiered model pools.',
          followUps: [
            'Why is probability calibration critical for a cost-vs-quality router?',
            'How do you continuously retrain the router without suffering from selection bias (since you only see the chosen model\'s output)?',
          ],
          commonMistakes: [
            'Calling an LLM to route to another LLM, adding 300ms+ latency and extra token cost on every request.',
          ],
        },
      ],
      quiz: [
        {
          id: 'q-05-02-1',
          question:
            'Which regularization penalty drives irrelevant feature coefficients to exact zero, performing embedded feature selection?',
          options: ['Ridge (L2)', 'Lasso (L1)', 'Dropout', 'Batch Normalization'],
          correctIndex: 1,
          explanation:
            'Lasso (L1) regularization has a constant subgradient magnitude near zero and diamond-shaped constraint corners on the axes, producing exact zero weights.',
        },
        {
          id: 'q-05-02-2',
          question:
            'What is the primary mechanism by which LightGBM achieves faster training than traditional depth-wise GBDTs?',
          options: [
            'It uses Euclidean distance instead of splits',
            'It uses histogram-based feature binning and leaf-wise tree growth',
            'It trains all trees completely independently in parallel',
            'It drops 90% of training labels randomly',
          ],
          correctIndex: 1,
          explanation:
            'LightGBM buckets continuous features into discrete histograms (reducing split-finding complexity) and grows trees leaf-wise by splitting the leaf with maximum loss reduction.',
        },
        {
          id: 'q-05-02-3',
          question:
            'Which algorithm is invariant to monotonic feature scaling (e.g., multiplying a column by 1,000)?',
          options: [
            'K-Nearest Neighbors',
            'SVM with RBF kernel',
            'Ridge Regression',
            'XGBoost',
          ],
          correctIndex: 3,
          explanation:
            'Tree-based models like XGBoost split on rank-order thresholds, so monotonic scaling leaves splits unchanged.',
        },
      ],
      flashcards: [
        {
          id: 'fc-05-02-1',
          front: 'What is the key difference between Bagging and Boosting?',
          back: 'Bagging (Random Forest) trains independent deep trees in parallel to reduce variance; Boosting (XGBoost/LightGBM) trains shallow trees sequentially on residuals to reduce bias.',
          tag: 'Ensembles',
        },
        {
          id: 'fc-05-02-2',
          front: 'What does the Kernel Trick do in SVMs?',
          back: 'It computes inner products in a high-dimensional feature space directly using a kernel function K(x, x\') without explicitly transforming the vectors.',
          tag: 'SVM',
        },
        {
          id: 'fc-05-02-3',
          front: 'Why is Naive Bayes called "naive"?',
          back: 'It assumes all input features are conditionally independent given the target class, which simplifies P(x | y) into a product of individual feature likelihoods.',
          tag: 'Probabilistic ML',
        },
      ],
    },
    {
      id: 'ch-05-03',
      moduleId: 'm05-ml',
      number: '5.3',
      title: 'Unsupervised Learning & Model Evaluation Metrics',
      subtitle:
        'Clustering, dimensionality reduction, anomaly detection, and choosing the exact metric that aligns with business cost.',
      difficulty: 'Intermediate',
      estimatedMinutes: 75,
      prerequisites: ['5.1 ML Foundations', '5.2 Supervised Learning'],
      topicsCovered: [
        'K-Means clustering, K-Means++ initialization, Elbow & Silhouette score',
        'Hierarchical clustering & DBSCAN (density-based, arbitrary shapes & noise)',
        'PCA (Principal Component Analysis) & explained variance ratio',
        'Anomaly Detection (Isolation Forest, One-Class SVM)',
        'Classification metrics: Confusion Matrix, Accuracy, Precision, Recall, F1, ROC-AUC vs PR-AUC',
        'Regression metrics: MAE, MSE, RMSE & R-squared',
      ],
      content: `## 1. Unsupervised Learning: Clustering, PCA & Anomaly Detection

When labels are absent, unsupervised methods uncover structure, compress representations, or flag outliers.

| Algorithm | Core Mechanism | Strengths | Limitations |
| :--- | :--- | :--- | :--- |
| **K-Means** | Minimizes within-cluster squared distance to $K$ centroids | Fast $O(N K d)$, scales to millions of embeddings | Must pick $K$; assumes spherical, equal-variance clusters; sensitive to outliers |
| **Hierarchical (Agglomerative)** | Bottom-up merging into a dendrogram | No upfront $K$; reveals multi-scale taxonomy | $O(N^2)$ memory/time—unsuitable for large $N$ |
| **DBSCAN** | Groups dense regions ($\\ge \\text{minPts}$ within radius $\\varepsilon$) | Finds arbitrary shapes; natively labels noise/outliers | Struggles with varying densities and high dimensions |
| **PCA** | Orthogonal linear projection maximizing variance (SVD of centered $X$) | Denoising, compression, visualization; exact explained variance | Linear only; requires feature standardization |
| **Isolation Forest** | Randomly partitions space; anomalies isolate in fewer splits | Fast, handles high-dim tabular data well | Struggles with local density anomalies in multimodal data |

### Choosing $K$ in K-Means
- **Elbow Method**: Plot inertia (within-cluster sum of squares) vs $K$ and look for the bend.
- **Silhouette Score** ($[-1, 1]$): Measures how close a point is to its own cluster compared to the nearest neighboring cluster—higher is better.

---

## 2. Classification Metrics Deep Dive

On a 99% negative / 1% fraud dataset, a dummy classifier predicting "not fraud" achieves **99% accuracy** while catching **0% of fraud**. Always inspect the **Confusion Matrix**:

- **Precision** $= \\frac{TP}{TP + FP}$: *When the model predicts positive, how often is it right?* Optimize when **False Positives** are costly (spam filter blocking real emails, auto-blocking legit users).
- **Recall (Sensitivity)** $= \\frac{TP}{TP + FN}$: *Of all actual positives, how many did we catch?* Optimize when **False Negatives** are costly (cancer screening, prompt-injection guardrail, fraud detection).
- **F1 Score** $= 2 \\cdot \\frac{\\text{Precision} \\cdot \\text{Recall}}{\\text{Precision} + \\text{Recall}}$: Harmonic mean of Precision and Recall (penalizes extreme imbalance between the two).

### ROC-AUC vs PR-AUC (Critical Interview Distinction!)
- **ROC-AUC** plots True Positive Rate (Recall) vs False Positive Rate ($\\frac{FP}{FP + TN}$). Because $TN$ is huge on rare-event datasets, even thousands of false positives barely move FPR—making ROC-AUC **overly optimistic on imbalanced data**.
- **PR-AUC (Average Precision)** plots Precision vs Recall. It ignores $TN$ entirely, so it immediately exposes false-positive explosions on rare classes. **Always prefer PR-AUC for imbalanced classification.**

---

## 3. Regression Metrics

| Metric | Formula | Units | Outlier Sensitivity | Best Use Case |
| :--- | :--- | :--- | :--- | :--- |
| **MAE** | $\\frac{1}{N} \\sum |y_i - \\hat{y}_i|$ | Same as $y$ | Low (robust) | Median-aligned predictions, noisy outliers |
| **MSE** | $\\frac{1}{N} \\sum (y_i - \\hat{y}_i)^2$ | $y^2$ | High (quadratic) | Differentiable training loss |
| **RMSE** | $\\sqrt{\\text{MSE}}$ | Same as $y$ | High | Penalizing large errors heavily (e.g., SLA latency) |
| **$R^2$** | $1 - \\frac{\\sum(y_i - \\hat{y}_i)^2}{\\sum(y_i - \\bar{y})^2}$ | Unitless ($\\le 1$) | High | Variance explained vs predicting the mean (can be negative!) |

---

## 4. Practical Python: Clustering, PCA & Imbalanced Metric Evaluation

\`\`\`python
import numpy as np
from sklearn.datasets import make_classification
from sklearn.decomposition import PCA
from sklearn.cluster import KMeans
from sklearn.ensemble import IsolationForest, HistGradientBoostingClassifier
from sklearn.metrics import (
    average_precision_score,
    classification_report,
    roc_auc_score,
    silhouette_score,
)
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler

# 1. Imbalanced Classification: ROC-AUC vs PR-AUC
X, y = make_classification(
    n_samples=5000, n_features=20, weights=[0.98, 0.02], flip_y=0.01, random_state=42
)
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.25, stratify=y, random_state=42
)

clf = HistGradientBoostingClassifier(random_state=42).fit(X_train, y_train)
probs = clf.predict_proba(X_test)[:, 1]

print(f"ROC-AUC: {roc_auc_score(y_test, probs):.4f}")
print(f"PR-AUC : {average_precision_score(y_test, probs):.4f}")

# Threshold tuning for higher recall (e.g., 0.25 instead of default 0.50)
preds_tuned = (probs >= 0.25).astype(int)
print(classification_report(y_test, preds_tuned, digits=3))

# 2. PCA + K-Means + Isolation Forest on scaled features
X_scaled = StandardScaler().fit_transform(X_train)
X_pca = PCA(n_components=0.90, random_state=42).fit_transform(X_scaled)
labels = KMeans(n_clusters=4, n_init="auto", random_state=42).fit_predict(X_pca)
print(f"PCA retained dims: {X_pca.shape[1]}, Silhouette: {silhouette_score(X_pca, labels):.4f}")

iso = IsolationForest(contamination=0.02, random_state=42)
anomaly_flags = iso.fit_predict(X_scaled)  # -1 = anomaly, 1 = normal
print(f"Flagged anomalies: {(anomaly_flags == -1).sum()}")
\`\`\`
`,
      keyConcepts: [
        'K-Means requires spherical clusters and upfront K; DBSCAN handles arbitrary shapes and noise via density',
        'PCA projects standardized data onto orthogonal directions of maximum variance via SVD',
        'Precision guards against False Positives; Recall guards against False Negatives; F1 is their harmonic mean',
        'PR-AUC is strictly more informative than ROC-AUC on heavily imbalanced datasets because it ignores True Negatives',
        'MAE is robust to outliers while RMSE heavily penalizes large tail errors; R-squared can be negative on test data',
      ],
      quickRevision: [
        'Always standardize features before running PCA or K-Means.',
        'Use PR-AUC (Average Precision) instead of ROC-AUC when the positive class is rare (<5%).',
        'Never treat the 0.5 probability threshold as sacred—tune the decision threshold to match business FP/FN costs.',
        'R-squared < 0 on a test set means your model performs worse than simply predicting the constant mean.',
        'Isolation Forest isolates outliers in shorter random tree paths without needing labeled anomalies.',
      ],
      commonMistakes: [
        'Reporting Accuracy or ROC-AUC alone on a 1% positive class problem.',
        'Running PCA without centering/standardizing features first, letting high-variance unit scales dominate PC1.',
        'Keeping the default 0.5 classification threshold when False Negatives cost 50x more than False Positives.',
        'Applying K-Means with Euclidean distance directly to unnormalized text embeddings (L2-normalize them first so Euclidean distance matches Cosine distance).',
      ],
      realWorldApplications: [
        'Clustering millions of user prompts (via L2-normalized embeddings + K-Means/HDBSCAN) to discover top failure modes in an AI assistant.',
        'Using Isolation Forest to flag anomalous LLM token spikes or prompt-injection bursts in production telemetry.',
        'Evaluating hallucination and toxicity guardrails with PR-AUC and recall-at-fixed-precision.',
      ],
      interviewQuestions: [
        {
          id: 'iq-05-03-1',
          level: 'Beginner',
          question:
            'Why is Accuracy misleading on imbalanced datasets, and how do you decide between prioritizing Precision vs Recall?',
          directAnswer:
            'Accuracy rewards predicting the majority class (e.g., 99% accuracy on 1% fraud by predicting all zeros). Prioritize Precision when False Positives are expensive (blocking good users) and Recall when False Negatives are expensive (missing cancer or security breaches).',
          explanation:
            'Every classification threshold trades Precision against Recall. For a spam filter, falsely deleting an important invoice (FP) is worse than letting one spam email into the inbox (FN), so favor high Precision. For a medical screening test or prompt-injection detector, missing a real threat (FN) is far worse than triggering a human review (FP), so favor high Recall—often measured as "Recall at 95% Precision" or vice versa.',
          realWorldContext:
            'AI safety guardrails explicitly define operating points like "98% Recall on jailbreaks at <= 1% False Positive Rate on benign prompts."',
          followUps: [
            'Why does F1 use the harmonic mean instead of the arithmetic mean of Precision and Recall?',
            'What is the F-beta score, and when would you use F2 vs F0.5?',
          ],
          commonMistakes: [
            'Optimizing F1 blindly when business costs of FP and FN are asymmetric.',
          ],
        },
        {
          id: 'iq-05-03-2',
          level: 'Intermediate',
          question:
            'Why can a model achieve 0.98 ROC-AUC on a 0.5% fraud dataset while still being useless in production?',
          directAnswer:
            'ROC-AUC uses False Positive Rate = FP / (FP + TN). When True Negatives are massive (99.5% of data), thousands of false positives produce a tiny FPR (e.g., 1%), keeping ROC-AUC high even though Precision is terrible (e.g., 10% real fraud among flagged alerts).',
          explanation:
            'Suppose out of 100,000 transactions, 500 are fraud and 99,500 are legitimate. A model that catches 450 frauds (90% Recall) while falsely flagging 2,000 legitimate transactions has FPR = 2000/99500 = 2.0%—giving a glowing ROC curve! Yet its Precision is only 450 / 2450 = 18.4%, overwhelming fraud analysts with false alarms. PR-AUC immediately reveals this flaw because Precision drops sharply as FP rises.',
          realWorldContext:
            'Evaluating rare-event detectors (fraud, malware, severe LLM hallucinations) with PR-AUC prevents deploying models that drown ops teams in false alerts.',
          followUps: [
            'What is the baseline PR-AUC of a random classifier on a 0.5% positive dataset?',
            'When is ROC-AUC still useful alongside PR-AUC?',
          ],
          commonMistakes: [
            'Assuming a random classifier has a PR-AUC of 0.5 (its baseline PR-AUC equals the positive class prevalence, e.g., 0.005).',
          ],
        },
        {
          id: 'iq-05-03-3',
          level: 'Advanced',
          question:
            'Explain mathematically how PCA works and why standardizing features before PCA is usually mandatory.',
          directAnswer:
            'PCA finds orthogonal unit vectors (eigenvectors of the covariance matrix, computed via SVD of centered X) that sequentially maximize projected variance. Without standardization, features with larger numeric units dominate the covariance matrix and hijack the top principal components.',
          explanation:
            'Given centered data $X \\in \\mathbb{R}^{N \\times d}$, PCA computes the covariance matrix $\\Sigma = \\frac{1}{N-1} X^T X$ (or directly $X = U S V^T$). The columns of $V$ are the principal directions and the squared singular values $s_i^2 / (N-1)$ are the explained variances. If feature 1 is measured in millimeters (variance $10^6$) and feature 2 in meters (variance $1$), PC1 will simply align with feature 1 unless both are scaled to unit variance (correlation-matrix PCA). Note: skip scaling only when all features already share identical physical units (e.g., pixel intensities or unit-normalized embeddings).',
          realWorldContext:
            'PCA or Matryoshka truncation compresses 1536-dim embeddings down to 256–512 dims to cut vector DB RAM while retaining >90% variance.',
          followUps: [
            'Why must you fit PCA only on the training set and call transform() on the test set?',
            'When would you use UMAP or t-SNE instead of PCA?',
          ],
          commonMistakes: [
            'Using t-SNE or UMAP coordinates as downstream production features when only linear, deterministic out-of-sample projection (PCA) is needed.',
          ],
        },
        {
          id: 'iq-05-03-4',
          level: 'Senior',
          question:
            'You need to cluster 2 million customer support chat embeddings into emerging issue topics every night. Why might vanilla DBSCAN fail, and what scalable architecture would you design?',
          directAnswer:
            'DBSCAN requires $O(N^2)$ pairwise neighborhood queries in high dimensions (where 1536-dim distances suffer from the curse of dimensionality). Instead, L2-normalize embeddings, reduce dimensionality with PCA/UMAP (e.g., to 32–50 dims), run MiniBatchKMeans or HDBSCAN on a stratified sample (assigning remaining points via ANN), and use an LLM to label each cluster\'s representative centroids.',
          explanation:
            'High-dimensional embeddings (1536 dims) make Euclidean epsilon-ball tuning in DBSCAN brittle because nearest and farthest neighbor distances converge. Reducing to ~32–50 dimensions preserves local manifold structure while making density estimation tractable. For 2M points, run HDBSCAN (which handles variable cluster densities without manual epsilon) on a 100k stratified sample or run MiniBatchKMeans with $K$ chosen via Silhouette/business granularity, then use HNSW/FAISS to assign all 2M points in seconds. Finally, sample the 10 closest messages to each cluster centroid and prompt an LLM once per cluster to synthesize human-readable topic names and action items.',
          realWorldContext:
            'This exact BERTopic-style pipeline powers automated voice-of-customer analytics and LLM failure-mode discovery at enterprise scale.',
          followUps: [
            'How do you track whether a topic cluster from yesterday is the same topic cluster today (cluster stability)?',
            'Why does L2-normalizing embeddings make K-Means approximate spherical (cosine) clustering?',
          ],
          commonMistakes: [
            'Running full exact Hierarchical Clustering or unindexed DBSCAN directly on 2M x 1536 float32 vectors in Python.',
          ],
        },
      ],
      quiz: [
        {
          id: 'q-05-03-1',
          question:
            'What is the baseline PR-AUC (Average Precision) of a purely random classifier on a dataset where 2% of rows are positive?',
          options: ['0.50', '0.02', '0.98', '0.00'],
          correctIndex: 1,
          explanation:
            'Unlike ROC-AUC (random baseline = 0.50), the baseline PR-AUC of a random classifier equals the positive class prevalence (0.02).',
        },
        {
          id: 'q-05-03-2',
          question:
            'Which clustering algorithm can discover non-spherical shapes and explicitly label outliers as noise (-1) without specifying K upfront?',
          options: ['K-Means', 'DBSCAN', 'PCA', 'MiniBatchKMeans'],
          correctIndex: 1,
          explanation:
            'DBSCAN groups points by neighborhood density (eps and min_samples), finding arbitrary shapes and marking sparse points as noise (-1).',
        },
        {
          id: 'q-05-03-3',
          question:
            'If your regression model has a test R-squared of -0.15, what does that mean?',
          options: [
            'There is a negative correlation of -0.15',
            'It is mathematically impossible; there must be a library bug',
            'The model\'s MSE is worse than simply predicting the constant mean of y_test',
            'The model explains 15% of the variance',
          ],
          correctIndex: 2,
          explanation:
            'R^2 = 1 - SSE/SST. When SSE > SST on unseen test data, R^2 becomes negative, meaning a constant mean predictor beats the model.',
        },
      ],
      flashcards: [
        {
          id: 'fc-05-03-1',
          front: 'Why is PR-AUC preferred over ROC-AUC on heavily imbalanced datasets?',
          back: 'ROC-AUC relies on False Positive Rate (FP/(FP+TN)), which stays deceptively low when TN is huge. PR-AUC uses Precision and Recall, immediately exposing false-positive bloat.',
          tag: 'Evaluation Metrics',
        },
        {
          id: 'fc-05-03-2',
          front: 'When should you prefer MAE over RMSE for regression?',
          back: 'Prefer MAE when outliers should not dominate the error metric (median-aligned); prefer RMSE when large tail errors must be penalized quadratically.',
          tag: 'Regression Metrics',
        },
        {
          id: 'fc-05-03-3',
          front: 'How does Isolation Forest detect anomalies?',
          back: 'It recursively splits data on random features and thresholds; anomalies are few and different, so they get isolated near the root in significantly shorter average path lengths.',
          tag: 'Anomaly Detection',
        },
      ],
    },
    {
      id: 'ch-05-04',
      moduleId: 'm05-ml',
      number: '5.4',
      title: 'Feature Engineering & Practical Scikit-Learn Pipelines',
      subtitle:
        'Missing value imputation, outlier handling, encoding strategies, ColumnTransformer + Pipeline, hyperparameter tuning, and safe model serialization.',
      difficulty: 'Intermediate',
      estimatedMinutes: 75,
      prerequisites: ['5.1 ML Foundations', '5.2 Supervised Learning'],
      topicsCovered: [
        'Missing value strategies (MCAR/MAR/MNAR, median/mode, missingness indicators)',
        'Outlier handling (IQR clipping, winsorization, RobustScaler, log1p)',
        'Normalization (MinMax) vs Standardization (Z-score) vs RobustScaler',
        'Categorical encoding: One-Hot, Ordinal, Frequency & Target Encoding',
        'Feature selection: Filter, Wrapper (RFE) & Embedded (L1/Tree importance)',
        'End-to-end ColumnTransformer + Pipeline + RandomizedSearchCV',
        'Model serialization: Joblib vs Pickle vs ONNX & security risks',
      ],
      content: `## 1. Handling Missing Values & Outliers

Better features consistently beat fancier algorithms on tabular data.

### Missing Values
- **Drop rows/columns**: Only if missingness is tiny (<2%) or a column is >80% empty with no signal.
- **Imputation + Indicator**: Impute numeric columns with **median** (outlier-resistant) and categoricals with \`"missing"\`, *and* add a binary \`add_indicator=True\` flag—often the fact that a field is missing is itself a strong predictive signal (MNAR).
- **Native handling**: XGBoost, LightGBM, and \`HistGradientBoostingClassifier\` learn optimal split directions for \`NaN\` natively.

### Scaling & Outlier Transformations
| Scaler / Transform | Formula | Best Used When |
| :--- | :--- | :--- |
| **StandardScaler** | $(x - \\mu) / \\sigma$ | Linear models, SVM, Neural Nets, PCA (roughly Gaussian features) |
| **MinMaxScaler** | $(x - x_{\\min}) / (x_{\\max} - x_{\\min})$ | Bounded $[0, 1]$ inputs needed (no extreme outliers) |
| **RobustScaler** | $(x - \\text{median}) / \\text{IQR}$ | Heavy outliers present (income, latency, token counts) |
| **Log1p Transform** | $\\log(1 + x)$ | Right-skewed positive features (revenue, page views, latency) |

---

## 2. Categorical Encoding Strategies

| Encoding | How It Works | Best For | Pitfall |
| :--- | :--- | :--- | :--- |
| **One-Hot Encoding** | Binary indicator column per category | Low-cardinality nominal (<15 unique values) | Dimension explosion on high cardinality (\`zip_code\`, \`user_id\`) |
| **Ordinal Encoding** | Integer mapping ($0, 1, 2, \\dots$) | Ordered categories (\`free < pro < enterprise\`) or tree models | Implies fake numeric order for linear models |
| **Target Encoding** | Replaces category with smoothed mean of target $y$ | High-cardinality features (\`city\`, \`merchant_id\`) | **Severe leakage** if not computed out-of-fold (use \`sklearn.preprocessing.TargetEncoder\`) |

---

## 3. Production Scikit-Learn Pipeline + ColumnTransformer + Tuning

Wrapping all preprocessing in \`ColumnTransformer\` + \`Pipeline\` guarantees **zero data leakage**, reproducible cross-validation, and a single serializable artifact for inference.

\`\`\`python
import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.impute import SimpleImputer
from sklearn.model_selection import RandomizedSearchCV, StratifiedKFold, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, RobustScaler, TargetEncoder

# Synthetic mixed-type SaaS churn dataset
rng = np.random.default_rng(42)
n = 2000
df = pd.DataFrame({
    "monthly_spend": np.where(rng.random(n) < 0.05, np.nan, rng.lognormal(4, 1.2, n)),
    "avg_latency_ms": rng.gamma(2.0, 150.0, n),
    "plan_tier": rng.choice(["free", "pro", "enterprise"], size=n, p=[0.6, 0.3, 0.1]),
    "country_code": rng.choice([f"C{i}" for i in range(40)], size=n),
})
y = ((df["monthly_spend"].fillna(0) < 40) & (df["avg_latency_ms"] > 320)).astype(int)

X_train, X_test, y_train, y_test = train_test_split(
    df, y, test_size=0.2, stratify=y, random_state=42
)

num_cols = ["monthly_spend", "avg_latency_ms"]
low_card_cols = ["plan_tier"]
high_card_cols = ["country_code"]

preprocessor = ColumnTransformer(
    transformers=[
        ("num", Pipeline([
            ("imputer", SimpleImputer(strategy="median", add_indicator=True)),
            ("scaler", RobustScaler()),
        ]), num_cols),
        ("low_cat", Pipeline([
            ("imputer", SimpleImputer(strategy="constant", fill_value="missing")),
            ("ohe", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
        ]), low_card_cols),
        ("high_cat", TargetEncoder(smooth="auto", cv=5, random_state=42), high_card_cols),
    ],
    remainder="drop",
)

full_pipe = Pipeline([
    ("prep", preprocessor),
    ("clf", HistGradientBoostingClassifier(random_state=42)),
])

param_dist = {
    "clf__learning_rate": [0.02, 0.05, 0.1],
    "clf__max_leaf_nodes": [15, 31, 63],
    "clf__min_samples_leaf": [10, 20, 50],
}

search = RandomizedSearchCV(
    full_pipe,
    param_distributions=param_dist,
    n_iter=10,
    cv=StratifiedKFold(n_splits=5, shuffle=True, random_state=42),
    scoring="average_precision",
    n_jobs=-1,
    random_state=42,
)
search.fit(X_train, y_train)

best_pipeline = search.best_estimator_
print("Best CV PR-AUC:", round(search.best_score_, 4))
print("Best Params:", search.best_params_)

# Serialize the entire preprocessing + model pipeline as ONE artifact
joblib.dump(best_pipeline, "churn_pipeline_v1.joblib", compress=3)
loaded_pipeline = joblib.load("churn_pipeline_v1.joblib")
probs = loaded_pipeline.predict_proba(X_test)[:, 1]
\`\`\`

---

## 4. Model Serialization: Joblib vs Pickle vs ONNX

| Format | Pros | Cons / Security Warning |
| :--- | :--- | :--- |
| **Pickle** | Built into Python stdlib | Slow/large for NumPy arrays; **arbitrary code execution risk** on untrusted files; tightly coupled to exact Python/sklearn versions |
| **Joblib** | Faster & smaller for NumPy-heavy sklearn pipelines; supports compression | Same pickle security & version-coupling caveats |
| **ONNX / Safetensors** | Language-agnostic (C++/Rust/Go), fast CPU/GPU runtime, **safe deserialization** | Extra export step; custom Python transformers need ONNX operators |
`,
      keyConcepts: [
        'ColumnTransformer applies distinct preprocessing pipelines to numeric, low-cardinality, and high-cardinality columns cleanly',
        'Adding missingness indicators preserves predictive signal when data is Missing Not At Random (MNAR)',
        'TargetEncoder must use internal cross-fitting and smoothing to prevent target leakage and overfitting on rare categories',
        'RandomizedSearchCV explores continuous/large hyperparameter spaces far more efficiently than exhaustive GridSearchCV',
        'Serialize the entire Pipeline (not just the bare classifier) so training and serving transformations stay identical',
      ],
      quickRevision: [
        'Always set handle_unknown="ignore" on OneHotEncoder so unseen categories in production never crash inference.',
        'Use RobustScaler or log1p for heavy-tailed skewed features instead of MinMaxScaler.',
        'Prefer RandomizedSearchCV or Optuna (Bayesian optimization) over GridSearchCV when tuning >3 hyperparameters.',
        'Never load untrusted .pkl or .joblib files—pickle deserialization can execute arbitrary shell commands.',
        'Pin scikit-learn/numpy versions in Docker or export to ONNX for stable production serving.',
      ],
      commonMistakes: [
        'Saving only the trained model without the scaler/encoder, then re-implementing preprocessing slightly differently in the serving API (training-serving skew).',
        'Forgetting handle_unknown="ignore" on OneHotEncoder, causing a 500 error the first time a new country or plan_tier appears in production.',
        'Computing Target Encoding manually via df.groupby("cat")["y"].mean() before splitting, causing catastrophic target leakage.',
        'Using GridSearchCV over 8 hyperparameters (combinatorial explosion) instead of RandomizedSearchCV or Optuna.',
      ],
      realWorldApplications: [
        'Single-artifact scikit-learn pipelines deployed inside FastAPI microservices for sub-10ms scoring.',
        'High-cardinality categorical encoding (merchant IDs, domains, user cohorts) with smoothed cross-fitted TargetEncoder.',
        'Exporting tabular classifiers to ONNX Runtime for zero-Python edge or JVM/Go inference.',
      ],
      interviewQuestions: [
        {
          id: 'iq-05-04-1',
          level: 'Beginner',
          question:
            'Why should you wrap preprocessing steps and the estimator inside a single Scikit-Learn Pipeline rather than transforming DataFrames manually?',
          directAnswer:
            'A Pipeline prevents data leakage during cross-validation (fitting transformers strictly on each training fold) and eliminates training-serving skew by bundling all preprocessing and inference into one atomic, serializable object.',
          explanation:
            'Manual preprocessing notebooks often fit imputers/scalers on the full dataset by mistake, and then require engineering teams to rewrite the exact same feature transformations in production code. With Pipeline + ColumnTransformer, calling cross_val_score() refits every transformer inside each CV fold automatically, and calling joblib.dump() saves the exact fitted medians, category vocabularies, and model weights together.',
          realWorldContext:
            'In ML production outages, mismatched preprocessing between training notebooks and serving APIs is one of the top 3 causes of silent model degradation.',
          followUps: [
            'How do you pass hyperparameters of a nested transformer inside ColumnTransformer to RandomizedSearchCV?',
            'What does remainder="drop" vs remainder="passthrough" do in ColumnTransformer?',
          ],
          commonMistakes: [
            'Applying pd.get_dummies() outside the pipeline, which breaks when production requests lack some categories or contain unseen ones.',
          ],
        },
        {
          id: 'iq-05-04-2',
          level: 'Intermediate',
          question:
            'Why is RandomizedSearchCV usually preferred over GridSearchCV when tuning 5 or more hyperparameters?',
          directAnswer:
            'GridSearchCV suffers from the curse of dimensionality and wastes evaluations on unimportant hyperparameters; RandomizedSearchCV samples diverse values across every dimension, finding near-optimal regions in far fewer trials.',
          explanation:
            'Suppose only 2 of 6 hyperparameters strongly impact validation score. A 5-point grid over 6 dimensions requires 5^6 = 15,625 fits, and only tests 5 distinct values of the most important parameter! RandomizedSearchCV with 60 iterations tests 60 distinct values of every important parameter simultaneously. For expensive models, Bayesian optimization (Optuna) goes further by using past trial results to focus sampling on promising regions.',
          realWorldContext:
            'Standard industry workflow: run a quick RandomizedSearchCV or Optuna study with pruning (Hyperband) to tune LightGBM/XGBoost in minutes rather than hours.',
          followUps: [
            'How does Optuna\'s TPE (Tree-structured Parzen Estimator) improve on random search?',
            'What is nested cross-validation, and when do you need it?',
          ],
          commonMistakes: [
            'Reporting the best CV score from RandomizedSearchCV over 500 trials as an unbiased estimate of test performance (selection bias inflates it).',
          ],
        },
        {
          id: 'iq-05-04-3',
          level: 'Advanced',
          question:
            'How does Scikit-Learn\'s TargetEncoder prevent target leakage and overfitting on rare high-cardinality categories?',
          directAnswer:
            'It uses internal cross-fitting (computing each training row\'s encoding from out-of-fold target means) and empirical Bayes smoothing (shrinking rare categories toward the global target mean).',
          explanation:
            'Naive target encoding replaces a category that appears once with its own label (0 or 1), letting the model memorize the target with 100% training accuracy and fail on test data. Scikit-Learn\'s TargetEncoder splits the training fold into internal sub-folds during fit_transform() so a row\'s own target is never used in its encoding, and blends each category\'s mean with the global prior based on sample count and within-category variance.',
          realWorldContext:
            'Essential when encoding columns with thousands of values (e.g., zip codes, user domains, merchant IDs) where One-Hot Encoding would explode memory.',
          followUps: [
            'How does TargetEncoder handle unseen categories at inference time?',
            'When would you use HashingEncoder or learned embeddings instead of TargetEncoder?',
          ],
          commonMistakes: [
            'Calling TargetEncoder.fit() then .transform() on X_train instead of .fit_transform(X_train, y_train), which bypasses internal cross-fitting!',
          ],
        },
        {
          id: 'iq-05-04-4',
          level: 'Senior',
          question:
            'Compare Joblib, Pickle, and ONNX for deploying Scikit-Learn pipelines in a high-security, multi-language enterprise environment.',
          directAnswer:
            'Pickle and Joblib are Python-specific, brittle across library upgrades, and vulnerable to arbitrary code execution upon loading. For high-security or polyglot serving, export to ONNX (via skl2onnx) and serve on ONNX Runtime—giving safe deserialization, version stability, and faster C++ inference.',
          explanation:
            'Joblib is great for rapid internal Python prototyping because it serializes NumPy arrays efficiently and supports any custom Python transformer. However, Python pickle opcodes execute arbitrary callables during unpickling, making them a supply-chain security risk, and upgrading scikit-learn from 1.3 to 1.6 can break unpickling. ONNX serializes a pure computation graph with no executable Python code, runs in C++/Rust/Go/Java, and often delivers 2–5x lower P99 CPU latency.',
          realWorldContext:
            'Regulated fintech and security teams mandate Safetensors (for neural weights) and ONNX (for classical ML) in production model registries.',
          followUps: [
            'How do you verify numerical parity between the original Scikit-Learn pipeline and the exported ONNX graph?',
            'What do you do if your pipeline uses a custom Python transformer that skl2onnx does not natively support?',
          ],
          commonMistakes: [
            'Assuming Joblib is safer than Pickle—Joblib uses Pickle under the hood and carries the exact same arbitrary code execution risk.',
          ],
        },
      ],
      quiz: [
        {
          id: 'q-05-04-1',
          question:
            'What happens at inference time if OneHotEncoder is configured with handle_unknown="error" (default) and encounters a new category never seen in training?',
          options: [
            'It encodes the row as all zeros',
            'It maps the category to the most frequent training category',
            'It raises a ValueError, crashing the inference request',
            'It retrains the encoder automatically',
          ],
          correctIndex: 2,
          explanation:
            'Always set handle_unknown="ignore" in production pipelines so unseen categories encode as all zeros instead of raising an exception.',
        },
        {
          id: 'q-05-04-2',
          question:
            'Which scaler is most resilient when a numeric feature contains extreme outliers?',
          options: ['MinMaxScaler', 'StandardScaler', 'RobustScaler', 'MaxAbsScaler'],
          correctIndex: 2,
          explanation:
            'RobustScaler centers using the median and scales by the interquartile range (IQR), making it resistant to extreme outliers that distort min/max and mean/std.',
        },
        {
          id: 'q-05-04-3',
          question:
            'Which statement about Joblib vs ONNX is accurate?',
          options: [
            'Joblib prevents arbitrary code execution when loading untrusted model files',
            'ONNX enables safe, language-agnostic inference without coupling to exact Python/sklearn versions',
            'Joblib automatically compiles models to C++ CUDA kernels',
            'Pickle is faster than Joblib for large NumPy arrays',
          ],
          correctIndex: 1,
          explanation:
            'ONNX represents a static computation graph without executable Python bytecode, solving both the security risk and version-coupling issues of Pickle/Joblib.',
        },
      ],
      flashcards: [
        {
          id: 'fc-05-04-1',
          front: 'What does add_indicator=True do in Scikit-Learn\'s SimpleImputer?',
          back: 'In addition to imputing missing values, it appends a binary indicator column flagging which rows were originally missing—preserving MNAR signal.',
          tag: 'Feature Engineering',
        },
        {
          id: 'fc-05-04-2',
          front: 'Why must you call fit_transform() (not fit() then transform()) on Scikit-Learn\'s TargetEncoder for training data?',
          back: 'fit_transform() performs internal cross-fitting so each training row\'s encoding is computed out-of-fold, preventing target leakage.',
          tag: 'Encoding',
        },
        {
          id: 'fc-05-04-3',
          front: 'Why is loading an untrusted .pkl or .joblib file a security vulnerability?',
          back: 'Python\'s pickle protocol can invoke arbitrary callables via __reduce__ during deserialization, allowing remote code execution.',
          tag: 'MLOps Security',
        },
      ],
    },
  ],
};
