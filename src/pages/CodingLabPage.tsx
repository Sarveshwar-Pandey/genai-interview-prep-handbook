import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Code2,
  Cpu,
  Eye,
  EyeOff,
  Lightbulb,
  AlertTriangle,
  MessageSquarePlus,
} from 'lucide-react';
import { ALL_CODING_PROBLEMS } from '../content';
import { useApp } from '../context/AppContext';
import { DifficultyBadge } from '../components/Badge';
import { CodeBlock } from '../components/CodeBlock';

export const CodingLabPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { solvedProblems, toggleProblemSolved } = useApp();

  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('All');
  const [showHints, setShowHints] = useState(false);
  const [showBruteForce, setShowBruteForce] = useState(false);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(ALL_CODING_PROBLEMS.map((p) => p.category)))],
    []
  );

  const filtered = useMemo(() => {
    return ALL_CODING_PROBLEMS.filter((p) => {
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      if (difficultyFilter !== 'All' && p.difficulty !== difficultyFilter) return false;
      return true;
    });
  }, [categoryFilter, difficultyFilter]);

  const selectedId = searchParams.get('problem') || filtered[0]?.id || ALL_CODING_PROBLEMS[0]?.id;
  const activeProblem =
    ALL_CODING_PROBLEMS.find((p) => p.id === selectedId) || filtered[0] || ALL_CODING_PROBLEMS[0];

  const selectProblem = (id: string) => {
    setSearchParams({ problem: id });
    setShowHints(false);
    setShowBruteForce(false);
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      <header className="pb-6 border-b border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 mb-1.5">
              <Code2 className="w-4 h-4" />
              Technical Coding Interview Section
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Python &amp; AI Engineering Coding Lab
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              {ALL_CODING_PROBLEMS.length} curated problems spanning Python fundamentals, DSA,
              concurrency, NumPy/Pandas, embeddings, RAG, and AI agents — with brute-force vs
              optimal solutions and complexity analysis.
            </p>
          </div>
          <div className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs font-mono">
            Solved: <strong className="text-emerald-600 dark:text-emerald-400">{solvedProblems.length}</strong> / {ALL_CODING_PROBLEMS.length}
          </div>
        </div>

        {/* Filters */}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                Category: {c}
              </option>
            ))}
          </select>

          {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDifficultyFilter(d)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium border cursor-pointer ${
                difficultyFilter === d
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-indigo-600 dark:border-indigo-600'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      </header>

      {/* Master-Detail Split */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Problem List */}
        <div className="lg:col-span-4 space-y-1.5 max-h-[75vh] overflow-y-auto pr-1">
          {filtered.map((p) => {
            const active = activeProblem?.id === p.id;
            const solved = solvedProblems.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => selectProblem(p.id)}
                className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[11px] font-mono text-slate-400">
                    #{String(p.number).padStart(2, '0')} • {p.category}
                  </span>
                  {solved && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />}
                </div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {p.title}
                </div>
                <div className="mt-1.5">
                  <DifficultyBadge level={p.difficulty} />
                </div>
              </button>
            );
          })}
        </div>

        {/* Problem Detail */}
        {activeProblem && (
          <div className="lg:col-span-8 space-y-6">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-6 bg-white dark:bg-slate-900/40">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xs font-mono text-slate-400">
                      Problem #{activeProblem.number}
                    </span>
                    <DifficultyBadge level={activeProblem.difficulty} />
                    <span className="text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {activeProblem.category}
                    </span>
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                    {activeProblem.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => toggleProblemSolved(activeProblem.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border cursor-pointer ${
                    solvedProblems.includes(activeProblem.id)
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {solvedProblems.includes(activeProblem.id) ? 'Solved' : 'Mark Solved'}
                </button>
              </div>

              <p className="mt-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                {activeProblem.description}
              </p>

              {/* AI Relevance */}
              <div className="mt-4 p-3.5 rounded-md bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-900/60 text-xs text-slate-700 dark:text-slate-300">
                <div className="font-semibold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5 mb-1">
                  <Cpu className="w-3.5 h-3.5" />
                  Why This Matters in GenAI / Backend Systems
                </div>
                {activeProblem.aiRelevance}
              </div>

              {/* Examples */}
              <div className="mt-5 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Examples
                </h3>
                {activeProblem.examples.map((ex, i) => (
                  <div
                    key={i}
                    className="p-3.5 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs space-y-1"
                  >
                    <div>
                      <span className="text-slate-400">Input: </span>
                      <span className="text-slate-900 dark:text-slate-100">{ex.input}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">Output: </span>
                      <span className="text-emerald-700 dark:text-emerald-400">{ex.output}</span>
                    </div>
                    {ex.explanation && (
                      <div className="font-sans text-slate-500 pt-1">{ex.explanation}</div>
                    )}
                  </div>
                ))}
              </div>

              {/* Hints Toggle */}
              {activeProblem.hints.length > 0 && (
                <div className="mt-5">
                  <button
                    type="button"
                    onClick={() => setShowHints((h) => !h)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    {showHints ? 'Hide Hints' : `Show Hints (${activeProblem.hints.length})`}
                  </button>
                  {showHints && (
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-700 dark:text-slate-300 bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/50 rounded-md p-3.5 list-disc pl-6">
                      {activeProblem.hints.map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {/* Brute Force (optional) */}
              {activeProblem.bruteForce && (
                <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setShowBruteForce((b) => !b)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-indigo-600 cursor-pointer"
                  >
                    {showBruteForce ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {showBruteForce ? 'Hide Brute-Force Approach' : 'View Brute-Force Approach'}
                  </button>
                  {showBruteForce && (
                    <div className="mt-3">
                      <p className="text-sm text-slate-700 dark:text-slate-300">
                        {activeProblem.bruteForce.approach}
                      </p>
                      <CodeBlock
                        code={activeProblem.bruteForce.code}
                        language="python"
                        title="Brute-Force Solution (Python)"
                      />
                      <div className="flex flex-wrap gap-4 text-xs font-mono text-slate-500">
                        <span>Time: {activeProblem.bruteForce.timeComplexity}</span>
                        <span>Space: {activeProblem.bruteForce.spaceComplexity}</span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Optimal Solution */}
              <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">
                  Optimized Solution &amp; Explanation
                </h3>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {activeProblem.optimal.approach}
                </p>
                <CodeBlock
                  code={activeProblem.optimal.code}
                  language="python"
                  title="Optimal Python Implementation"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
                  <div className="p-3 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <span className="text-slate-400 block mb-0.5">Time Complexity</span>
                    <strong className="text-slate-900 dark:text-white">
                      {activeProblem.optimal.timeComplexity}
                    </strong>
                  </div>
                  <div className="p-3 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <span className="text-slate-400 block mb-0.5">Space Complexity</span>
                    <strong className="text-slate-900 dark:text-white">
                      {activeProblem.optimal.spaceComplexity}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Edge Cases & Follow-ups */}
              <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-lg border border-amber-200/70 dark:border-amber-900/50 bg-amber-50/30 dark:bg-amber-950/20">
                  <div className="font-semibold text-amber-800 dark:text-amber-400 flex items-center gap-1.5 mb-2">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Edge Cases to Test
                  </div>
                  <ul className="space-y-1.5 text-slate-700 dark:text-slate-300 list-disc pl-4">
                    {activeProblem.edgeCases.map((e, i) => (
                      <li key={i}>{e}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 mb-2">
                    <MessageSquarePlus className="w-3.5 h-3.5 text-sky-500" />
                    Common Interview Follow-Ups
                  </div>
                  <ul className="space-y-1.5 text-slate-700 dark:text-slate-300 list-disc pl-4">
                    {activeProblem.followUps.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
