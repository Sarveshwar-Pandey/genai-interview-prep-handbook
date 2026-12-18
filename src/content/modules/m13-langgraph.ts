import type { Module } from '../../types/curriculum';

export const module13Langgraph: Module = {
  id: 'm13-langgraph',
  number: 13,
  slug: 'langgraph-orchestration',
  title: 'LangGraph & Stateful Orchestration',
  shortTitle: 'LangGraph',
  description:
    'Design cyclic, durable, and controllable AI workflows with LangGraph: StateGraph, reducers, conditional routing, Postgres checkpointing, human-in-the-loop interrupts, Send API fan-out/fan-in, and multi-agent architectures.',
  phase: 'Agentic & Production AI',
  difficulty: 'Advanced',
  estimatedHours: 8,
  prerequisites: ['12. LangChain Framework & LCEL', 'Python Typing & Asyncio', 'Graph Data Structures'],
  chapters: [
    {
      id: 'm13-c1',
      moduleId: 'm13-langgraph',
      number: '13.1',
      title: 'LangGraph Core: StateGraph, Nodes, Edges & Reducers',
      subtitle: 'Modeling cyclic agent runtimes as explicit Pregel-inspired state machines with typed schemas, reducers, and conditional routing',
      difficulty: 'Intermediate',
      estimatedMinutes: 80,
      prerequisites: ['12.1 LangChain Architecture, Models, Prompts & LCEL', '12.2 Document Loaders, Retrievers, Memory & Tool Calling'],
      topicsCovered: [
        'Why LangGraph Over Linear Chains & DAGs (Cycles, Statefulness, Controllability)',
        'State Schemas with TypedDict vs Pydantic BaseModel',
        'Reducers: Default Overwrite, operator.add, add_messages & Custom Reducers',
        'Nodes, START/END Sentinels & Super-Step Execution (Pregel Model)',
        'Conditional Edges, Routing Functions & Command(goto=...)',
        'Cyclic Workflows & recursion_limit Guardrails',
      ],
      content: `## 1. Why LangGraph Over Linear Chains?

LCEL pipelines are **Directed Acyclic Graphs (DAGs)**: data flows forward from A → B → C and terminates. Real-world agentic applications rarely work in a single pass—they must **loop**, **reflect**, **retry tool calls**, **branch dynamically**, and **pause for human approval**.

| Dimension | LCEL Chain (DAG) | Legacy \`AgentExecutor\` | LangGraph (\`StateGraph\`) |
| :--- | :--- | :--- | :--- |
| **Control Flow** | Strictly acyclic (forward-only). | Hardcoded \`while\` loop hidden inside framework internals. | Explicit cyclic graph with full developer control over every transition. |
| **State Management** | Implicit dict/string passed step-to-step. | Fragile \`intermediate_steps\` scratchpad. | First-class typed State schema with deterministic per-field reducers. |
| **Persistence & Replay** | None built-in. | None built-in. | Built-in checkpointing per super-step (Postgres, Redis, SQLite) with time-travel. |
| **Human-in-the-Loop** | Not natively supported. | Hacky blocking callbacks. | First-class \`interrupt()\` that suspends execution and resumes hours/days later. |

LangGraph executes graphs in discrete **super-steps** inspired by Google's Pregel system:
1. All active nodes in the current super-step run (in parallel if multiple nodes are scheduled).
2. Each node returns a **partial state update** (only the keys it modifies).
3. LangGraph applies each field's **reducer** to merge updates into the central state and writes a checkpoint.
4. Outgoing edges determine which nodes activate in the next super-step, until reaching \`END\`.

---

## 2. State Schemas & Reducers

A \`StateGraph\` is parameterized by a State schema—typically a Python \`TypedDict\` (fast, zero validation overhead) or a Pydantic \`BaseModel\` (runtime validation at node boundaries).

By default, returning \`{"count": 5}\` **overwrites** the \`count\` key. To **accumulate** values across loop iterations or parallel branches, attach a **reducer function** via \`typing.Annotated\`:

- \`Annotated[list[str], operator.add]\`: Concatenates new list items onto existing ones.
- \`Annotated[list[AnyMessage], add_messages]\`: Smart message reducer that appends new messages, **updates** existing messages in-place if they share the same \`id\`, and supports \`RemoveMessage(id=...)\` for pruning history.
- **Custom Reducer**: Any \`(current_val, new_val) -> merged_val\` function (e.g., deduplicating URLs or keeping the highest confidence score).

---

## 3. Cyclic Reflection Graph: Architecture & Code

Below is a production-style cyclic workflow that drafts SQL or code, validates it with a deterministic/LLM critic, and loops back to revise until passing or hitting a strict iteration cap:

\`\`\`mermaid
flowchart TD
    START(("START")) --> GEN["generate_answer"]
    GEN --> CRIT["critique_answer"]
    CRIT -->|"needs_revision == True & attempts < 3"| GEN
    CRIT -->|"approved OR attempts >= 3"| END(("END"))
\`\`\`

\`\`\`python
import operator
from typing import Annotated, Literal, TypedDict
from langchain_core.messages import AnyMessage, HumanMessage, SystemMessage
from langchain_openai import ChatOpenAI
from langgraph.graph import StateGraph, START, END
from langgraph.graph.message import add_messages
from pydantic import BaseModel, Field

# 1. Define explicit typed State with reducers
class ReflectionState(TypedDict):
    messages: Annotated[list[AnyMessage], add_messages]
    draft: str
    critiques: Annotated[list[str], operator.add]
    attempts: int
    approved: bool

class CritiqueVerdict(BaseModel):
    approved: bool = Field(description="True only if technically accurate, complete, and concise.")
    feedback: str = Field(description="Specific defects to fix if not approved.")

llm = ChatOpenAI(model="gpt-4o-mini", temperature=0.2)
critic_llm = ChatOpenAI(model="gpt-4o-mini", temperature=0.0).with_structured_output(CritiqueVerdict)

# 2. Define Nodes (pure functions taking State -> partial State dict)
def generate_answer(state: ReflectionState) -> dict:
    feedback_block = ""
    if state.get("critiques"):
        feedback_block = f"\\n\\nAddress this critique from the previous draft:\\n{state['critiques'][-1]}"

    prompt = [
        SystemMessage(content=f"You are a principal distributed systems engineer.{feedback_block}"),
        *state["messages"],
    ]
    response = llm.invoke(prompt)
    return {
        "draft": response.content,
        "attempts": state.get("attempts", 0) + 1,
    }

def critique_answer(state: ReflectionState) -> dict:
    verdict: CritiqueVerdict = critic_llm.invoke([
        SystemMessage(content="Review the draft for technical accuracy, edge cases, and clarity."),
        HumanMessage(content=f"Draft to review:\\n{state['draft']}"),
    ])
    return {
        "approved": verdict.approved,
        "critiques": [verdict.feedback],
    }

# 3. Conditional Router Function
def route_after_critique(state: ReflectionState) -> Literal["generate_answer", "__end__"]:
    if state["approved"] or state["attempts"] >= 3:
        return END
    return "generate_answer"

# 4. Assemble and compile StateGraph
builder = StateGraph(ReflectionState)
builder.add_node("generate_answer", generate_answer)
builder.add_node("critique_answer", critique_answer)

builder.add_edge(START, "generate_answer")
builder.add_edge("generate_answer", "critique_answer")
builder.add_conditional_edges("critique_answer", route_after_critique)

graph = builder.compile()

# 5. Execute with hard recursion_limit safety net
result = graph.invoke(
    {
        "messages": [HumanMessage(content="Explain Raft leader election and split-vote mitigation.")],
        "draft": "",
        "critiques": [],
        "attempts": 0,
        "approved": False,
    },
    config={"recursion_limit": 10},
)
print(f"Finished in {result['attempts']} attempt(s). Approved={result['approved']}")
print(result["draft"])
\`\`\`

---

## 4. Routing with \`Command\` vs Conditional Edges

LangGraph supports two routing mechanisms:

| Mechanism | How It Works | Best Used For |
| :--- | :--- | :--- |
| \`add_conditional_edges(src, router_fn)\` | Separates state updates (inside nodes) from routing logic (inside a pure router function). | Clean static graph visualization and strict separation of concerns. |
| \`return Command(update={...}, goto="next_node")\` | A node returns both its state update and the next destination node in one object. | Multi-agent handoffs and dynamic routing where the node itself decides who runs next. |

> **Critical Guardrail**: Every cyclic graph MUST enforce **both** a domain-level loop counter (e.g., \`attempts >= 3\`) *and* LangGraph's runtime \`config={"recursion_limit": 25}\`. If a graph exceeds \`recursion_limit\`, LangGraph raises \`GraphRecursionError\` instead of burning infinite LLM tokens.`,
      keyConcepts: [
        'LangGraph models agentic workflows as explicit cyclic StateGraphs executed in Pregel super-steps.',
        'Nodes return partial state dicts; Annotated reducers (operator.add, add_messages, custom) deterministically merge updates.',
        'add_messages supports append, ID-based in-place update, and RemoveMessage deletion.',
        'Conditional edges and Command(update=..., goto=...) enable dynamic branching and cyclic refinement loops.',
        'Always pair domain-level iteration limits with LangGraph recursion_limit to prevent runaway loops.',
      ],
      quickRevision: [
        'START and END are sentinel constants defining graph entry and exit points.',
        'Without a reducer annotation, returning a key from a node overwrites the previous value.',
        'Use add_messages instead of operator.add for conversation lists so messages can be updated or removed by ID.',
        'TypedDict is the standard high-performance State schema; use Pydantic BaseModel when runtime validation is needed.',
        'GraphRecursionError triggers automatically if super-steps exceed config["recursion_limit"].',
      ],
      commonMistakes: [
        'Returning the entire mutated state dict from a node instead of only the changed keys (causes duplicate appends with operator.add!).',
        'Using operator.add for messages instead of add_messages, losing ID-based deduplication and RemoveMessage support.',
        'Building a cycle with no explicit attempt counter, relying solely on default recursion_limit=25 and crashing with an unhandled exception.',
        'Mutating state lists in-place (state["items"].append(x)) instead of returning a new list update dict.',
      ],
      realWorldApplications: [
        'Self-correcting Text-to-SQL agents that execute queries against a read replica, catch syntax/schema errors, and loop back to fix SQL.',
        'Automated code-generation & unit-test repair loops that run pytest in a sandbox and iterate until all tests pass.',
        'Adaptive RAG pipelines (CRAG / Self-RAG) that grade retrieved documents and loop back to rewrite queries or fall back to web search.',
      ],
      interviewQuestions: [
        {
          id: 'm13-c1-iq1',
          level: 'Beginner',
          question: 'Why does LangGraph use reducers like operator.add or add_messages on State fields?',
          directAnswer:
            'By default, a node returning a key overwrites that key in State. Reducers define how partial state updates from sequential iterations or parallel branches are merged without overwriting prior data.',
          explanation:
            'In a Pregel super-step, two parallel nodes might both write to a `findings` list. Without a reducer, LangGraph raises an InvalidUpdateError because two nodes tried to overwrite the same scalar key simultaneously. Annotating `findings: Annotated[list[str], operator.add]` tells LangGraph to concatenate updates deterministically.',
          codeExample: `import operator
from typing import Annotated, TypedDict

class ResearchState(TypedDict):
    findings: Annotated[list[str], operator.add]`,
          codeLanguage: 'python',
          realWorldContext:
            'Parallel map-reduce research graphs rely on list reducers to safely collect outputs from 5+ concurrent search workers.',
          followUps: [
            'What happens if two parallel nodes update a state key that has NO reducer?',
            'What extra capabilities does add_messages provide over operator.add?',
          ],
          commonMistakes: [
            'Returning `{"findings": state["findings"] + [new_item]}` when `operator.add` is active, which exponentially duplicates the list every step.',
            'Mutating `state["findings"].append(new_item)` in-place instead of returning `{"findings": [new_item]}`.',
          ],
        },
        {
          id: 'm13-c1-iq2',
          level: 'Intermediate',
          question: 'What happens if a node returns the entire state dictionary when one of its fields uses operator.add?',
          directAnswer:
            'Every existing element in that field gets concatenated onto itself on every step, causing exponential duplication of the list.',
          explanation:
            'Because LangGraph passes `(existing_state[k], node_return[k])` into the reducer function `operator.add`, returning the full `state["critiques"]` causes `existing + existing`. Nodes must only return the delta (e.g., `{"critiques": [new_critique]}`).',
          codeExample: `# WRONG: duplicates all previous critiques
# return {**state, "critiques": state["critiques"] + [feedback]}

# RIGHT: return only the incremental update
def critique_node(state):
    return {"critiques": [feedback]}`,
          codeLanguage: 'python',
          realWorldContext:
            'This is one of the most frequent bugs when developers first migrate from LCEL dict-passing functions to LangGraph nodes, rapidly blowing up prompt token counts.',
          followUps: [
            'How does add_messages avoid duplicating messages if you accidentally return an existing message with the same ID?',
            'How would you write a custom reducer that deduplicates strings while preserving order?',
          ],
          commonMistakes: [
            'Writing `return {**state, "key": value}` out of habit from Redux or LCEL.',
            'Forgetting to initialize list fields when invoking the graph for the first time.',
          ],
        },
        {
          id: 'm13-c1-iq3',
          level: 'Advanced',
          question: 'How does add_messages handle message updates and pruning in long-running conversations?',
          directAnswer:
            'add_messages tracks messages by their unique `id` field: returning a message with an existing ID overwrites that message in-place, and returning a `RemoveMessage(id=...)` deletes that specific message from State.',
          explanation:
            'Unlike `operator.add` (which is strictly append-only), `add_messages` enables sophisticated context management directly inside graph nodes—such as replacing 20 old turns with a single summarized SystemMessage while emitting `RemoveMessage` objects for the evicted message IDs, keeping checkpoint sizes and LLM context windows bounded.',
          codeExample: `from langchain_core.messages import RemoveMessage

def prune_old_messages(state):
    # Keep only the last 6 messages in persisted state
    to_delete = [RemoveMessage(id=m.id) for m in state["messages"][:-6]]
    return {"messages": to_delete}`,
          codeLanguage: 'python',
          realWorldContext:
            'Long-lived customer support threads spanning hundreds of messages use RemoveMessage pruning nodes to keep Postgres checkpoint rows small and LLM latency fast.',
          followUps: [
            'What happens if you delete an AIMessage with tool_calls without deleting its corresponding ToolMessage?',
            'When is it better to trim messages only before the LLM call vs permanently removing them from State?',
          ],
          commonMistakes: [
            'Deleting messages from State permanently when auditors or UI history need the full transcript.',
            'Orphaning ToolMessages when slicing `state["messages"][:-6]`.',
          ],
        },
        {
          id: 'm13-c1-iq4',
          level: 'Senior',
          question: 'Compare routing with add_conditional_edges() vs returning Command(goto=...) from a node. When should you use each?',
          directAnswer:
            'Use add_conditional_edges() when routing is a pure function of State and you want clean separation between computation and graph topology; use Command(update=..., goto=...) when a node must atomically update state and hand off control—especially across multi-agent teams or parent/subgraph boundaries.',
          explanation:
            'With conditional edges, the graph topology is statically inspectable (great for Mermaid diagrams and auditing), and nodes remain reusable because they do not hardcode downstream node names. However, in multi-agent handoffs or tool-driven routing, having the node emit `Command(update={...}, goto="billing_agent")` eliminates redundant router boilerplate and allows jumping to a parent graph via `Command.PARENT`. Always annotate the node return type as `Command[Literal["node_a", "node_b"]]` so LangGraph can still render the static graph topology.',
          codeExample: `from typing import Literal
from langgraph.types import Command

def triage_node(state) -> Command[Literal["billing_agent", "tech_agent"]]:
    target = "billing_agent" if "invoice" in state["query"].lower() else "tech_agent"
    return Command(update={"assigned_team": target}, goto=target)`,
          codeLanguage: 'python',
          realWorldContext:
            'Enterprise multi-agent orchestrators use Command for agent-to-agent handoffs and human-in-the-loop resumes, while keeping deterministic validation pipelines on conditional edges.',
          followUps: [
            'Why is the `Command[Literal[...]]` type hint important for visualization and static validation?',
            'How does `Command(graph=Command.PARENT, ...)` work inside subgraphs?',
          ],
          commonMistakes: [
            'Omitting the `Literal[...]` return type annotation on Command-returning nodes, leaving disconnected graphs in Mermaid visualizations.',
            'Mixing both add_edge() and Command(goto=...) out of the same node unintentionally, causing unexpected parallel execution.',
          ],
        },
      ],
      quiz: [
        {
          id: 'm13-c1-q1',
          question: 'What happens in LangGraph if two parallel nodes in the same super-step both return an update for a State key that has NO reducer annotation?',
          options: [
            'LangGraph automatically merges them into a list',
            'The alphabetically last node wins silently',
            'LangGraph raises an InvalidUpdateError due to concurrent conflicting writes',
            'The graph automatically restarts from START',
          ],
          correctIndex: 2,
          explanation:
            'Without a reducer annotation, a State field is a LastValue channel that permits at most one write per super-step; concurrent writes raise InvalidUpdateError.',
        },
        {
          id: 'm13-c1-q2',
          question: 'Which reducer should you use for a conversation messages field in LangGraph State?',
          options: [
            'operator.mul',
            'add_messages',
            'str.join',
            'No reducer is needed',
          ],
          correctIndex: 1,
          explanation:
            'add_messages appends new messages, updates messages with matching IDs in-place, and supports RemoveMessage deletion.',
        },
        {
          id: 'm13-c1-q3',
          question: 'What exception does LangGraph raise if a cyclic graph exceeds the configured recursion_limit?',
          options: [
            'RecursionError',
            'TimeoutError',
            'GraphRecursionError',
            'StopIteration',
          ],
          correctIndex: 2,
          explanation:
            'LangGraph tracks super-steps and raises GraphRecursionError when recursion_limit is exceeded, preventing infinite loops.',
        },
      ],
      flashcards: [
        {
          id: 'm13-c1-fc1',
          front: 'What is a super-step in LangGraph?',
          back: 'A discrete Pregel execution tick in which all active nodes run (potentially in parallel), their partial state updates are merged via reducers, and a checkpoint is persisted.',
          tag: 'Architecture',
        },
        {
          id: 'm13-c1-fc2',
          front: 'Why should a LangGraph node return only a partial dict instead of {**state, ...}?',
          back: 'Returning full state causes Annotated reducers like operator.add to re-append all existing items on every step, causing exponential duplication.',
          tag: 'Reducers',
        },
        {
          id: 'm13-c1-fc3',
          front: 'How do you preserve graph visualization when a node routes via Command?',
          back: 'Annotate the node return type with Command[Literal["node_a", "node_b", "__end__"]].',
          tag: 'Routing',
        },
      ],
    },
    {
      id: 'm13-c2',
      moduleId: 'm13-langgraph',
      number: '13.2',
      title: 'Persistence, Checkpointing, Interrupts & Human-in-the-Loop',
      subtitle: 'Durable execution with PostgresSaver, thread_id isolation, interrupt()/Command resume, time-travel debugging, subgraphs, and Send API fan-out/fan-in',
      difficulty: 'Advanced',
      estimatedMinutes: 85,
      prerequisites: ['13.1 LangGraph Core: StateGraph, Nodes, Edges & Reducers'],
      topicsCovered: [
        'Checkpointers: MemorySaver (Dev) vs AsyncPostgresSaver (Prod) & thread_id',
        'Human-in-the-Loop with interrupt() and Command(resume=...)',
        'Time-Travel Debugging: get_state(), get_state_history() & Forking Checkpoints',
        'Dynamic Map-Reduce Parallelism via the Send API (Fan-Out / Fan-In)',
        'Modular Subgraphs & State Schema Isolation',
        'Streaming Modes (values, updates, messages, custom) & Error Recovery',
      ],
      content: `## 1. Durable Execution & Checkpointing

When you compile a graph with a **Checkpointer** (\`builder.compile(checkpointer=checkpointer)\`), LangGraph automatically snapshots the entire State after every super-step, keyed by \`configurable.thread_id\`.

| Checkpointer | Package | Persistence | Use Case |
| :--- | :--- | :--- | :--- |
| \`MemorySaver\` | \`langgraph.checkpoint.memory\` | In-RAM (lost on restart) | Local development, unit tests, notebooks. |
| \`SqliteSaver\` / \`AsyncSqliteSaver\` | \`langgraph-checkpoint-sqlite\` | Local SQLite file | CLI tools, single-node prototypes. |
| \`PostgresSaver\` / \`AsyncPostgresSaver\` | \`langgraph-checkpoint-postgres\` | PostgreSQL tables | Production multi-replica FastAPI / Kubernetes services. |

Because every super-step is persisted, if a Kubernetes pod crashes on step 4 of a 7-step workflow, resuming with the same \`thread_id\` picks up cleanly from the last completed checkpoint without re-running expensive earlier LLM calls.

---

## 2. Human-in-the-Loop: \`interrupt()\` & \`Command(resume=...)\`

High-stakes actions (issuing refunds, executing database migrations, sending external emails) require human approval. LangGraph's \`interrupt(payload)\` pauses execution mid-node, persists the checkpoint, and surfaces \`payload\` to the caller. Hours or days later, the API resumes the exact same \`thread_id\` via \`Command(resume=decision)\`.

\`\`\`mermaid
sequenceDiagram
    participant U as User / UI
    participant API as FastAPI Service
    participant G as LangGraph + PostgresSaver

    U->>API: POST /runs (thread_id="t-101")
    API->>G: graph.invoke(input, config={"thread_id": "t-101"})
    G->>G: Run prepare_action node
    G->>G: Hit interrupt({"action": "refund", "amount": 450})
    G-->>API: Checkpoint saved; returns __interrupt__ payload
    API-->>U: Render Approval Modal ($450 Refund)
    Note over U,API: Human reviews hours later
    U->>API: POST /runs/t-101/resume {"approved": true}
    API->>G: graph.invoke(Command(resume={"approved": True}), config={"thread_id": "t-101"})
    G->>G: Re-enters node; interrupt() returns {"approved": True}
    G->>G: Execute refund -> END
    G-->>API: Final State
\`\`\`

\`\`\`python
from typing import TypedDict
from langgraph.checkpoint.memory import MemorySaver
from langgraph.graph import StateGraph, START, END
from langgraph.types import Command, interrupt

class RefundState(TypedDict):
    order_id: str
    amount_usd: float
    status: str

def request_approval(state: RefundState) -> dict:
    # Pauses execution here and returns payload to caller.
    # IMPORTANT: Keep side effects AFTER interrupt(), because the node re-runs from its top on resume!
    decision = interrupt({
        "question": "Approve customer refund?",
        "order_id": state["order_id"],
        "amount_usd": state["amount_usd"],
    })
    if decision.get("approved"):
        return {"status": "approved"}
    return {"status": "rejected"}

def execute_refund(state: RefundState) -> dict:
    if state["status"] == "approved":
        # Perform idempotent payment gateway call here
        return {"status": f"refunded_{state['amount_usd']}"}
    return {"status": "cancelled_by_human"}

builder = StateGraph(RefundState)
builder.add_node("request_approval", request_approval)
builder.add_node("execute_refund", execute_refund)
builder.add_edge(START, "request_approval")
builder.add_edge("request_approval", "execute_refund")
builder.add_edge("execute_refund", END)

# Swap MemorySaver() for AsyncPostgresSaver in production
graph = builder.compile(checkpointer=MemorySaver())
cfg = {"configurable": {"thread_id": "refund-thread-42"}}

# Phase 1: Runs until interrupt()
paused = graph.invoke({"order_id": "ORD-991", "amount_usd": 450.0, "status": "pending"}, config=cfg)
print("Paused for approval:", paused["__interrupt__"])

# Phase 2: Resume after human clicks Approve
final = graph.invoke(Command(resume={"approved": True}), config=cfg)
print("Final status:", final["status"])
\`\`\`

> **Critical Idempotency Rule**: When \`Command(resume=...)\` resumes a node containing \`interrupt()\`, LangGraph re-executes that node from its **first line** and injects the resume value as the return value of \`interrupt()\`. Never place non-idempotent side effects (charging a card, sending an email) *before* \`interrupt()\` in the same node—put them in a separate preceding or following node!

---

## 3. Time-Travel Debugging & State Forking

Because checkpointers store every super-step with a unique \`checkpoint_id\`, you can inspect historical states, patch a buggy state value, and fork execution from any prior point:

\`\`\`python
# List all checkpoints for a thread (newest first)
history = list(graph.get_state_history(cfg))
for snapshot in history:
    print(snapshot.config["configurable"]["checkpoint_id"], snapshot.next, snapshot.values)

# Fork from an earlier checkpoint with modified state
earlier_cfg = history[-2].config
forked_cfg = graph.update_state(earlier_cfg, {"amount_usd": 120.0})
replayed = graph.invoke(None, config=forked_cfg)
\`\`\`

---

## 4. Dynamic Fan-Out / Fan-In with the \`Send\` API

When you don't know the number of parallel branches at compile time (e.g., an LLM planner generates 3–10 sub-questions to research concurrently), use LangGraph's \`Send\` API in a conditional edge to spawn dynamic parallel worker invocations that automatically fan back into a reducer:

\`\`\`python
import operator
from typing import Annotated, TypedDict
from langgraph.graph import StateGraph, START, END
from langgraph.types import Send

class OverallState(TypedDict):
    topics: list[str]
    summaries: Annotated[list[str], operator.add]
    final_report: str

class WorkerState(TypedDict):
    topic: str

def fan_out_research(state: OverallState) -> list[Send]:
    # Dynamically spawn one parallel worker per topic
    return [Send("research_worker", {"topic": t}) for t in state["topics"]]

def research_worker(state: WorkerState) -> dict:
    # Runs concurrently for every topic; merges into OverallState.summaries via operator.add
    return {"summaries": [f"Key findings on {state['topic']}: benchmarked and verified."]}

def synthesize_report(state: OverallState) -> dict:
    return {"final_report": "\\n".join(state["summaries"])}

builder = StateGraph(OverallState)
builder.add_node("research_worker", research_worker)
builder.add_node("synthesize_report", synthesize_report)

builder.add_conditional_edges(START, fan_out_research, ["research_worker"])
builder.add_edge("research_worker", "synthesize_report")
builder.add_edge("synthesize_report", END)

map_reduce_graph = builder.compile()
out = map_reduce_graph.invoke({"topics": ["HNSW", "BM25", "Reranking"], "summaries": [], "final_report": ""})
print(out["final_report"])
\`\`\`

---

## 5. Subgraphs & Streaming Modes

- **Subgraphs**: Any compiled \`StateGraph\` can be added as a node inside a parent graph (\`parent.add_node("research_team", research_subgraph)\`). If the subgraph uses a private state schema, wrap it in a thin node function that maps parent state → subgraph input and subgraph output → parent state update.
- **Streaming Modes**: Pass \`stream_mode\` to \`.stream()\` / \`.astream()\`:
  - \`"updates"\`: Emits only the delta dict returned by each node as it finishes (best for UI step indicators).
  - \`"values"\`: Emits the full State snapshot after every super-step.
  - \`"messages"\`: Streams LLM token chunks (\`AIMessageChunk\`) tagged with \`langgraph_node\` metadata (best for chat UIs).
  - \`["updates", "messages"]\`: Combine multiple modes simultaneously!`,
      keyConcepts: [
        'Checkpointers (AsyncPostgresSaver in production) persist State after every super-step, keyed by thread_id.',
        'interrupt(payload) suspends execution durably; Command(resume=value) resumes the thread hours or days later.',
        'Nodes containing interrupt() re-execute from the top on resume, so keep non-idempotent side effects in separate nodes.',
        'Time-travel debugging uses get_state_history() and update_state() to inspect and fork past checkpoints.',
        'The Send API enables dynamic map-reduce fan-out/fan-in when branch counts are determined at runtime.',
      ],
      quickRevision: [
        'Never use MemorySaver in production multi-worker services; use AsyncPostgresSaver.',
        'Always pass config={"configurable": {"thread_id": "..."}} when a checkpointer is attached.',
        'Combine stream_mode=["updates", "messages"] to stream both token deltas and node-level status updates.',
        'Subgraphs inherit the parent checkpointer automatically when added directly as a compiled node.',
        'Use Send("worker_node", worker_state) inside a conditional edge to fan out dynamic parallel tasks.',
      ],
      commonMistakes: [
        'Placing a non-idempotent API call (e.g., sending an email or charging Stripe) before interrupt() inside the same node, causing it to execute twice upon resume.',
        'Forgetting to pass a checkpointer to compile() before calling interrupt(), which raises a ValueError.',
        'Using the same hardcoded thread_id across all users in a web server, leaking conversation state between users.',
        'Trying to pass non-JSON-serializable objects (like open DB connections or file handles) into State when using PostgresSaver.',
      ],
      realWorldApplications: [
        'Finance & compliance agents that draft wire transfers or refunds, pause via interrupt() for Slack/UI manager approval, and resume asynchronously.',
        'Deep-research engines using Send() to fan out 10 parallel web-search workers and synthesize a unified citation-backed report.',
        'Production debugging workflows where engineers pull a failed customer thread_id from Postgres, fork from checkpoint N-2, and test a prompt fix.',
      ],
      interviewQuestions: [
        {
          id: 'm13-c2-iq1',
          level: 'Beginner',
          question: 'What role does thread_id play when using a LangGraph checkpointer?',
          directAnswer:
            'thread_id is the unique partition key that isolates and tracks the persisted checkpoint history of a specific conversation or workflow execution inside the checkpointer database.',
          explanation:
            'When you invoke a compiled graph with `config={"configurable": {"thread_id": "conv-123"}}`, the checkpointer loads the latest state snapshot for `conv-123` before running and appends new checkpoints under `conv-123` after each super-step. Different users or workflows must use distinct `thread_id` values.',
          codeExample: `config = {"configurable": {"thread_id": f"user-{user_id}-session-{session_id}"}}
result = graph.invoke({"messages": [HumanMessage(content="Hi")]}, config=config)`,
          codeLanguage: 'python',
          realWorldContext:
            'Every chat thread or background job in a SaaS app maps 1-to-1 to a UUID `thread_id` stored alongside user metadata in Postgres.',
          followUps: [
            'What is the difference between thread_id and checkpoint_id?',
            'How do you share long-term user memories across different thread_ids?',
          ],
          commonMistakes: [
            'Using a static thread_id="default" in a FastAPI app, causing all users to share one conversation.',
            'Confusing thread_id (short-term workflow state) with cross-thread long-term memory (LangGraph Store).',
          ],
        },
        {
          id: 'm13-c2-iq2',
          level: 'Intermediate',
          question: 'Why must you avoid placing non-idempotent side effects before interrupt() inside the same LangGraph node?',
          directAnswer:
            'Because when the graph resumes via Command(resume=...), LangGraph re-executes the interrupted node from its very first line up to interrupt(), which would trigger any preceding side effect a second time.',
          explanation:
            'LangGraph does not serialize Python stack frames or instruction pointers; instead, it checkpoints State between nodes and replays the interrupted node while feeding the resume value into interrupt(). Therefore, any DB write, email, or external API call must either live in a preceding node (already checkpointed) or execute after interrupt() returns.',
          codeExample: `def approval_node(state):
    # Safe: pure preparation or direct interrupt()
    approved = interrupt({"action": "deploy_prod", "sha": state["sha"]})
    return {"approved": approved}

def deploy_node(state):
    # Side effect runs in its own node ONLY after approval
    if state["approved"]:
        trigger_deploy(state["sha"])
    return {"deployed": state["approved"]}`,
          codeLanguage: 'python',
          realWorldContext:
            'A notorious production bug occurs when a node calls an LLM or charges a payment before calling interrupt(), doubling costs or double-charging when the human approves.',
          followUps: [
            'What happens if a single node calls interrupt() twice sequentially?',
            'How do you handle a human approval that never arrives (timeout / TTL)?',
          ],
          commonMistakes: [
            'Assuming interrupt() freezes the Python call stack like a coroutine yield.',
            'Placing non-deterministic random ID generation before interrupt() and expecting the same ID on resume.',
          ],
        },
        {
          id: 'm13-c2-iq3',
          level: 'Advanced',
          question: 'How does the Send API differ from static parallel branches in LangGraph?',
          directAnswer:
            'Static parallel branches fan out to a fixed set of compile-time nodes sharing the same State, whereas the Send API dynamically spawns an arbitrary number of worker node executions at runtime—each with its own custom sub-state payload.',
          explanation:
            'In map-reduce workflows (like analyzing N uploaded PDFs or researching K generated sub-queries), N is unknown until runtime. Returning `[Send("worker", {"doc": d}) for d in docs]` from a conditional edge launches N concurrent `worker` instances in the next super-step, and their partial outputs automatically merge back into the parent State via reducers like `operator.add`.',
          codeExample: `from langgraph.types import Send

def map_docs(state):
    return [Send("summarize_doc", {"doc": d}) for d in state["documents"]]`,
          codeLanguage: 'python',
          realWorldContext:
            'Due-diligence and legal review agents use Send() to analyze 30 contract clauses in parallel, cutting wall-clock latency from 90 seconds to ~6 seconds.',
          followUps: [
            'How do you rate-limit concurrency if Send() spawns 50 parallel LLM workers at once?',
            'What happens if 1 of the 10 Send() workers raises an unhandled exception?',
          ],
          commonMistakes: [
            'Forgetting to attach a reducer (like operator.add) on the parent state key that collects worker results.',
            'Spawning unbounded Send() workers without setting `max_concurrency` in RunnableConfig, triggering provider 429 rate limits.',
          ],
        },
        {
          id: 'm13-c2-iq4',
          level: 'Senior',
          question: 'How do you handle schema evolution and checkpoint serialization in a production LangGraph service backed by PostgresSaver?',
          directAnswer:
            'Keep State strictly JSON/msgpack-serializable (primitives, Pydantic models, LangChain messages), treat State schemas as backward-compatible contracts (additive optional fields with defaults), and version graph deployments or drain in-flight interrupted threads before breaking renames.',
          explanation:
            'Long-running human-in-the-loop workflows may stay paused in Postgres for days across multiple code deployments. If v2 renames a node or removes a required State key that v1 checkpoints depend on, resuming an old `thread_id` will fail. Senior teams store only serializable data (never DB clients or embeddings models—inject those via `config["configurable"]` or closures), use additive schema migrations, and version `graph_version` metadata on threads.',
          realWorldContext:
            'Enterprise workflow engines running thousands of paused approval threads route resume requests by stored `graph_version` or write adapter layers on state load.',
          followUps: [
            'How do you prevent Postgres checkpoint tables from growing unboundedly over months?',
            'How would you redact PII before checkpoints are persisted to Postgres?',
          ],
          commonMistakes: [
            'Storing unserializable objects (like vectorstore clients or httpx.AsyncClient) directly in State.',
            'Renaming a graph node while hundreds of threads are paused at an interrupt() inside that node.',
          ],
        },
      ],
      quiz: [
        {
          id: 'm13-c2-q1',
          question: 'Which checkpointer is recommended for a multi-replica production FastAPI service running LangGraph?',
          options: [
            'MemorySaver',
            'AsyncPostgresSaver',
            'InMemoryChatMessageHistory',
            'LocalPickleSaver',
          ],
          correctIndex: 1,
          explanation:
            'AsyncPostgresSaver persists checkpoints durably in PostgreSQL with non-blocking async I/O shared across all service replicas.',
        },
        {
          id: 'm13-c2-q2',
          question: 'How do you resume a LangGraph thread that paused at an interrupt() call?',
          options: [
            'Call graph.invoke(Command(resume=user_input), config=cfg) with the same thread_id',
            'Re-compile the graph without a checkpointer',
            'Call graph.restart(thread_id)',
            'Pass interrupt=False in RunnableConfig',
          ],
          correctIndex: 0,
          explanation:
            'Invoking the graph with Command(resume=...) and the same thread_id feeds the resume value into interrupt() and continues execution.',
        },
        {
          id: 'm13-c2-q3',
          question: 'Which stream_mode emits LLM tokens incrementally alongside the originating graph node metadata?',
          options: [
            'stream_mode="values"',
            'stream_mode="messages"',
            'stream_mode="checkpoints"',
            'stream_mode="debug_only"',
          ],
          correctIndex: 1,
          explanation:
            'stream_mode="messages" streams (AIMessageChunk, metadata) tuples token-by-token, allowing UIs to filter or display tokens per node.',
        },
      ],
      flashcards: [
        {
          id: 'm13-c2-fc1',
          front: 'What happens to a node containing interrupt() when Command(resume=...) is invoked?',
          back: 'The node re-executes from its beginning, and interrupt() immediately returns the resume payload instead of pausing.',
          tag: 'HITL',
        },
        {
          id: 'm13-c2-fc2',
          front: 'What is LangGraph’s Send API used for?',
          back: 'Dynamic map-reduce fan-out/fan-in: spawning a runtime-determined number of parallel worker node executions with custom per-worker states.',
          tag: 'Parallelism',
        },
        {
          id: 'm13-c2-fc3',
          front: 'How do you perform time-travel debugging in LangGraph?',
          back: 'Call graph.get_state_history(cfg) to list checkpoints, optionally patch state with graph.update_state(checkpoint_cfg, patch), and invoke(None, config=forked_cfg).',
          tag: 'Persistence',
        },
      ],
    },
    {
      id: 'm13-c3',
      moduleId: 'm13-langgraph',
      number: '13.3',
      title: 'Multi-Agent Orchestration in LangGraph',
      subtitle: 'Architecting supervisor and hierarchical agent teams, weighing workflow vs agent tradeoffs, and building a complete multi-agent research & writing pipeline',
      difficulty: 'Advanced',
      estimatedMinutes: 90,
      prerequisites: ['13.1 LangGraph Core: StateGraph, Nodes, Edges & Reducers', '13.2 Persistence, Checkpointing, Interrupts & Human-in-the-Loop'],
      topicsCovered: [
        'Workflows vs Autonomous Agents: The Architectural Tradeoff Spectrum',
        'Multi-Agent Topologies: Network/Swarm, Supervisor, and Hierarchical Teams',
        'Context Engineering & Scoped State Across Agents',
        'Supervisor Routing with Structured Output & Command Handoffs',
        'Complete Project: Multi-Agent Technical Research & Writer System in LangGraph',
      ],
      content: `## 1. Workflows vs Agents: Choosing the Right Architecture

Before spawning multiple agents, apply Anthropic's and LangGraph's golden rule: **use the simplest, most deterministic architecture that solves the problem.**

| Dimension | Deterministic Workflow (StateGraph) | Single Tool-Calling Agent | Multi-Agent System |
| :--- | :--- | :--- | :--- |
| **Control Flow** | Code-defined branches & loops. | LLM decides tool calls in a ReAct loop. | Multiple specialized LLMs coordinate via Supervisor, Handoffs, or Hierarchy. |
| **Predictability & Latency** | High predictability, lowest cost/latency. | Medium predictability; variable step count. | Lowest predictability unless strictly bounded by a Supervisor graph. |
| **When to Choose** | Well-understood SOPs (RAG + grade + rewrite, ETL, triage). | Open-ended tasks with 3–8 tools in one domain. | Distinct roles needing isolated prompts, separate tool permissions (RBAC), or >10 tools that degrade single-prompt accuracy. |

---

## 2. Multi-Agent Topologies in LangGraph

1. **Supervisor Architecture**: A central \`supervisor\` LLM inspects shared state and routes to specialized worker nodes (\`researcher\`, \`writer\`, \`reviewer\`). Workers always return control to the supervisor. Best for predictable orchestration, clear audit trails, and bounded step budgets.
2. **Network / Handoff (Swarm)**: Agents hand off directly to peer agents via \`Command(goto="peer_agent")\`. Best for conversational customer support where a triage agent transfers a live session to a billing or technical specialist.
3. **Hierarchical Agent Teams**: A top-level supervisor delegates to mid-level team supervisors (implemented as compiled **Subgraphs**), each managing its own private state and specialized workers. Best for large enterprise workflows (e.g., Research Team subgraph + Engineering Team subgraph).

\`\`\`mermaid
flowchart TD
    START(("START")) --> SUP["Supervisor Router (Structured Output)"]
    SUP -->|"route == researcher"| RES["Researcher Agent (Search Tools)"]
    SUP -->|"route == writer"| WRI["Writer Agent (Draft & Revise)"]
    SUP -->|"route == reviewer"| REV["Technical Reviewer (Quality Gate)"]
    SUP -->|"route == FINISH"| END(("END"))

    RES --> SUP
    WRI --> SUP
    REV --> SUP
\`\`\`

---

## 3. Complete Practical Project: Multi-Agent Technical Research & Writer

Below is a complete, runnable LangGraph multi-agent system featuring:
- A **Supervisor** using strict structured output to route tasks and enforce a hard \`max_steps\` budget.
- A **Researcher** equipped with a search tool that gathers structured technical facts.
- A **Writer** that synthesizes research notes and incorporates reviewer feedback.
- A **Reviewer** that enforces a quality gate before the supervisor can emit \`FINISH\`.
- **Checkpointing** via \`MemorySaver\` (drop-in replaceable with \`AsyncPostgresSaver\`).

\`\`\`python
import operator
from typing import Annotated, Literal, TypedDict
from langchain_core.messages import AnyMessage, HumanMessage, SystemMessage
from langchain_core.tools import tool
from langchain_openai import ChatOpenAI
from langgraph.checkpoint.memory import MemorySaver
from langgraph.graph import StateGraph, START, END
from langgraph.graph.message import add_messages
from langgraph.types import Command
from pydantic import BaseModel, Field

# --- 1. Shared Multi-Agent State ---
class EditorialState(TypedDict):
    topic: str
    messages: Annotated[list[AnyMessage], add_messages]
    research_notes: Annotated[list[str], operator.add]
    draft: str
    review_feedback: str
    approved: bool
    step_count: int
    max_steps: int

# --- 2. Tool for the Researcher ---
@tool
def search_engineering_kb(query: str) -> str:
    """Search internal engineering benchmarks and architecture notes."""
    kb = {
        "langgraph": (
            "LangGraph executes stateful cyclic graphs in Pregel super-steps, "
            "supports AsyncPostgresSaver checkpointing, interrupt() HITL, and Send() map-reduce."
        ),
        "multi-agent": (
            "Supervisor topologies centralize routing and step budgets, while hierarchical "
            "subgraphs isolate private team state and tool permissions."
        ),
    }
    matches = [v for k, v in kb.items() if k in query.lower()]
    return " ".join(matches) if matches else "LangGraph enables stateful, durable multi-agent workflows."

# --- 3. Models & Schemas ---
llm = ChatOpenAI(model="gpt-4o-mini", temperature=0.2)
researcher_llm = llm.bind_tools([search_engineering_kb])

class SupervisorDecision(BaseModel):
    next_agent: Literal["researcher", "writer", "reviewer", "FINISH"] = Field(
        description="Choose the next specialist, or FINISH only when draft is approved."
    )
    rationale: str = Field(description="Brief routing reason.")

class ReviewDecision(BaseModel):
    approved: bool = Field(description="True if draft is accurate, grounded in notes, and well-structured.")
    feedback: str = Field(description="Actionable revision instructions if not approved.")

supervisor_llm = ChatOpenAI(model="gpt-4o-mini", temperature=0.0).with_structured_output(SupervisorDecision)
reviewer_llm = ChatOpenAI(model="gpt-4o-mini", temperature=0.0).with_structured_output(ReviewDecision)

# --- 4. Agent Nodes ---
def supervisor_node(
    state: EditorialState,
) -> Command[Literal["researcher", "writer", "reviewer", "__end__"]]:
    # Hard step-budget guardrail prevents infinite loops
    if state["step_count"] >= state["max_steps"] or state["approved"]:
        return Command(goto=END)

    status_summary = (
        f"Topic: {state['topic']}\\n"
        f"Research notes count: {len(state['research_notes'])}\\n"
        f"Has draft: {bool(state['draft'])}\\n"
        f"Approved: {state['approved']}\\n"
        f"Latest review feedback: {state['review_feedback'] or 'None'}"
    )
    decision: SupervisorDecision = supervisor_llm.invoke([
        SystemMessage(
            content=(
                "You manage a technical editorial team: researcher -> writer -> reviewer. "
                "Route to researcher if notes are empty, writer if no draft or revisions needed, "
                "reviewer to validate a new draft, and FINISH only when approved."
            )
        ),
        HumanMessage(content=status_summary),
    ])

    target = END if decision.next_agent == "FINISH" else decision.next_agent
    return Command(
        update={
            "step_count": state["step_count"] + 1,
            "messages": [HumanMessage(content=f"[Supervisor -> {decision.next_agent}] {decision.rationale}")],
        },
        goto=target,
    )

def researcher_node(state: EditorialState) -> Command[Literal["supervisor"]]:
    ai_msg = researcher_llm.invoke([
        SystemMessage(content="Use search_engineering_kb to gather concise technical facts."),
        HumanMessage(content=f"Research topic: {state['topic']}"),
    ])
    collected: list[str] = []
    if ai_msg.tool_calls:
        for call in ai_msg.tool_calls:
            collected.append(search_engineering_kb.invoke(call["args"]))
    else:
        collected.append(str(ai_msg.content))

    return Command(
        update={"research_notes": collected},
        goto="supervisor",
    )

def writer_node(state: EditorialState) -> Command[Literal["supervisor"]]:
    notes = "\\n- ".join(state["research_notes"])
    revision_hint = (
        f"\\nIncorporate this reviewer feedback: {state['review_feedback']}"
        if state["review_feedback"]
        else ""
    )
    response = llm.invoke([
        SystemMessage(content="Write a crisp 2-paragraph technical brief grounded strictly in the research notes."),
        HumanMessage(content=f"Topic: {state['topic']}\\nNotes:\\n- {notes}{revision_hint}"),
    ])
    return Command(
        update={"draft": str(response.content), "approved": False},
        goto="supervisor",
    )

def reviewer_node(state: EditorialState) -> Command[Literal["supervisor"]]:
    verdict: ReviewDecision = reviewer_llm.invoke([
        SystemMessage(content="Verify technical accuracy against the research notes. Approve if solid."),
        HumanMessage(
            content=f"Notes:\\n{state['research_notes']}\\n\\nDraft:\\n{state['draft']}"
        ),
    ])
    return Command(
        update={"approved": verdict.approved, "review_feedback": verdict.feedback},
        goto="supervisor",
    )

# --- 5. Compile & Run ---
builder = StateGraph(EditorialState)
builder.add_node("supervisor", supervisor_node)
builder.add_node("researcher", researcher_node)
builder.add_node("writer", writer_node)
builder.add_node("reviewer", reviewer_node)
builder.add_edge(START, "supervisor")

editorial_graph = builder.compile(checkpointer=MemorySaver())

if __name__ == "__main__":
    cfg = {"configurable": {"thread_id": "brief-001"}, "recursion_limit": 20}
    final_state = editorial_graph.invoke(
        {
            "topic": "LangGraph multi-agent orchestration patterns",
            "messages": [],
            "research_notes": [],
            "draft": "",
            "review_feedback": "",
            "approved": False,
            "step_count": 0,
            "max_steps": 8,
        },
        config=cfg,
    )
    print(f"Completed in {final_state['step_count']} supervisor steps (approved={final_state['approved']}):")
    print(final_state["draft"])
\`\`\``,
      keyConcepts: [
        'Prefer deterministic workflows over autonomous agents whenever control flow can be expressed in code.',
        'Use multi-agent architectures only when specialization, isolated tool permissions, or context scoping genuinely improve quality.',
        'Supervisor architectures centralize routing, audit logging, and step budgets; hierarchical teams compose subgraphs.',
        'Structured outputs on the Supervisor guarantee valid next-agent routing decisions.',
        'Pass scoped context (e.g., research_notes and review_feedback) rather than dumping every agent’s full internal scratchpad into every prompt.',
      ],
      quickRevision: [
        'Supervisor pattern: workers always return to the supervisor; supervisor decides the next worker or FINISH.',
        'Hierarchical pattern: each team is a compiled subgraph with its own private state schema.',
        'Always enforce a hard max_steps budget inside the supervisor in addition to recursion_limit.',
        'Context engineering beats prompt bloat: pass structured state fields (draft, notes, feedback) instead of raw unfiltered message dumps.',
        'Use Command[Literal[...]] for clean agent handoffs while retaining graph visualization.',
      ],
      commonMistakes: [
        'Using 5 autonomous agents when a 3-node deterministic StateGraph would be 5x faster, cheaper, and more reliable.',
        'Passing the entire raw message history (including noisy tool JSON from all agents) to every specialist, causing context confusion and token blowup.',
        'Letting a Writer and Reviewer ping-pong forever because the supervisor lacks a hard max_steps or max_revisions cap.',
        'Giving all agents access to all write/destructive tools instead of scoping tools per specialist node.',
      ],
      realWorldApplications: [
        'Automated technical content and competitive intelligence pipelines (Researcher + Analyst + Writer + Fact-Checker).',
        'Enterprise IT service desks with a Triage Supervisor routing between IAM, Cloud Infra, and Billing subgraphs.',
        'Software engineering agent teams separating Repo Exploration, Code Editing, and Test Verification into isolated subgraphs.',
      ],
      interviewQuestions: [
        {
          id: 'm13-c3-iq1',
          level: 'Beginner',
          question: 'When should you build a deterministic LangGraph workflow instead of a multi-agent system?',
          directAnswer:
            'Whenever the sequence of steps, validation checks, and branching rules are known in advance—such as RAG with query rewriting, document extraction, or approval pipelines—because deterministic workflows are faster, cheaper, and far more predictable.',
          explanation:
            'Every autonomous routing decision adds an extra LLM call, latency, and a chance of choosing the wrong path. Multi-agent systems earn their complexity only when tasks require open-ended decomposition, distinct tool permission boundaries (RBAC), or specialized prompts that would conflict inside a single agent.',
          realWorldContext:
            'Many teams prototype a 4-agent system, measure 25-second latency and 15% routing errors, and refactor it into a 4-node deterministic StateGraph that runs in 4 seconds with 99% reliability.',
          followUps: [
            'What are three clear signals that a single agent should be split into multiple specialized agents?',
            'How can you combine deterministic workflow edges with an autonomous agent node inside the same graph?',
          ],
          commonMistakes: [
            'Defaulting to multi-agent orchestration for simple linear pipelines because it sounds impressive.',
            'Ignoring latency and token cost multiplication caused by supervisor routing hops.',
          ],
        },
        {
          id: 'm13-c3-iq2',
          level: 'Intermediate',
          question: 'How does a Supervisor multi-agent architecture differ from a Hierarchical multi-agent architecture in LangGraph?',
          directAnswer:
            'A Supervisor architecture has a single router managing a flat pool of worker agents, whereas a Hierarchical architecture nests mid-level team supervisors as compiled Subgraphs under a top-level orchestrator.',
          explanation:
            'Flat supervisors degrade once they must route across 8–10+ specialists with overlapping responsibilities. Hierarchical teams solve this by grouping related workers (e.g., Web Research + Internal Docs under a Research Subgraph) with private internal state, exposing only a clean summarized interface to the top-level supervisor.',
          codeExample: `# Top-level graph adds compiled team subgraphs as nodes
parent.add_node("research_team", research_subgraph)
parent.add_node("engineering_team", engineering_subgraph)`,
          codeLanguage: 'python',
          realWorldContext:
            'Large enterprise copilots isolate HR, Finance, and Engineering teams as independent subgraphs owned and deployed by separate internal teams.',
          followUps: [
            'How do you map state between a parent graph and a subgraph with a different TypedDict schema?',
            'What latency trade-off does adding another hierarchy layer introduce?',
          ],
          commonMistakes: [
            'Sharing one giant 40-key flat State TypedDict across every team instead of isolating private subgraph state.',
            'Over-nesting 3+ layers of supervisors, causing excessive routing LLM calls before any real work happens.',
          ],
        },
        {
          id: 'm13-c3-iq3',
          level: 'Advanced',
          question: 'Why does dumping the entire shared message history into every specialist agent degrade multi-agent performance, and how do you fix it?',
          directAnswer:
            'Unfiltered message histories pollute specialist prompts with irrelevant tool JSON, conflicting role instructions, and massive token overhead, causing instruction drift and higher latency. Fix it via scoped State fields and explicit handoff summaries.',
          explanation:
            'In LangGraph, you do not have to pass `state["messages"]` to every node. Instead, store structured artifacts (`research_notes`, `draft`, `review_feedback`) in State and construct a minimal, task-specific prompt for each specialist—giving the Writer only the curated notes and feedback, not the Researcher’s raw search tool call logs.',
          codeExample: `def writer_node(state: EditorialState):
    # Scoped context: only pass curated notes and feedback, not raw tool logs
    return llm.invoke([
        SystemMessage(content="Write the brief from these notes."),
        HumanMessage(content="\\n".join(state["research_notes"])),
    ])`,
          codeLanguage: 'python',
          realWorldContext:
            'Context engineering (pruning noisy intermediate tool outputs between agent handoffs) routinely cuts multi-agent token costs by 50–70% while improving accuracy.',
          followUps: [
            'When DO you want to preserve full message history across an agent handoff?',
            'How do you debug what each agent actually saw when using scoped prompts?',
          ],
          commonMistakes: [
            'Passing full `state["messages"]` to every agent by default.',
            'Dropping critical user constraints (like tone or compliance rules) when summarizing between agents.',
          ],
        },
        {
          id: 'm13-c3-iq4',
          level: 'Senior',
          question: 'How would you prevent a Writer and Reviewer agent from entering an infinite revision loop while still returning the best possible output to the user?',
          directAnswer:
            'Enforce a strict `max_revisions` / `max_steps` counter in State checked deterministically in the Supervisor before calling the LLM, track the best-scoring draft seen so far, and degrade gracefully by returning the highest-rated draft with a caveat or escalating to a human via interrupt().',
          explanation:
            'Relying on `recursion_limit` alone crashes the request with `GraphRecursionError` and returns nothing to the user. A production supervisor tracks `step_count` (and optionally a numeric rubric score per draft), deterministically exits when `step_count >= max_steps`, and either delivers the best draft with a review warning or pauses for human intervention.',
          realWorldContext:
            'Production legal and financial drafting pipelines cap automated self-revision at 2–3 cycles; if the critic still rejects, the graph triggers `interrupt()` to hand off the draft + critique to a human editor.',
          followUps: [
            'How would you detect semantic stagnation (the writer making identical edits twice)?',
            'How do you combine step budgets with wall-clock timeout and dollar-cost budgets?',
          ],
          commonMistakes: [
            'Relying solely on the Supervisor prompt ("stop after 3 tries") instead of a deterministic Python `if` check.',
            'Crashing with GraphRecursionError instead of gracefully degrading to the best available draft.',
          ],
        },
      ],
      quiz: [
        {
          id: 'm13-c3-q1',
          question: 'In a LangGraph Supervisor multi-agent architecture, where do worker agents typically return control after completing their step?',
          options: [
            'Directly to END',
            'Back to the Supervisor node to decide the next step or FINISH',
            'To a random peer agent',
            'Back to START, resetting State',
          ],
          correctIndex: 1,
          explanation:
            'In the Supervisor topology, worker nodes return control to the Supervisor, which inspects updated State and decides whether to invoke another worker or terminate.',
        },
        {
          id: 'm13-c3-q2',
          question: 'What is the safest way to enforce a maximum revision limit in a multi-agent Writer-Reviewer loop?',
          options: [
            'Write "please do not loop more than 3 times" in the system prompt',
            'Track a counter in State and enforce a deterministic Python check before routing, backed by recursion_limit',
            'Increase the LLM temperature to 1.5',
            'Disable checkpointing',
          ],
          correctIndex: 1,
          explanation:
            'Prompt instructions can be ignored by LLMs; deterministic State counters plus recursion_limit guarantee termination.',
        },
        {
          id: 'm13-c3-q3',
          question: 'How are mid-level teams typically encapsulated in a Hierarchical LangGraph architecture?',
          options: [
            'As compiled Subgraphs added as nodes in the parent StateGraph',
            'As global Python dictionaries',
            'As PromptTemplates inside a single LLM call',
            'As separate vector databases',
          ],
          correctIndex: 0,
          explanation:
            'Compiled Subgraphs encapsulate each team’s private state, nodes, and routing logic behind a clean node interface in the parent graph.',
        },
      ],
      flashcards: [
        {
          id: 'm13-c3-fc1',
          front: 'What is the difference between Supervisor and Network (Swarm) multi-agent topologies?',
          back: 'Supervisor centralizes routing through one orchestrator node; Network/Swarm lets peer agents hand off directly to each other via Command(goto=...).',
          tag: 'Multi-Agent',
        },
        {
          id: 'm13-c3-fc2',
          front: 'Why is structured output critical on a Supervisor node?',
          back: 'It guarantees the Supervisor outputs a valid enum of allowed next-agent names (or FINISH), preventing routing crashes from free-form text.',
          tag: 'Routing',
        },
        {
          id: 'm13-c3-fc3',
          front: 'What is context engineering in multi-agent systems?',
          back: 'Intentionally scoping what each specialist agent receives (e.g., curated State artifacts rather than raw unfiltered tool logs) to improve accuracy and cut token costs.',
          tag: 'Best Practices',
        },
      ],
    },
  ],
};
