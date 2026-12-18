import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Code2,
  Compass,
  FolderKanban,
  HelpCircle,
  CheckCircle2,
  Layers,
} from 'lucide-react';
import {
  ALL_MODULES,
  ALL_CODING_PROBLEMS,
  ALL_PROJECTS,
  getAllChapters,
  getTotalInterviewQuestions,
} from '../content';
import { useApp } from '../context/AppContext';
import { DifficultyBadge } from '../components/Badge';
import type { CurriculumPhase } from '../types/curriculum';

const PHASES: CurriculumPhase[] = [
  'Foundations',
  'ML & Deep Learning',
  'LLMs & GenAI Core',
  'Agentic & Production AI',
  'System Design',
];

export const HomePage: React.FC = () => {
  const { completedChapters, solvedProblems } = useApp();
  const allChapters = getAllChapters();
  const totalQuestions = getTotalInterviewQuestions();

  const firstUnfinished =
    allChapters.find((c) => !completedChapters.includes(c.chapter.id)) || allChapters[0];

  return (
    <div className="max-w-5xl mx-auto px-6 py-10">
      {/* Hero */}
      <div className="pb-8 border-b border-slate-200 dark:border-slate-800">
        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/70 dark:border-indigo-800/70 text-xs font-medium text-indigo-700 dark:text-indigo-300 mb-4">
          <Layers className="w-3.5 h-3.5" />
          22 Modules • Python to Production LLMOps & System Design
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
          Generative AI Developer Learning &amp; Interview Preparation
        </h1>
        <p className="mt-3 text-base text-slate-600 dark:text-slate-400 max-w-3xl leading-relaxed">
          A rigorous, first-principles technical handbook for aspiring and senior Generative AI
          Engineers, LLM Engineers, and Applied AI Engineers. Every chapter covers internal
          mechanics, production Python implementations, architecture diagrams, and Beginner-to-Senior
          interview questions.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          {firstUnfinished && (
            <Link
              to={`/module/${firstUnfinished.module.slug}/${firstUnfinished.chapter.id}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium transition-colors"
            >
              {completedChapters.length > 0 ? 'Continue Learning' : 'Start Module 1'}
              <ArrowRight className="w-4 h-4" />
            </Link>
          )}
          <Link
            to="/learning-path"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors"
          >
            <Compass className="w-4 h-4" />
            View Learning Path
          </Link>
          <Link
            to="/coding"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors"
          >
            <Code2 className="w-4 h-4" />
            Python Coding Lab
          </Link>
        </div>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 my-8">
        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <BookOpen className="w-3.5 h-3.5 text-indigo-500" />
            Chapters Completed
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono text-slate-900 dark:text-white">
            {completedChapters.length}
            <span className="text-sm font-normal text-slate-400"> / {allChapters.length}</span>
          </div>
        </div>

        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <HelpCircle className="w-3.5 h-3.5 text-emerald-500" />
            Interview Q&amp;As
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono text-slate-900 dark:text-white">
            {totalQuestions}
          </div>
        </div>

        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Code2 className="w-3.5 h-3.5 text-amber-500" />
            Coding Problems
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono text-slate-900 dark:text-white">
            {solvedProblems.length}
            <span className="text-sm font-normal text-slate-400">
              {' '}
              / {ALL_CODING_PROBLEMS.length}
            </span>
          </div>
        </div>

        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <FolderKanban className="w-3.5 h-3.5 text-violet-500" />
            End-to-End Projects
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono text-slate-900 dark:text-white">
            {ALL_PROJECTS.length}
          </div>
        </div>
      </div>

      {/* Modules by Phase */}
      <div className="space-y-10">
        {PHASES.map((phase) => {
          const mods = ALL_MODULES.filter((m) => m.phase === phase);
          if (mods.length === 0) return null;
          return (
            <section key={phase}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{phase}</h2>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {mods.length} {mods.length === 1 ? 'module' : 'modules'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {mods.map((mod) => {
                  const firstCh = mod.chapters[0];
                  const doneCount = mod.chapters.filter((c) =>
                    completedChapters.includes(c.id)
                  ).length;
                  const allDone = doneCount === mod.chapters.length && mod.chapters.length > 0;

                  return (
                    <Link
                      key={mod.id}
                      to={firstCh ? `/module/${mod.slug}/${firstCh.id}` : '/'}
                      className="group p-5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500/70 bg-white dark:bg-slate-900/40 transition-colors flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-xs font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                            MODULE {String(mod.number).padStart(2, '0')}
                          </span>
                          <div className="flex items-center gap-2">
                            {allDone && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                            <DifficultyBadge level={mod.difficulty} />
                          </div>
                        </div>
                        <h3 className="text-base font-semibold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                          {mod.title}
                        </h3>
                        <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                          {mod.description}
                        </p>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span>
                          {mod.chapters.length} chapters • ~{mod.estimatedHours}h
                        </span>
                        <span className="font-mono">
                          {doneCount}/{mod.chapters.length} done
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
