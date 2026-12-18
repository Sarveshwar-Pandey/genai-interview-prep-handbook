import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Circle, Compass, GitBranch } from 'lucide-react';
import { ALL_MODULES } from '../content';
import { useApp } from '../context/AppContext';
import { DifficultyBadge } from '../components/Badge';

export const LearningPathPage: React.FC = () => {
  const { completedChapters } = useApp();

  return (
    <div className="max-w-5xl mx-auto px-6 py-10">
      <header className="pb-6 border-b border-slate-200 dark:border-slate-800">
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 mb-2">
          <Compass className="w-4 h-4" />
          Structured Curriculum Progression
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          GenAI Engineer Learning Path &amp; Curriculum Inventory
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-3xl leading-relaxed">
          Follow this dependency-ordered roadmap from Python fundamentals to production LLMOps and
          senior-level AI system design. Every module lists its prerequisites, chapters, and live
          completion status.
        </p>
      </header>

      {/* Ordered Timeline */}
      <div className="mt-8 space-y-4">
        {ALL_MODULES.map((mod) => {
          const doneCount = mod.chapters.filter((c) => completedChapters.includes(c.id)).length;
          const total = mod.chapters.length;
          const isDone = total > 0 && doneCount === total;
          const qCount = mod.chapters.reduce((acc, c) => acc + c.interviewQuestions.length, 0);

          return (
            <div
              key={mod.id}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 p-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="mt-0.5 shrink-0">
                    {isDone ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                    ) : (
                      <Circle className="w-5 h-5 text-slate-300 dark:text-slate-700" />
                    )}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="text-xs font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                        STEP {String(mod.number).padStart(2, '0')}
                      </span>
                      <span className="text-xs text-slate-400">•</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">{mod.phase}</span>
                      <DifficultyBadge level={mod.difficulty} />
                    </div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                      {mod.title}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                      {mod.description}
                    </p>

                    {mod.prerequisites.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <GitBranch className="w-3 h-3" />
                        <span>Prerequisites:</span>
                        {mod.prerequisites.map((p, i) => (
                          <span
                            key={i}
                            className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                          >
                            {p}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="sm:text-right shrink-0 flex sm:flex-col items-center sm:items-end justify-between gap-2">
                  <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    {doneCount}/{total} chapters • {qCount} Q&amp;As
                  </div>
                  {mod.chapters[0] && (
                    <Link
                      to={`/module/${mod.slug}/${mod.chapters[0].id}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      Open Module <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </div>
              </div>

              {/* Chapter links */}
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap gap-2">
                {mod.chapters.map((ch) => {
                  const chDone = completedChapters.includes(ch.id);
                  return (
                    <Link
                      key={ch.id}
                      to={`/module/${mod.slug}/${ch.id}`}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs border transition-colors ${
                        chDone
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                          : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-indigo-400'
                      }`}
                    >
                      <span className="font-mono text-[10px] opacity-60">{ch.number}</span>
                      <span>{ch.title}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
