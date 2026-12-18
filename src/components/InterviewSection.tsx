import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  HelpCircle,
  AlertTriangle,
  Briefcase,
  MessageSquarePlus,
  CheckCircle2,
} from 'lucide-react';
import type { InterviewLevel, InterviewQuestion } from '../types/curriculum';
import { DifficultyBadge } from './Badge';
import { CodeBlock } from './CodeBlock';

interface InterviewSectionProps {
  questions: InterviewQuestion[];
  chapterTitle: string;
}

const LEVELS: Array<'All' | InterviewLevel> = [
  'All',
  'Beginner',
  'Intermediate',
  'Advanced',
  'Senior',
];

export const InterviewSection: React.FC<InterviewSectionProps> = ({
  questions,
  chapterTitle,
}) => {
  const [selectedLevel, setSelectedLevel] = useState<'All' | InterviewLevel>('All');
  const [expandedIds, setExpandedIds] = useState<string[]>(
    questions.length > 0 ? [questions[0].id] : []
  );

  const filtered =
    selectedLevel === 'All'
      ? questions
      : questions.filter((q) => q.level === selectedLevel);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const expandAll = () => setExpandedIds(filtered.map((q) => q.id));
  const collapseAll = () => setExpandedIds([]);

  return (
    <section id="interview-questions" className="mt-12 pt-8 border-t border-slate-200 dark:border-slate-800 scroll-mt-24">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            Interview Questions & Answers
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {questions.length} vetted questions for {chapterTitle} — spanning Beginner to Senior levels.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={expandAll}
            className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Expand all
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Collapse all
          </button>
        </div>
      </div>

      {/* Level filter pills */}
      <div className="flex flex-wrap gap-2 mb-6">
        {LEVELS.map((lvl) => {
          const count =
            lvl === 'All'
              ? questions.length
              : questions.filter((q) => q.level === lvl).length;
          const active = selectedLevel === lvl;
          return (
            <button
              key={lvl}
              type="button"
              onClick={() => setSelectedLevel(lvl)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer border ${
                active
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-indigo-600 dark:border-indigo-600'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {lvl} <span className="opacity-70 ml-1">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Question Cards */}
      <div className="space-y-3">
        {filtered.map((q, idx) => {
          const isOpen = expandedIds.includes(q.id);
          return (
            <div
              key={q.id}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 overflow-hidden"
            >
              <button
                type="button"
                onClick={() => toggleExpand(q.id)}
                className="w-full text-left px-5 py-4 flex items-start justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
              >
                <div className="flex items-start gap-3">
                  <span className="text-xs font-mono text-slate-400 dark:text-slate-500 mt-1">
                    Q{idx + 1}
                  </span>
                  <div>
                    <div className="flex items-center gap-2 mb-1.5">
                      <DifficultyBadge level={q.level} />
                    </div>
                    <h3 className="text-[15px] font-medium text-slate-900 dark:text-slate-100 leading-snug">
                      {q.question}
                    </h3>
                  </div>
                </div>
                <span className="text-slate-400 mt-1 shrink-0">
                  {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </span>
              </button>

              {isOpen && (
                <div className="px-5 pb-5 pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-4 text-sm leading-relaxed">
                  {/* Direct Answer */}
                  <div className="rounded-md bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/60 p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Direct Answer
                    </div>
                    <p className="text-slate-800 dark:text-slate-200 font-medium">
                      {q.directAnswer}
                    </p>
                  </div>

                  {/* Detailed Explanation */}
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                      Technical Deep Dive
                    </h4>
                    <p className="text-slate-700 dark:text-slate-300 whitespace-pre-line">
                      {q.explanation}
                    </p>
                  </div>

                  {/* Code Example */}
                  {q.codeExample && (
                    <CodeBlock
                      code={q.codeExample}
                      language={q.codeLanguage || 'python'}
                      title="Implementation Example"
                    />
                  )}

                  {/* Real-World Context */}
                  <div className="rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-1">
                      <Briefcase className="w-3.5 h-3.5" />
                      Production & Real-World Context
                    </div>
                    <p className="text-slate-700 dark:text-slate-300">{q.realWorldContext}</p>
                  </div>

                  {/* Follow-ups & Common Mistakes */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                    {q.followUps.length > 0 && (
                      <div className="rounded-md border border-slate-200/80 dark:border-slate-800 p-3.5">
                        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-2">
                          <MessageSquarePlus className="w-3.5 h-3.5 text-sky-500" />
                          Likely Follow-up Questions
                        </div>
                        <ul className="space-y-1.5 text-slate-700 dark:text-slate-300 list-disc pl-4">
                          {q.followUps.map((f, i) => (
                            <li key={i}>{f}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {q.commonMistakes.length > 0 && (
                      <div className="rounded-md border border-amber-200/70 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/20 p-3.5">
                        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400 mb-2">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Common Misconceptions & Mistakes
                        </div>
                        <ul className="space-y-1.5 text-slate-700 dark:text-slate-300 list-disc pl-4">
                          {q.commonMistakes.map((m, i) => (
                            <li key={i}>{m}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
