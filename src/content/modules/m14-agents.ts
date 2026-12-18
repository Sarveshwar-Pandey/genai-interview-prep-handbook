import type { Module } from '../../types/curriculum';

export const module14Agents: Module = {
  id: 'm14-agents',
  number: 14,
  slug: 'ai-agents-multi-agent-systems',
  title: 'AI Agents & Multi-Agent Systems',
  shortTitle: 'AI Agents',
  description:
    'Master the engineering foundations of autonomous AI agents, observation-action loops, all major single- and multi-agent design patterns, production guardrails, and architectural tradeoffs across LangGraph, CrewAI, AutoGen, and the OpenAI Agents SDK.',
  phase: 'Agentic & Production AI',
  difficulty: 'Advanced',
  estimatedHours: 8,
  prerequisites: ['12. LangChain Framework & LCEL', '13. LangGraph & Stateful Orchestration'],
  chapters: [
    {
      id: 'm14-c1',
      moduleId: 'm14-agents',
      number: '14.1',
      title: 'AI Agent Fundamentals & Execution Loops',
      subtitle: 'Defining true agency, separating chatbots from workflows and agents, and engineering bounded observation-action loops',
      difficulty: 'Intermediate',
      estimatedMinutes: 70,
      prerequisites: ['LLM Tool Calling & Structured Outputs', 'Async Python'],
      topicsCovered: [
        'What Is an AI Agent? Core Components (Brain, Tools, Memory, Environment, Policy)',
        'Chatbot vs Deterministic Workflow vs Autonomous Agent',
        'The Perception-Reasoning-Action-Observation Loop',
        'Goal-Based Execution & Stopping Criteria',
        'Tool Calling Mechanics & Error-as-Observation Design',
        'The Autonomy Spectrum (L0 Fixed Code to L4 Open-Ended Autonomous Agents)',
      ],
      content: `## 1. What Makes a System an AI Agent?

An **AI Agent** is a software system that uses an LLM as a dynamic reasoning engine to **observe** an environment, **decide** which actions (tools) to invoke, **interpret** the resulting observations, and **iterate** in a loop until a goal is satisfied or a budget is exhausted.

Every production agent consists of five core building blocks:
1. **Reasoning Engine (LLM)**: Evaluates current state, plans next steps, selects tools, and synthesizes final answers.
2. **Tool Interface (Actuators)**: Typed, permission-scoped functions (SQL queries, REST APIs, code sandboxes, web search) that read or mutate external state.
3. **Memory System**: Short-term working memory (context window / message history) plus optional long-term semantic, episodic, or procedural memory.
4. **Environment & Feedback**: Deterministic signals returned from tools (HTTP status codes, compiler errors, test outputs, database rows).
5. **Control Loop & Guardrails**: The runtime harness enforcing step limits, token budgets, timeouts, and human approval gates.

---

## 2. Chatbot vs Workflow vs Agent

| Dimension | Chatbot (Single-Turn / Chat) | Agentic Workflow | Autonomous Agent |
| :--- | :--- | :--- | :--- |
| **Control Flow** | Static: Prompt → LLM → Text. | Code-orchestrated graph (LLM used inside fixed steps/routers). | LLM-orchestrated loop: model dynamically chooses tools and step count. |
| **Tool Execution** | None (or single fixed RAG lookup). | Predefined tool sequence per branch. | Dynamic multi-step tool selection based on intermediate observations. |
| **Predictability** | Very High | High | Medium to Low (requires strict guardrails). |
| **Failure Surface** | Hallucination. | Branch misrouting, parser errors. | Infinite loops, tool misuse, prompt injection, runaway spend. |
| **Best Fit** | Q&A, drafting, summarization. | Invoice processing, CI triage, structured RAG. | Open-ended debugging, deep research, multi-system incident investigation. |

---

## 3. The Observation-Action Execution Loop

At its heart, an agent runtime is a bounded \`while\` loop that treats **tool errors as observations** so the model can self-correct rather than crashing the process:

\`\`\`mermaid
flowchart LR
    GOAL["User Goal + System Policy"] --> THINK["LLM Reasoning (Plan / Select Tool)"]
    THINK -->|"tool_calls present"| EXEC["Execute Tool in Sandbox / API"]
    EXEC -->|"Success or Recoverable Error"| OBS["Append ToolMessage Observation"]
    OBS -->|"steps < max_steps & budget OK"| THINK
    THINK -->|"No tool_calls (Final Answer)"| DONE["Return Final Output"]
    OBS -->|"Budget Exhausted"| FALLBACK["Graceful Stop / Escalate"]
\`\`\`

### Minimal, Production-Grade Agent Loop in Pure Python

Understanding the raw loop without framework magic makes debugging any agent framework effortless:

\`\`\`python
import json
from dataclasses import dataclass, field
from typing import Any, Callable
from openai import OpenAI

@dataclass
class AgentBudget:
    max_steps: int = 6
    max_total_tokens: int = 16_000
    steps_used: int = 0
    tokens_used: int = 0

    def can_continue(self) -> bool:
        return self.steps_used < self.max_steps and self.tokens_used < self.max_total_tokens

def get_service_health(service_name: str) -> str:
    """Return mock latency and error-rate telemetry for a microservice."""
    metrics = {
        "payments-api": {"status": "degraded", "p99_ms": 1840, "error_rate": 0.082},
        "auth-api": {"status": "healthy", "p99_ms": 42, "error_rate": 0.001},
    }
    if service_name not in metrics:
        return json.dumps({"error": f"Unknown service '{service_name}'. Available: {list(metrics.keys())}"})
    return json.dumps(metrics[service_name])

TOOL_REGISTRY: dict[str, Callable[..., str]] = {
    "get_service_health": get_service_health,
}

TOOL_SCHEMAS = [
    {
        "type": "function",
        "function": {
            "name": "get_service_health",
            "description": "Fetch live health status, p99 latency, and error rate for a microservice.",
            "parameters": {
                "type": "object",
                "properties": {"service_name": {"type": "string"}},
                "required": ["service_name"],
            },
        },
    }
]

def run_agent(goal: str, client: OpenAI, budget: AgentBudget | None = None) -> str:
    budget = budget or AgentBudget()
    messages: list[dict[str, Any]] = [
        {
            "role": "system",
            "content": (
                "You are an SRE diagnostics agent. Use tools to inspect telemetry before "
                "diagnosing. Stop as soon as you have verified facts."
            ),
        },
        {"role": "user", "content": goal},
    ]

    while budget.can_continue():
        budget.steps_used += 1
        resp = client.chat.completions.create(
            model="gpt-4o-mini",
            messages=messages,
            tools=TOOL_SCHEMAS,
            temperature=0.0,
        )
        if resp.usage:
            budget.tokens_used += resp.usage.total_tokens

        msg = resp.choices[0].message
        messages.append(msg.model_dump(exclude_none=True))

        # Termination condition: model produced a final answer with no tool calls
        if not msg.tool_calls:
            return msg.content or ""

        for call in msg.tool_calls:
            fn_name = call.function.name
            try:
                args = json.loads(call.function.arguments)
                if fn_name not in TOOL_REGISTRY:
                    observation = json.dumps({"error": f"Tool '{fn_name}' is not registered."})
                else:
                    observation = TOOL_REGISTRY[fn_name](**args)
            except Exception as exc:
                # Feed recoverable tool errors back as observations so the LLM can self-correct
                observation = json.dumps({"error": f"{type(exc).__name__}: {exc}"})

            messages.append({
                "role": "tool",
                "tool_call_id": call.id,
                "content": observation,
            })

    return (
        f"[BUDGET_EXCEEDED] Stopped after {budget.steps_used} steps "
        f"and {budget.tokens_used} tokens without final resolution."
    )
\`\`\`

---

## 4. The Autonomy Spectrum

Production engineering is rarely binary ("chatbot" vs "fully autonomous"). Design systems at the **lowest level of autonomy** that satisfies the product requirement:

| Level | Name | LLM Responsibility | Example |
| :--- | :--- | :--- | :--- |
| **L0** | Deterministic Code | None | Standard REST service / cron job. |
| **L1** | Augmented LLM | Single generation with fixed RAG or structured output. | Ticket classifier, document extractor. |
| **L2** | Router / Workflow | Chooses among predefined code paths. | Support router dispatching to Billing vs Tech DAG. |
| **L3** | Bounded Tool Agent | Multi-step tool loop within strict step/token budgets & HITL gates. | Coding assistant, SRE investigation agent. |
| **L4** | Autonomous Multi-Agent | Open-ended planning, delegation, and long-horizon execution. | Deep research platform, autonomous QA swarm. |`,
      keyConcepts: [
        'An AI Agent uses an LLM inside a bounded perception-reasoning-action-observation loop to achieve a goal.',
        'Chatbots run single-pass generation; workflows follow code-defined graphs; agents dynamically choose tools and loop length.',
        'Returning recoverable tool exceptions as structured ToolMessage observations enables self-correction instead of crashes.',
        'Every agent loop must enforce explicit termination criteria: no tool_calls, max_steps, max_total_tokens, and wall-clock timeout.',
        'Operate at the lowest level on the Autonomy Spectrum that solves the user problem reliably.',
      ],
      quickRevision: [
        'Five core agent components: Reasoning Engine (LLM), Tools, Memory, Environment Feedback, and Control Harness.',
        'The loop terminates normally when the LLM returns an AIMessage with empty tool_calls.',
        'Wrap tool execution in try/except and return concise error JSON as the ToolMessage so the LLM can fix bad arguments.',
        'Never run an unbounded while True agent loop in production—always enforce step and token budgets.',
        'Prefer L1/L2 workflows over L3/L4 agents when the task steps are predictable.',
      ],
      commonMistakes: [
        'Letting a tool exception crash the entire agent runtime instead of returning an informative error observation.',
        'Giving an agent 30+ overlapping tools in one prompt, causing tool-selection accuracy to collapse.',
        'Treating every LLM app with a single RAG call as an "autonomous agent" and adding unnecessary loop latency.',
        'Omitting token budgets when an agent calls tools that return massive 50KB JSON payloads into the message history.',
      ],
      realWorldApplications: [
        'SRE incident triage agents that query Prometheus, logs, and recent deploy SHAs in a 4-step read-only loop.',
        'IDE coding agents that read files, apply diffs, run pytest, inspect tracebacks as observations, and fix failing tests.',
        'Customer operations agents that check order status, shipping carrier APIs, and policy docs before proposing a resolution.',
      ],
      interviewQuestions: [
        {
          id: 'm14-c1-iq1',
          level: 'Beginner',
          question: 'What is the fundamental architectural difference between an agentic workflow and an autonomous AI agent?',
          directAnswer:
            'In an agentic workflow, application code controls the execution graph and step sequence while calling LLMs at specific nodes; in an autonomous agent, the LLM itself controls the execution loop by dynamically deciding which tools to invoke and when to stop.',
          explanation:
            'Workflows maximize determinism, testability, and latency predictability because transitions are explicit in code. Autonomous agents trade predictability for adaptability—handling novel, multi-step problems where the required sequence of tool calls cannot be enumerated ahead of time.',
          realWorldContext:
            'Invoice extraction pipelines are almost always built as workflows, whereas open-ended codebase debugging tools (like coding assistants) require autonomous observation-action loops.',
          followUps: [
            'How do latency and cost profiles differ between a 3-step workflow and an autonomous agent?',
            'Can you embed a bounded autonomous agent inside a deterministic workflow?',
          ],
          commonMistakes: [
            'Defining an agent merely as "an LLM with a system prompt" without mentioning the dynamic tool-observation loop.',
            'Assuming higher autonomy is always better for production systems.',
          ],
        },
        {
          id: 'm14-c1-iq2',
          level: 'Intermediate',
          question: 'Why should recoverable tool errors (like invalid SQL syntax or missing parameters) be returned as observations rather than raising unhandled exceptions?',
          directAnswer:
            'Returning structured error messages as ToolMessage observations gives the LLM actionable feedback to diagnose its mistake, adjust arguments, and retry in the next loop iteration rather than aborting the user request.',
          explanation:
            'LLMs occasionally guess a column name or pass a malformed date format. If the tool returns `{"error": "Column user_email not found; available columns: [id, email, created_at]"}`, the model immediately fixes the query on step 2. Reserve hard exceptions for unrecoverable infrastructure failures (auth revoked, sandbox compromised) or repeated identical failures.',
          codeExample: `try:
    result = execute_sql(query)
except SqlSyntaxError as e:
    result = json.dumps({"error": str(e), "hint": "Verify column names with list_tables tool."})`,
          codeLanguage: 'python',
          realWorldContext:
            'Text-to-SQL and coding agents improve task completion rates by 25–40% simply by returning crisp schema/compiler errors as tool observations.',
          followUps: [
            'How do you prevent an agent from retrying the exact same failing tool call 5 times in a row?',
            'What errors should NEVER be fed back to the LLM directly (e.g., raw stack traces containing secrets)?',
          ],
          commonMistakes: [
            'Returning raw 500-line Python tracebacks that waste thousands of tokens and leak internal file paths or credentials.',
            'Swallowing fatal security/authorization errors instead of halting execution.',
          ],
        },
        {
          id: 'm14-c1-iq3',
          level: 'Advanced',
          question: 'How do large tool outputs (e.g., a 100KB API JSON response) degrade an agent loop, and how do you mitigate this?',
          directAnswer:
            'Oversized tool outputs rapidly exhaust the context window, inflate per-step input token costs quadratically across subsequent loop turns, and cause "lost in the middle" attention degradation. Mitigate by paginating/filtering inside tools, truncating with explicit overflow notices, or storing raw payloads in an artifact store and returning a compact summary + handle.',
          explanation:
            'Because every turn of an agent loop re-sends the entire message history, a single 25,000-token tool response appended on step 1 is billed again on steps 2, 3, 4, and 5 (125,000+ input tokens!). Well-engineered tools enforce strict output caps (e.g., top 20 rows, selected fields only) and tell the agent how to query deeper if needed.',
          realWorldContext:
            'Production coding and log-analysis agents cap tool outputs at 2–4KB and provide line-range or grep parameters so the LLM pulls only relevant slices.',
          followUps: [
            'Why does agent token cost grow quadratically with loop length if history is not compacted?',
            'How does prompt caching (Anthropic/OpenAI prefix caching) change the cost math of multi-step agent loops?',
          ],
          commonMistakes: [
            'Exposing raw enterprise REST APIs directly as LLM tools without stripping verbose metadata fields.',
            'Silently truncating JSON in the middle without informing the model that results were truncated.',
          ],
        },
        {
          id: 'm14-c1-iq4',
          level: 'Senior',
          question: 'Design the stopping criteria and safety harness for an L3 autonomous agent executing against production developer infrastructure.',
          directAnswer:
            'Enforce a multi-layered harness: (1) hard step, token, dollar, and wall-clock budgets; (2) repeated-action loop detection (hashing tool name + args); (3) read-only vs write tool separation with mandatory HITL approval for mutations; and (4) graceful degradation that synthesizes partial findings instead of throwing a 500 error.',
          explanation:
            'No single guardrail is sufficient. An agent can burn $5 in 3 steps if a tool returns massive context (so max_steps alone fails), or hang for 10 minutes on a slow API (requiring wall-clock deadlines), or oscillate between two read tools (requiring duplicate-call detection). Combining budget enforcement, least-privilege tool scoping, and deterministic HITL gates ensures bounded blast radius and predictable SLAs.',
          realWorldContext:
            'Internal DevOps and SRE agents at scale run read-only diagnostics autonomously (L3) but hard-gate any kubectl apply, feature-flag flip, or DB mutation behind Slack/UI approval.',
          followUps: [
            'How do you defend an L3 agent against indirect prompt injection embedded in tool outputs (e.g., a malicious GitHub issue or web page)?',
            'How would you evaluate agent trajectory efficiency (steps taken vs optimal steps)?',
          ],
          commonMistakes: [
            'Enforcing only max_steps without token or wall-clock limits.',
            'Putting safety rules only in the system prompt instead of enforcing them deterministically in the runtime harness.',
          ],
        },
      ],
      quiz: [
        {
          id: 'm14-c1-q1',
          question: 'In a standard tool-calling agent loop, what signals that the agent has finished normally?',
          options: [
            'The tool returns an empty string',
            'The LLM responds with an assistant message containing NO tool_calls',
            'The loop reaches max_steps',
            'The system prompt is removed from messages',
          ],
          correctIndex: 1,
          explanation:
            'When the model produces a final natural-language (or structured) response with no tool_calls, the loop terminates and returns that answer.',
        },
        {
          id: 'm14-c1-q2',
          question: 'Why does returning a concise JSON error message from a failing tool improve agent reliability?',
          options: [
            'It bypasses API rate limits',
            'It serves as an observation allowing the LLM to correct malformed arguments or pick another tool on the next step',
            'It automatically restarts the Python process',
            'It reduces the LLM temperature to 0',
          ],
          correctIndex: 1,
          explanation:
            'Treating recoverable tool errors as observations closes the feedback loop so the model can self-correct rather than failing immediately.',
        },
        {
          id: 'm14-c1-q3',
          question: 'Why does an uncompacted multi-step agent loop exhibit roughly quadratic input-token growth?',
          options: [
            'LLM providers double prices after step 3',
            'Every subsequent step re-sends the entire growing conversation and tool-observation history as input tokens',
            'Each tool call duplicates the system prompt twice',
            'JSON serialization expands strings exponentially',
          ],
          correctIndex: 1,
          explanation:
            'Because LLMs are stateless, step k sends all messages from steps 1..k-1; summing 1 + 2 + ... + N yields O(N^2) cumulative input tokens.',
        },
      ],
      flashcards: [
        {
          id: 'm14-c1-fc1',
          front: 'What are the 5 core building blocks of an AI Agent?',
          back: 'Reasoning Engine (LLM), Tool Interface, Memory System, Environment Feedback, and Control Loop / Guardrails.',
          tag: 'Fundamentals',
        },
        {
          id: 'm14-c1-fc2',
          front: 'What is the "error-as-observation" principle in agent design?',
          back: 'Catching recoverable tool errors (e.g., bad SQL syntax, missing arg) and returning a concise, actionable error message as a ToolMessage so the LLM can self-correct.',
          tag: 'Tool Calling',
        },
        {
          id: 'm14-c1-fc3',
          front: 'What is the golden rule of the Autonomy Spectrum?',
          back: 'Always operate at the lowest level of autonomy (workflow before single agent, single agent before multi-agent) that solves the problem reliably.',
          tag: 'Architecture',
        },
      ],
    },
    {
      id: 'm14-c2',
      moduleId: 'm14-agents',
      number: '14.2',
      title: 'Agentic Design Patterns',
      subtitle: 'Architecting ReAct, Plan-and-Execute, Reflection, Router, Supervisor, Collaborative, Hierarchical, Debate, and Parallel Agent systems',
      difficulty: 'Advanced',
      estimatedMinutes: 90,
      prerequisites: ['14.1 AI Agent Fundamentals & Execution Loops', '13. LangGraph & Stateful Orchestration'],
      topicsCovered: [
        'Single-Agent Patterns: ReAct, Plan-and-Execute, Reflection & Self-Correction, Router',
        'Multi-Agent Patterns: Supervisor, Collaborative (Swarm/Network), Hierarchical, Multi-Agent Debate, Parallel Fan-Out/Voting',
        'Pattern Selection Matrix: Latency, Cost, Accuracy & Failure Modes',
        'Mermaid Architecture Diagrams for Core Patterns',
        'Runnable Python Implementations (Plan-and-Execute & Parallel Multi-Agent Debate)',
      ],
      content: `## 1. Taxonomy of Agentic Design Patterns

Production agent systems are composed from nine canonical patterns—four single-agent/routing patterns and five multi-agent coordination patterns:

| Pattern | Core Mechanism | Strengths | Primary Trade-off / Risk |
| :--- | :--- | :--- | :--- |
| **1. ReAct** (Reason + Act) | Interleaves thought, tool call, and observation one step at a time. | Simple, adaptable to unexpected tool outputs. | Myopic on long-horizon tasks; high step-by-step latency. |
| **2. Plan-and-Execute** | Planner LLM generates an explicit multi-step plan; cheaper/faster executors run steps; replanner adjusts if needed. | Strong global coherence; separates expensive planning from cheap execution. | Rigid if environment shifts dramatically mid-plan without replanning. |
| **3. Reflection & Self-Correction** | Generator produces output; Critic (LLM or deterministic verifier like compiler/tests) critiques it in a bounded loop. | Dramatically improves code, SQL, and writing quality. | Extra LLM calls per iteration; LLM-only critics can sycophantically approve or nitpick endlessly. |
| **4. Router** | Classifier/Router LLM dispatches input to exactly one specialized pipeline or model tier. | Low latency, low cost, clean domain isolation. | Misclassification sends query to wrong specialist with no recovery unless fallback exists. |
| **5. Supervisor** | Central orchestrator delegates tasks to specialist workers and aggregates results. | Clear auditability, centralized budget control, clean RBAC. | Supervisor becomes a latency bottleneck; extra routing hop per worker call. |
| **6. Collaborative (Network / Swarm)** | Peer agents communicate and hand off directly via shared state or handoff tools. | Natural for multi-domain live chat (e.g., Triage → Billing → Tech). | Harder to trace and bound; risk of circular handoff ping-pong. |
| **7. Hierarchical** | Top-level supervisor delegates to mid-level team supervisors (subgraphs) managing workers. | Scales to 10+ specialists with isolated team prompts and state. | Highest coordination overhead and latency. |
| **8. Multi-Agent Debate** | Independent agents argue competing hypotheses/solutions; a Judge synthesizes or selects the winner. | Reduces blind spots, hallucination, and confirmation bias on high-stakes decisions. | 3x–5x token cost; overkill for routine queries. |
| **9. Parallel Agents (Sectioning / Voting)** | Fan out independent subtasks or run $N$ diverse models concurrently, then aggregate/vote. | Cuts wall-clock latency dramatically; boosts reliability via majority voting. | Rate-limit spikes; aggregation logic must resolve conflicting outputs. |

---

## 2. Visual Blueprints: Single vs Multi-Agent Patterns

### Plan-and-Execute with Dynamic Replanning

\`\`\`mermaid
flowchart TD
    IN["Complex Goal"] --> PLAN["Planner LLM (Frontier Model)"]
    PLAN --> EXEC["Step Executor (Fast Model + Tools)"]
    EXEC --> REPLAN{"Replanner: Goal Met?"}
    REPLAN -->|"More Steps / Adjust Plan"| EXEC
    REPLAN -->|"Complete"| OUT["Final Synthesized Answer"]
\`\`\`

### Multi-Agent Debate & Parallel Consensus

\`\`\`mermaid
flowchart LR
    Q["High-Stakes Architecture Question"] --> A1["Proposer A (Optimize Latency)"]
    Q --> A2["Proposer B (Optimize Consistency)"]
    Q --> A3["Security Devil's Advocate"]
    A1 --> JUDGE["Judge / Synthesizer LLM"]
    A2 --> JUDGE
    A3 --> JUDGE
    JUDGE --> VERDICT["Balanced Decision + Risk Matrix"]
\`\`\`

---

## 3. Code: Plan-and-Execute Pattern (Structured Planner + Executor)

Separating **planning** (using a strong reasoning model once) from **execution** (using a fast model per step) yields better global structure and lower cost than pure ReAct on 5+ step tasks:

\`\`\`python
from typing import Literal, TypedDict
from langchain_openai import ChatOpenAI
from langgraph.graph import StateGraph, START, END
from pydantic import BaseModel, Field

class Plan(BaseModel):
    steps: list[str] = Field(description="Ordered, concrete steps to solve the objective.")

class ReplanDecision(BaseModel):
    action: Literal["continue", "finish"]
    updated_remaining_steps: list[str] = Field(default_factory=list)
    final_answer: str = Field(default="")

class PlanExecState(TypedDict):
    objective: str
    remaining_steps: list[str]
    completed_steps: list[tuple[str, str]]
    final_answer: str
    replans: int

planner_llm = ChatOpenAI(model="gpt-4o", temperature=0.0).with_structured_output(Plan)
executor_llm = ChatOpenAI(model="gpt-4o-mini", temperature=0.0)
replanner_llm = ChatOpenAI(model="gpt-4o-mini", temperature=0.0).with_structured_output(ReplanDecision)

def plan_node(state: PlanExecState) -> dict:
    plan: Plan = planner_llm.invoke(
        f"Create a concise 3-step technical execution plan for: {state['objective']}"
    )
    return {"remaining_steps": plan.steps}

def execute_step_node(state: PlanExecState) -> dict:
    current_step = state["remaining_steps"][0]
    prior = "\\n".join(f"- {s}: {r}" for s, r in state["completed_steps"]) or "None"
    result = executor_llm.invoke(
        f"Objective: {state['objective']}\\nPrior work:\\n{prior}\\n\\nExecute step: {current_step}"
    )
    return {
        "completed_steps": state["completed_steps"] + [(current_step, str(result.content))],
        "remaining_steps": state["remaining_steps"][1:],
    }

def replan_node(state: PlanExecState) -> dict:
    summary = "\\n".join(f"Step: {s}\\nResult: {r}" for s, r in state["completed_steps"])
    decision: ReplanDecision = replanner_llm.invoke(
        f"Objective: {state['objective']}\\nCompleted:\\n{summary}\\n"
        f"Remaining planned steps: {state['remaining_steps']}\\n"
        "Decide whether to finish with a final_answer or continue with updated_remaining_steps."
    )
    if decision.action == "finish" or not decision.updated_remaining_steps or state["replans"] >= 4:
        return {"final_answer": decision.final_answer or summary, "remaining_steps": []}
    return {"remaining_steps": decision.updated_remaining_steps, "replans": state["replans"] + 1}

def route_after_replan(state: PlanExecState) -> Literal["execute_step", "__end__"]:
    return END if state.get("final_answer") or not state["remaining_steps"] else "execute_step"

builder = StateGraph(PlanExecState)
builder.add_node("planner", plan_node)
builder.add_node("execute_step", execute_step_node)
builder.add_node("replanner", replan_node)
builder.add_edge(START, "planner")
builder.add_edge("planner", "execute_step")
builder.add_edge("execute_step", "replanner")
builder.add_conditional_edges("replanner", route_after_replan)

plan_exec_graph = builder.compile()
\`\`\`

---

## 4. Code: Parallel Multi-Agent Debate with Judge Synthesis

Running diverse specialist personas concurrently via \`asyncio.gather\` keeps wall-clock latency close to a single LLM call while surfacing architectural edge cases a single prompt routinely misses:

\`\`\`python
import asyncio
from langchain_core.messages import HumanMessage, SystemMessage
from langchain_openai import ChatOpenAI

llm = ChatOpenAI(model="gpt-4o-mini", temperature=0.3)
judge_llm = ChatOpenAI(model="gpt-4o", temperature=0.0)

PERSONAS = {
    "performance_architect": "Advocate for minimal latency, horizontal scalability, and low operational overhead.",
    "reliability_architect": "Advocate for strong consistency, fault tolerance, idempotency, and disaster recovery.",
    "security_reviewer": "Identify attack surfaces, data leakage risks, prompt injection, and compliance gaps.",
}

async def argue_position(role: str, instruction: str, proposal: str) -> tuple[str, str]:
    resp = await llm.ainvoke([
        SystemMessage(content=f"You are a {role}. {instruction} Respond in 3 concise bullet points."),
        HumanMessage(content=f"Evaluate this system design proposal:\\n{proposal}"),
    ])
    return role, str(resp.content)

async def run_debate(proposal: str) -> str:
    # Fan out all 3 specialist agents concurrently
    positions = await asyncio.gather(
        *(argue_position(role, instr, proposal) for role, instr in PERSONAS.items())
    )
    debate_transcript = "\\n\\n".join(f"### {role}\\n{text}" for role, text in positions)

    verdict = await judge_llm.ainvoke([
        SystemMessage(
            content=(
                "You are a Principal Engineer Judge. Synthesize the competing specialist critiques "
                "into a concrete Go / No-Go recommendation with top 3 mandatory mitigations."
            )
        ),
        HumanMessage(content=f"Proposal: {proposal}\\n\\nSpecialist Critiques:\\n{debate_transcript}"),
    ])
    return str(verdict.content)

if __name__ == "__main__":
    print(asyncio.run(run_debate("Expose raw SQL execution directly to a customer-facing support agent.")))
\`\`\``,
      keyConcepts: [
        'ReAct excels at short adaptive tool loops; Plan-and-Execute excels at long-horizon tasks by decoupling planning from cheap execution.',
        'Reflection loops are far more reliable when grounded in deterministic verifiers (compilers, unit tests, linters) than LLM-only critics.',
        'Router patterns minimize cost and latency by dispatching inputs to specialized pipelines or model tiers.',
        'Multi-Agent Debate surfaces edge cases and reduces bias by pitting competing specialist perspectives before a Judge LLM.',
        'Parallel Agents (sectioning or majority voting) reduce wall-clock latency via concurrent execution.',
      ],
      quickRevision: [
        'ReAct = Thought → Action → Observation loop; simple but can drift on 10+ step goals.',
        'Plan-and-Execute = Frontier Planner → Fast Step Executors → Replanner.',
        'Reflection = Generator ↔ Verifier/Critic with a hard max_revisions cap.',
        'Supervisor = centralized routing & budgets; Collaborative/Swarm = direct peer handoffs; Hierarchical = nested team subgraphs.',
        'Parallel fan-out cuts wall-clock latency to max(branch_latency) instead of sum(branch_latency).',
      ],
      commonMistakes: [
        'Using an LLM-only Reflection critic without grounding it in deterministic checks (tests, schemas, retrieval citations), leading to hallucinated self-praise.',
        'Running Multi-Agent Debate sequentially instead of concurrently with asyncio.gather or LangGraph Send(), tripling latency unnecessarily.',
        'Choosing Plan-and-Execute without a Replanner step, causing the agent to blindly execute stale steps after step 1 fails.',
        'Building a Collaborative Swarm without a shared loop counter, allowing Agent A and Agent B to bounce a ticket back and forth forever.',
      ],
      realWorldApplications: [
        'SWE coding agents combining Plan-and-Execute (file plan) with Reflection (pytest + linter verification loop).',
        'Financial credit/risk underwriting using Parallel Specialist Agents (Fraud, Compliance, Credit) feeding a Judge Synthesizer.',
        'Multi-tier model routers sending simple FAQ queries to GPT-4o-mini/Gemini Flash and complex reasoning queries to frontier models.',
      ],
      interviewQuestions: [
        {
          id: 'm14-c2-iq1',
          level: 'Beginner',
          question: 'When is Plan-and-Execute preferable to a standard ReAct loop?',
          directAnswer:
            'Plan-and-Execute is preferable for multi-step, long-horizon tasks where upfront global decomposition prevents the agent from losing track of the objective and allows using an expensive reasoning model for planning with cheaper, faster models for individual step execution.',
          explanation:
            'ReAct decides only one action ahead, which works well for 2–4 exploratory tool calls but often wanders or forgets sub-goals on 8+ step tasks. Plan-and-Execute creates an explicit checklist first, executes steps cleanly, and invokes a replanner to adapt if an intermediate step uncovers unexpected facts.',
          realWorldContext:
            'Deep research and codebase refactoring agents generate an explicit multi-step plan (often shown to the user for approval) before executing individual searches or file edits.',
          followUps: [
            'What happens if step 2 invalidates the assumptions behind steps 3 and 4?',
            'Can an individual step inside Plan-and-Execute itself be a mini ReAct loop?',
          ],
          commonMistakes: [
            'Treating Plan-and-Execute as strictly static without a Replanner node.',
            'Using Plan-and-Execute for trivial 1-tool queries, adding unnecessary planning latency.',
          ],
        },
        {
          id: 'm14-c2-iq2',
          level: 'Intermediate',
          question: 'Why does Reflection with a deterministic verifier outperform pure LLM-on-LLM Reflection?',
          directAnswer:
            'A deterministic verifier (compiler, SQL EXPLAIN, pytest suite, JSON schema validator) injects ground-truth external signal into the loop, whereas an LLM-only critic shares the same blind spots and can either hallucinate false approval or introduce regressions.',
          explanation:
            'Research on LLM self-correction shows that without external feedback, models often struggle to reliably detect their own subtle reasoning errors and may even flip correct answers to wrong ones when prompted to "double-check". Pairing generation with executable verification turns Reflection into a high-precision convergence loop.',
          codeExample: `# Grounded reflection: run pytest and feed real failure output back to generator
exit_code, stdout = run_pytest_in_sandbox(code_diff)
if exit_code != 0:
    return {"critique": f"Tests failed:\\n{stdout[-1500:]}", "passed": False}`,
          codeLanguage: 'python',
          realWorldContext:
            'Code generation benchmarks (SWE-bench, HumanEval) show massive pass-rate jumps when Reflection is anchored by unit test execution and static type checkers.',
          followUps: [
            'When you lack a deterministic verifier (e.g., creative or policy writing), how do you make an LLM critic more reliable?',
            'How do you prevent a Reflection loop from oscillating between two broken drafts?',
          ],
          commonMistakes: [
            'Using the exact same prompt and model to say "check your work" and expecting reliable error detection.',
            'Omitting a revision cap when a test failure is caused by a missing dependency the agent cannot fix.',
          ],
        },
        {
          id: 'm14-c2-iq3',
          level: 'Advanced',
          question: 'How do you design a Parallel Majority-Voting / Best-of-N pattern so it improves accuracy without blowing up latency or cost?',
          directAnswer:
            'Run $N$ diverse candidates concurrently via asyncio.gather (keeping wall-clock latency near 1x), use a fast/cheap model for candidates (or heterogeneous models across providers), and combine with a lightweight deterministic scorer or single Judge LLM—reserving Best-of-N only for high-value requests routed by a confidence threshold.',
          explanation:
            'Running 3–5 parallel samples at temperature 0.4–0.7 and selecting by majority vote (self-consistency) or a Judge rubric dramatically reduces variance on extraction, classification, and math/logic tasks. To control cost, gate it behind a Router: only trigger Best-of-N when the initial fast pass has low logprob/confidence or touches a high-risk decision.',
          realWorldContext:
            'Medical coding and legal clause extraction pipelines run 3 parallel fast-model passes and escalate to a frontier Judge only when the 3 passes disagree.',
          followUps: [
            'Why is running 3 identical prompts at temperature=0.0 useless for majority voting?',
            'How do you handle rate-limit bursts when fanning out 5 parallel LLM calls per user request?',
          ],
          commonMistakes: [
            'Running Best-of-N sequentially in a `for` loop instead of concurrently.',
            'Using temperature=0.0 across identical models, producing 3 identical copies of the same mistake.',
          ],
        },
        {
          id: 'm14-c2-iq4',
          level: 'Senior',
          question: 'Compare Supervisor, Collaborative (Swarm), and Hierarchical patterns for a multi-department enterprise assistant with 25 tools.',
          directAnswer:
            'A flat Supervisor or single agent will degrade across 25 tools due to prompt bloat and routing ambiguity; a pure Collaborative Swarm risks unpredictable handoff cycles and weak auditability. A Hierarchical architecture—top-level intent router/supervisor delegating to 3–4 domain subgraphs (each owning 5–8 scoped tools and strict RBAC)—gives the best balance of accuracy, security, and team ownership.',
          explanation:
            'Tool-selection accuracy drops noticeably once a single LLM context holds more than ~10–15 tools. Grouping tools into cohesive domain subgraphs (IT, Finance, HR, Legal) keeps every agent prompt sharp, lets each domain team version and test its own subgraph independently, and enforces least-privilege tool access at the subgraph boundary.',
          realWorldContext:
            'Enterprise internal copilots at large tech companies expose a thin global orchestrator that routes to independently owned department subgraphs with separate IAM service accounts.',
          followUps: [
            'What happens when a single user request spans two departments (e.g., onboarding a new hire requires both IT and HR)?',
            'How do you measure and minimize end-to-end latency across hierarchical layers?',
          ],
          commonMistakes: [
            'Dumping all 25 tool schemas into one ReAct agent prompt.',
            'Creating 25 micro-agents (one per tool), causing massive orchestration overhead.',
          ],
        },
      ],
      quiz: [
        {
          id: 'm14-c2-q1',
          question: 'Which agentic design pattern separates upfront multi-step task decomposition from cheaper step-by-step execution?',
          options: [
            'Router',
            'Plan-and-Execute',
            'Multi-Agent Debate',
            'Single-turn RAG',
          ],
          correctIndex: 1,
          explanation:
            'Plan-and-Execute uses a Planner to generate an explicit plan, Executors to carry out individual steps, and a Replanner to update or finish.',
        },
        {
          id: 'm14-c2-q2',
          question: 'What makes a Reflection loop significantly more reliable in software engineering and SQL tasks?',
          options: [
            'Increasing the LLM temperature to 1.2',
            'Grounding the critique in deterministic external verifiers such as unit tests, linters, or SQL EXPLAIN',
            'Removing the system prompt on iteration 2',
            'Running the generator 10 times without showing prior errors',
          ],
          correctIndex: 1,
          explanation:
            'Deterministic verifiers supply objective error signals that eliminate LLM self-correction blind spots.',
        },
        {
          id: 'm14-c2-q3',
          question: 'What is the primary purpose of the Multi-Agent Debate pattern?',
          options: [
            'To minimize token spend on simple FAQ queries',
            'To surface blind spots and reduce bias on high-stakes decisions by having specialist agents argue competing viewpoints before a Judge',
            'To replace vector databases in RAG',
            'To stream tokens faster than a single LLM call',
          ],
          correctIndex: 1,
          explanation:
            'Multi-Agent Debate trades higher token cost for deeper analysis and reduced confirmation bias on critical decisions.',
        },
      ],
      flashcards: [
        {
          id: 'm14-c2-fc1',
          front: 'How does the Router pattern reduce both latency and cost?',
          back: 'A fast classifier dispatches each request to a single specialized pipeline or right-sized model tier instead of running heavy general-purpose agents on every query.',
          tag: 'Patterns',
        },
        {
          id: 'm14-c2-fc2',
          front: 'What is the main failure mode of a Collaborative (Swarm) multi-agent pattern?',
          back: 'Circular handoff ping-pong between peer agents and harder-to-audit trajectories if shared step budgets are not strictly enforced.',
          tag: 'Multi-Agent',
        },
        {
          id: 'm14-c2-fc3',
          front: 'Why should Parallel Agents use asyncio.gather or LangGraph Send() rather than sequential loops?',
          back: 'Concurrent execution reduces wall-clock latency from the sum of all branch latencies to roughly the single slowest branch.',
          tag: 'Performance',
        },
      ],
    },
    {
      id: 'm14-c3',
      moduleId: 'm14-agents',
      number: '14.3',
      title: 'Multi-Agent Production Systems & Frameworks',
      subtitle: 'Engineering communication protocols, shared state, RBAC tool control, loop/budget guardrails, failure recovery, and choosing between LangGraph, CrewAI, AutoGen, and OpenAI Agents SDK',
      difficulty: 'Expert',
      estimatedMinutes: 85,
      prerequisites: ['14.1 AI Agent Fundamentals & Execution Loops', '14.2 Agentic Design Patterns', '13. LangGraph & Stateful Orchestration'],
      topicsCovered: [
        'Agent Communication, Shared State & Memory Architectures (Working, Episodic, Semantic, Procedural)',
        'Role Definition, Task Delegation Contracts & Scoped Context',
        'Tool Access Control (RBAC), Sandboxing & Prompt Injection Defense',
        'Infinite-Loop Prevention, Token/Step/Cost Budgets & Circuit Breakers',
        'Failure Recovery, Idempotency & Human-in-the-Loop Approval Gates',
        'Framework Architectural Comparison: LangGraph vs CrewAI vs AutoGen vs OpenAI Agents SDK',
      ],
      content: `## 1. Production Multi-Agent Infrastructure Pillars

Moving a multi-agent prototype from a notebook to 99.9% production SLA requires treating agents as **distributed systems with non-deterministic workers**:

### A. Communication & Shared State
- **Shared Typed State (Blackboard Pattern)**: Agents read and write structured artifacts (\`research_notes\`, \`sql_query\`, \`approved\`) to a central state store with explicit reducers (used by LangGraph). Prevents unstructured chat bloat.
- **Typed Delegation Contracts**: When Agent A delegates to Agent B, pass a Pydantic task contract (\`objective\`, \`constraints\`, \`allowed_tools\`, \`expected_output_schema\`) rather than vague prose.

### B. Four-Layer Agent Memory Architecture

| Memory Type | Scope | Storage Backend | Example |
| :--- | :--- | :--- | :--- |
| **Working Memory** | Current run / thread | LLM Context Window + Checkpointer | Active messages, scratchpad, current draft. |
| **Semantic Memory** | Cross-thread facts | Vector DB + Knowledge Graph | "User's org runs PostgreSQL 16 on AWS RDS." |
| **Episodic Memory** | Past trajectories | Indexed Trace / Episode Store | Successful past incident resolutions used as few-shot examples. |
| **Procedural Memory** | Rules & skills | Versioned Prompt / Policy Registry | Updated SOP instructions refined from human feedback. |

### C. Tool Access Control (RBAC) & Security

Never trust an LLM prompt to enforce authorization. Enforce **least-privilege RBAC in code**:
1. **Per-Agent Tool Allowlists**: A \`Researcher\` only receives read-only search tools; only an \`Executor\` behind an approval gate receives write tools.
2. **Server-Injected Identity**: Inject \`user_id\`, \`tenant_id\`, and \`role\` via trusted runtime context (never as LLM-generated tool arguments, which are trivially spoofed by prompt injection).
3. **Execution Sandboxing**: Run code-interpreter or shell tools inside ephemeral microVMs/containers (E2B, Modal, gVisor) with no egress to internal metadata IPs (\`169.254.169.254\`).

---

## 2. Guardrails: Loop Prevention, Budgets & Failure Recovery

\`\`\`mermaid
flowchart TD
    REQ["Incoming Agent Request"] --> PRE["Pre-Flight Checks: Auth + Tenant Quota + Input Guardrail"]
    PRE --> RUN["Agent Runtime Loop"]
    RUN --> CHK{"Runtime Guardrails"}
    CHK -->|"step > max_steps OR cost > max_usd"| STOP["Graceful Degradation (Return Best Partial Result)"]
    CHK -->|"Duplicate (tool, args) hash >= 2"| BREAK["Inject Loop-Breaker Hint or Escalate"]
    CHK -->|"Write / High-Risk Tool"| HITL["Pause via interrupt() for Human Approval"]
    CHK -->|"All Checks Pass"| EXEC["Execute Idempotent Tool + Checkpoint State"]
    EXEC --> RUN
\`\`\`

### Production Guardrail Harness (Loop Detection + Cost Budget + RBAC)

\`\`\`python
import hashlib
import json
from dataclasses import dataclass, field

class GuardrailViolation(Exception):
    pass

@dataclass
class ProductionAgentGuard:
    role: str
    allowed_tools: set[str]
    max_steps: int = 10
    max_cost_usd: float = 0.25
    max_duplicate_calls: int = 2
    steps: int = 0
    cost_usd: float = 0.0
    _call_counts: dict[str, int] = field(default_factory=dict)

    def record_llm_usage(self, input_tokens: int, output_tokens: int, in_per_1m: float = 0.15, out_per_1m: float = 0.60) -> None:
        self.steps += 1
        self.cost_usd += (input_tokens * in_per_1m + output_tokens * out_per_1m) / 1_000_000
        if self.steps > self.max_steps:
            raise GuardrailViolation(f"Step budget exceeded ({self.steps}/{self.max_steps}).")
        if self.cost_usd > self.max_cost_usd:
            raise GuardrailViolation(f"Cost budget exceeded (\${self.cost_usd:.4f}/\${self.max_cost_usd:.2f}).")

    def authorize_and_check_loop(self, tool_name: str, args: dict) -> None:
        # 1. Deterministic RBAC check
        if tool_name not in self.allowed_tools:
            raise GuardrailViolation(f"Role '{self.role}' is not authorized to call tool '{tool_name}'.")

        # 2. Infinite-loop duplicate tool-call detector
        sig = hashlib.sha256(f"{tool_name}:{json.dumps(args, sort_keys=True)}".encode()).hexdigest()
        self._call_counts[sig] = self._call_counts.get(sig, 0) + 1
        if self._call_counts[sig] > self.max_duplicate_calls:
            raise GuardrailViolation(
                f"Loop detected: tool '{tool_name}' called >{self.max_duplicate_calls} times with identical args."
            )
\`\`\`

### Failure Recovery & Idempotency
- **Checkpointing**: Persist state after every node/step so crashes resume without repeating earlier steps.
- **Idempotency Keys**: Pass a deterministic \`idempotency_key = f"{thread_id}:{step_id}:{tool_call_id}"\` to every mutating external API (payments, ticket creation, emails) so retries never create duplicate side effects.
- **Dead-Letter Escalation**: When an automated workflow exhausts retries or trips a guardrail, serialize the trace and route it to a human queue instead of silently failing.

---

## 3. Architectural Comparison of Multi-Agent Frameworks

Choosing a framework depends on how much **control**, **durability**, and **abstraction** your production architecture demands:

| Dimension | LangGraph | CrewAI | AutoGen (v0.4+ / AG2) | OpenAI Agents SDK |
| :--- | :--- | :--- | :--- | :--- |
| **Core Abstraction** | Explicit cyclic \`StateGraph\` (nodes, edges, reducers, Pregel super-steps). | Role-based \`Agent\`, \`Task\`, \`Crew\` (plus \`Flows\` for deterministic control). | Asynchronous event-driven actor messaging (\`autogen-core\`, \`AgentChat\`). | Lightweight \`Agent\`, \`Handoff\`, \`Tool\`, \`Guardrail\` primitives. |
| **Control vs Autonomy** | Maximum low-level control over every edge, state mutation, and prompt. | High-level role/backstory abstraction; fast prototyping, less transparent internals. | Flexible conversational & event-driven multi-agent messaging. | Clean, minimal Python loop with explicit handoffs and input/output guardrails. |
| **Persistence & HITL** | First-class \`PostgresSaver\`, \`interrupt()\`, time-travel checkpointing. | Built-in memory & human-input flags; \`Flows\` adds state persistence. | State save/load and async human proxy agents. | Session hooks & built-in tracing; bring your own durable workflow engine for long-lived pauses. |
| **Model Portability** | Model-agnostic via \`langchain-core\` or raw SDKs inside nodes. | Model-agnostic via LiteLLM. | Model-agnostic via model client adapters. | OpenAI-first (Responses API), extensible via LiteLLM / custom model providers. |
| **Best Production Fit** | Complex, durable, mission-critical workflows requiring strict state control, HITL, and auditability. | Rapid business-process prototypes with clear role/task decompositions. | Event-driven research, code execution, and conversational multi-agent simulations. | Clean, low-overhead agent services and voice/realtime/OpenAI-native apps. |

**Engineering Takeaway**: Frameworks evolve rapidly, but the underlying patterns—**typed state, scoped context, deterministic RBAC, idempotent tools, bounded loops, and observability**—are permanent. Keep business logic and tools in plain, framework-agnostic Python modules so your orchestration layer remains replaceable.`,
      keyConcepts: [
        'Treat multi-agent systems as distributed systems with non-deterministic workers: enforce typed contracts, idempotency, and checkpointing.',
        'Enforce RBAC tool allowlists and server-injected tenant/user identity in code—never rely on prompts for security.',
        'Combine step budgets, dollar-cost budgets, wall-clock timeouts, and duplicate tool-call hash detection to eliminate infinite loops.',
        'Use deterministic idempotency keys on all mutating tools so crash recoveries and retries never double-execute side effects.',
        'Select frameworks by architectural fit: LangGraph for durable stateful control, CrewAI for role-based rapid workflows, AutoGen for async event-driven actors, OpenAI Agents SDK for minimal handoff loops.',
      ],
      quickRevision: [
        'Four memory layers: Working (context/checkpoint), Semantic (facts/vectors), Episodic (past trajectories), Procedural (SOPs/prompts).',
        'Never accept tenant_id or user_role from LLM tool arguments; inject them from trusted server runtime context.',
        'Hash (tool_name, sorted_args) to detect and break identical-call infinite loops deterministically.',
        'Pass idempotency_key = f"{thread_id}:{step}:{tool_call_id}" to mutating APIs.',
        'Keep tools and domain logic in plain Python so you are never locked into one agent framework.',
      ],
      commonMistakes: [
        'Relying on system prompt instructions ("never access another user’s data") instead of deterministic RBAC and tenant filtering in tool code.',
        'Deploying multi-agent systems without a dollar-cost circuit breaker, allowing a stuck loop to rack up hundreds of dollars overnight.',
        'Letting a code-execution agent run subprocess.run() directly on the host container instead of an isolated sandbox.',
        'Tightly coupling core business logic inside framework-specific decorators, making migrations or unit testing painful.',
      ],
      realWorldApplications: [
        'Fintech operations platforms combining LangGraph Postgres checkpointing, Stripe idempotency keys, and mandatory manager HITL gates.',
        'Enterprise security-hardened coding agents running tool execution in ephemeral Firecracker/E2B microVMs with strict egress rules.',
        'Multi-tenant SaaS AI platforms enforcing per-request cost budgets, loop detectors, and OpenTelemetry trace attribution across agent teams.',
      ],
      interviewQuestions: [
        {
          id: 'm14-c3-iq1',
          level: 'Beginner',
          question: 'Why must tool access control (RBAC) be enforced in application code rather than in the agent’s system prompt?',
          directAnswer:
            'System prompts are soft, probabilistic instructions that can be overridden by user jailbreaks or indirect prompt injection from retrieved documents/tool outputs, whereas code-level RBAC is a hard deterministic security boundary.',
          explanation:
            'If a read-only research agent has a `delete_database_row` tool bound to it and relies only on the prompt "do not delete anything", a malicious web page or support ticket containing prompt injection can trick the LLM into invoking it. Only bind tools the agent role is authorized to use, and re-verify permissions inside every tool handler using server-authenticated context.',
          realWorldContext:
            'OWASP Top 10 for LLM Applications ranks Excessive Agency (LLM06) and Prompt Injection (LLM01) as the top causes of real-world agent security incidents.',
          followUps: [
            'What is indirect prompt injection, and how does it attack tool-calling agents?',
            'Why should `user_id` and `tenant_id` never be exposed as LLM tool parameters?',
          ],
          commonMistakes: [
            'Binding all tools to all agents and trusting prompt instructions to restrict dangerous ones.',
            'Letting the LLM pass `user_id` as a tool argument instead of injecting it from the verified JWT session.',
          ],
        },
        {
          id: 'm14-c3-iq2',
          level: 'Intermediate',
          question: 'How do you prevent infinite loops in a multi-agent system beyond setting a simple max_steps limit?',
          directAnswer:
            'Combine four mechanisms: (1) duplicate tool-call detection by hashing (tool_name, canonical_args); (2) semantic/handoff cycle limits (e.g., max 2 handoffs between the same pair of agents); (3) hard token and dollar-cost budgets; and (4) wall-clock timeouts with graceful degradation.',
          explanation:
            'A high `max_steps=25` still wastes 20+ LLM calls if an agent gets stuck calling the same failing search query on step 3. Detecting duplicate `(tool_name, args)` signatures immediately breaks the loop on step 4—either injecting a hint ("you already tried this exact query; try a different strategy or conclude") or escalating to a human.',
          codeExample: `sig = hashlib.sha256(f"{tool}:{json.dumps(args, sort_keys=True)}".encode()).hexdigest()
if call_counts[sig] >= 2:
    return {"error": "Duplicate tool call blocked. Choose a different approach or finalize."}`,
          codeLanguage: 'python',
          realWorldContext:
            'Production agent platforms cut wasted loop spend by >80% by adding duplicate tool-call detection alongside cost budgets.',
          followUps: [
            'How do you detect a loop where the agent slightly paraphrases arguments on each retry?',
            'What should the system return to the user when a budget or loop guardrail triggers?',
          ],
          commonMistakes: [
            'Only catching loops with a generic timeout, leaving the user with a 504 Gateway Timeout and zero partial results.',
            'Ignoring cross-agent ping-pong where Agent A and Agent B each stay under their local step limit.',
          ],
        },
        {
          id: 'm14-c3-iq3',
          level: 'Advanced',
          question: 'How do you guarantee exactly-once (or effectively-once) side effects when a stateful multi-agent workflow crashes mid-tool-execution and retries?',
          directAnswer:
            'Combine durable step checkpointing with deterministic idempotency keys (`thread_id:step_id:tool_call_id`) passed to all external mutating APIs, and isolate each mutating action in its own dedicated node.',
          explanation:
            'If a worker pod dies *after* calling Stripe’s refund API but *before* writing the checkpoint to Postgres, resuming from the last checkpoint will re-execute the refund node. Without an idempotency key, the customer is refunded twice. With a deterministic idempotency key derived from `(thread_id, step_id, tool_call_id)`, Stripe recognizes the retry and returns the original result safely.',
          codeExample: `def issue_refund(order_id: str, amount: float, thread_id: str, tool_call_id: str):
    idempotency_key = f"refund:{thread_id}:{tool_call_id}"
    return stripe.Refund.create(
        payment_intent=order_id,
        amount=int(amount * 100),
        idempotency_key=idempotency_key,
    )`,
          codeLanguage: 'python',
          realWorldContext:
            'Distributed workflow engines (Temporal, LangGraph + PostgresSaver) rely on idempotent tool handlers for all financial, ticketing, and notification mutations.',
          followUps: [
            'What if a legacy downstream API does not natively support idempotency keys?',
            'How do you handle partial failures when an agent must mutate two separate systems (Saga / compensating actions)?',
          ],
          commonMistakes: [
            'Generating a fresh `uuid.uuid4()` inside the tool on every retry, which defeats idempotency.',
            'Assuming checkpointers alone guarantee exactly-once external side effects.',
          ],
        },
        {
          id: 'm14-c3-iq4',
          level: 'Senior',
          question: 'How would you choose between LangGraph, CrewAI, AutoGen, and the OpenAI Agents SDK for a regulated enterprise multi-agent platform?',
          directAnswer:
            'Choose LangGraph when you need explicit cyclic state control, Postgres-backed durable checkpointing, time-travel auditability, and first-class human-in-the-loop interrupts; choose OpenAI Agents SDK for minimal, low-overhead handoff loops on OpenAI models; choose CrewAI for rapid role/task business prototypes; and choose AutoGen when modeling asynchronous event-driven actor networks.',
          explanation:
            'In regulated industries (finance, healthcare, legal), auditors require deterministic state transitions, exact replayability of every decision, strict RBAC boundaries, and multi-day durable approval pauses. LangGraph’s explicit `StateGraph` + `PostgresSaver` + `interrupt()` maps directly to those requirements. Regardless of framework choice, isolate domain tools, schemas, and evaluation harnesses in framework-independent Python packages to preserve long-term architectural optionality.',
          realWorldContext:
            'Enterprise AI platform teams frequently standardize on LangGraph (or Temporal + raw SDKs) for production durable workflows, while using lighter SDKs for stateless conversational copilots.',
          followUps: [
            'When would you pair a general durable execution engine like Temporal with raw LLM SDKs instead of an agent framework?',
            'What core metrics (SLIs) would you put on the production dashboard for a multi-agent platform?',
          ],
          commonMistakes: [
            'Picking a framework purely by GitHub stars or demo speed without evaluating durability, HITL pause/resume, and observability.',
            'Coupling database models and business logic directly to framework-specific classes.',
          ],
        },
      ],
      quiz: [
        {
          id: 'm14-c3-q1',
          question: 'Why should an agent’s mutating external tool calls include a deterministic idempotency key derived from thread_id and tool_call_id?',
          options: [
            'To make the LLM generate shorter responses',
            'To ensure crash recovery or network retries do not execute duplicate side effects (such as double-charging or double-sending)',
            'To bypass OAuth authentication',
            'To compress checkpoints in Postgres',
          ],
          correctIndex: 1,
          explanation:
            'If a crash happens after an external API succeeds but before checkpoint persistence, a deterministic idempotency key ensures the retry is safely deduplicated.',
        },
        {
          id: 'm14-c3-q2',
          question: 'In a four-layer agent memory architecture, what is Episodic Memory?',
          options: [
            'The current LLM context window',
            'Records of past task trajectories and resolutions retrieved to guide similar future problems',
            'Hardcoded JSON schemas for tool arguments',
            'Temporary RAM variables inside a Python function',
          ],
          correctIndex: 1,
          explanation:
            'Episodic memory stores past experiences/trajectories (what worked or failed previously) so the agent can learn from prior runs.',
        },
        {
          id: 'm14-c3-q3',
          question: 'Which framework is best known for explicit Pregel-inspired StateGraphs with built-in durable checkpointing, time-travel, and interrupt() HITL?',
          options: [
            'LangGraph',
            'FAISS',
            'Pydantic',
            'Pytest',
          ],
          correctIndex: 0,
          explanation:
            'LangGraph models workflows as explicit cyclic StateGraphs with durable checkpointers, time-travel state history, and native interrupt()/Command resume.',
        },
      ],
      flashcards: [
        {
          id: 'm14-c3-fc1',
          front: 'What is the Blackboard Pattern in multi-agent systems?',
          back: 'Agents coordinate by reading and writing structured artifacts to a shared typed State store with explicit reducers rather than passing unstructured chat transcripts.',
          tag: 'Architecture',
        },
        {
          id: 'm14-c3-fc2',
          front: 'Why should you NEVER pass tenant_id or user_role as LLM tool arguments?',
          back: 'Prompt injection can trick the LLM into spoofing another tenant_id; always inject verified identity from server-side runtime context.',
          tag: 'Security',
        },
        {
          id: 'm14-c3-fc3',
          front: 'What four guardrails form a complete production loop/budget defense?',
          back: 'Max steps, max token/dollar cost budget, wall-clock timeout, and duplicate (tool_name, args) hash detection.',
          tag: 'Production',
        },
      ],
    },
  ],
};
