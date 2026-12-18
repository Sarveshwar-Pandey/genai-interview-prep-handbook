# GenAI Engineering Handbook

## 1. Overview

GenAI Engineering Handbook is a web application for learning Generative AI engineering and preparing for technical interviews.

This resource targets Generative AI Engineers, LLM Engineers, AI Engineers, and Applied AI Engineers.

The curriculum starts with Python fundamentals and progresses to production AI system design.

Every chapter includes technical explanations, runnable code examples, architecture diagrams, and interview questions with answers.

The application runs in the browser and does not require a backend server or user login.

## 2. Content Inventory

The repository contains complete, structured technical content with no placeholder sections:

| Section | Quantity | Scope |
| --- | --- | --- |
| Technical Modules | 22 | Python, DSA, Math, SQL, ML, Deep Learning, NLP, LLMs, Prompting, Embeddings, RAG, LangChain, LangGraph, Agents, Fine-Tuning, MCP, FastAPI, AWS, Docker, Kubernetes, MLOps, LLMOps, Evaluation, Security, System Design |
| Chapters | 67 | Detailed explanations, comparison tables, Mermaid diagrams, and code blocks |
| Interview Questions | 268 | Beginner, Intermediate, Advanced, and Senior questions with direct answers, technical deep dives, follow-up questions, and common mistakes |
| Coding Problems | 24 | Python, DSA, async programming, NumPy, RAG chunking, and agent loops with complexity analysis |
| Practical Projects | 10 | Beginner to Senior blueprints with requirements, architecture diagrams, folder layouts, code steps, testing, deployment, and monitoring |
| Flashcards | 211 | Active-recall cards across all 22 modules |
| Readiness Checklist | 28 | Actionable interview preparation items across 8 domains |

## 3. Curriculum Modules

The learning path follows 5 phases:

1. **Foundations**:
   - Module 01: Python Programming
   - Module 02: Data Structures and Algorithms
   - Module 03: Mathematics, Statistics, and Probability
   - Module 04: SQL and Database Management Systems
2. **Machine Learning and Deep Learning**:
   - Module 05: Machine Learning
   - Module 06: Deep Learning
   - Module 07: Natural Language Processing
3. **LLMs and GenAI Core**:
   - Module 08: Generative AI and Large Language Models
   - Module 09: Prompt Engineering and Context Engineering
   - Module 10: Embeddings and Vector Databases
   - Module 11: Retrieval-Augmented Generation (RAG)
4. **Agentic and Production AI**:
   - Module 12: LangChain Framework
   - Module 13: LangGraph Orchestration
   - Module 14: AI Agents and Multi-Agent Systems
   - Module 15: Model Fine-Tuning and Optimization
   - Module 16: Model Context Protocol (MCP)
   - Module 17: Backend Development with FastAPI
   - Module 18: Cloud Computing and AWS AI Infrastructure
   - Module 19: Docker, Kubernetes, and CI/CD
   - Module 20: MLOps, LLMOps, and Monitoring
5. **System Design and Reliability**:
   - Module 21: LLM Evaluation, Reliability, and Security
   - Module 22: AI System Design and Architecture (12 end-to-end designs)

## 4. Application Features

- **Module Navigation**: Expand modules in the left sidebar to open chapters and track completion.
- **Global Search**: Press `Ctrl+K` (or `Cmd+K` on macOS) to search chapters, interview questions, coding problems, and projects.
- **Technical Rendering**: The reader renders Markdown, tables, KaTeX equations, Mermaid diagrams, and syntax-highlighted code blocks with a copy button.
- **Interview Preparation**: Filter chapter questions by difficulty level and expand each card to read the direct answer and full explanation.
- **Active Recall**: Practice with chapter multiple-choice quizzes, chapter flashcards, and the global flashcard deck.
- **Local Progress Storage**: The browser stores completed chapters, bookmarks, solved coding problems, checklist items, and theme preference in `localStorage`.
- **Theme Switch**: Toggle between light mode and dark mode from the top navigation bar.

## 5. Technical Stack

- **Framework**: React 19 with TypeScript
- **Build Tool**: Vite
- **Styling**: Tailwind CSS v4 with Tailwind Typography
- **Routing**: React Router
- **Markdown and Math**: `react-markdown`, `remark-gfm`, `remark-math`, `rehype-katex`, `katex`
- **Code Highlighting**: `highlight.js`
- **Diagrams**: `mermaid`
- **Icons**: `lucide-react`

## 6. Project Structure

```text
genai-academy/
├── index.html
├── package.json
├── vite.config.ts
└── src/
    ├── App.tsx
    ├── main.tsx
    ├── index.css
    ├── types/
    │   └── curriculum.ts         # TypeScript interfaces for modules, chapters, problems, projects
    ├── context/
    │   └── AppContext.tsx        # Theme, search, bookmarks, and local progress state
    ├── components/
    │   ├── Layout.tsx            # Top bar, expandable left sidebar, and mobile drawer
    │   ├── MarkdownRenderer.tsx  # Markdown, KaTeX, Mermaid, and code block renderer
    │   ├── CodeBlock.tsx         # Syntax highlighting and copy button
    │   ├── MermaidDiagram.tsx    # Theme-aware Mermaid SVG renderer
    │   ├── InterviewSection.tsx  # Difficulty-filtered Q&A accordion
    │   ├── ChapterPractice.tsx   # Per-chapter quiz and flashcards
    │   ├── SearchModal.tsx       # Global Ctrl+K search modal
    │   └── Badge.tsx             # Difficulty badges
    ├── pages/
    │   ├── HomePage.tsx          # Curriculum overview and progress metrics
    │   ├── ChapterPage.tsx       # Three-pane technical chapter reader
    │   ├── LearningPathPage.tsx  # Ordered progression and prerequisites
    │   ├── CodingLabPage.tsx     # Python and AI coding interview workspace
    │   ├── ProjectsPage.tsx      # Real-world project blueprints
    │   └── ChecklistPage.tsx     # Interview checklist and global flashcards
    └── content/
        ├── index.ts              # Central curriculum registry and query helpers
        ├── coding-problems.ts    # 24 solved coding problems
        ├── projects.ts           # 10 end-to-end project specifications
        ├── checklist.ts          # 28 interview readiness items
        └── modules/
            ├── m01-python.ts
            └── ... (m02 through m22)
```

## 7. Prerequisites

Install these tools before you start:

- Node.js 20 or newer
- npm 10 or newer

## 8. Installation and Local Use

Follow these steps to run the application on your computer:

1. Clone the repository.

```bash
git clone https://github.com/Sarveshwar-Pandey/genai-engineering-handbook.git
cd genai-engineering-handbook
```

2. Install the project dependencies.

```bash
npm install
```

3. Start the development server.

```bash
npm run dev
```

4. Open `http://localhost:5173` in your web browser.

## 9. Production Build

Follow these steps to verify types and create a production bundle:

1. Run the build command.

```bash
npm run build
```

2. Preview the built static files locally.

```bash
npm run preview
```

The build command runs TypeScript type checking (`tsc -b`) and outputs static files to the `dist/` directory.

## 10. Content Updates

Content is separate from UI components.

To update or add a chapter, edit the matching module file in `src/content/modules/`.

To add a coding problem, edit `src/content/coding-problems.ts`.

To add a project blueprint, edit `src/content/projects.ts`.

Run `npm run build` after each edit to confirm that all content matches the TypeScript schema in `src/types/curriculum.ts`.
