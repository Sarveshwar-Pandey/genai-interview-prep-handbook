import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Briefcase,
  CheckCircle2,
  Clock,
  KeyRound,
  Lightbulb,
  ListTree,
} from 'lucide-react';
import { findChapter, getAdjacentChapters } from '../content';
import { useApp } from '../context/AppContext';
import { DifficultyBadge } from '../components/Badge';
import { MarkdownRenderer, extractHeadings } from '../components/MarkdownRenderer';
import { InterviewSection } from '../components/InterviewSection';
import { ChapterPractice } from '../components/ChapterPractice';

export const ChapterPage: React.FC = () => {
  const { moduleSlug, chapterId } = useParams<{ moduleSlug: string; chapterId: string }>();
  const {
    completedChapters,
    toggleChapterComplete,
    bookmarkedChapters,
    toggleBookmark,
  } = useApp();

  const [readProgress, setReadProgress] = useState(0);

  const match = useMemo(
    () => (moduleSlug && chapterId ? findChapter(moduleSlug, chapterId) : undefined),
    [moduleSlug, chapterId]
  );

  const adjacent = useMemo(
    () => (chapterId ? getAdjacentChapters(chapterId) : { prev: undefined, next: undefined }),
    [chapterId]
  );

  const headings = useMemo(
    () => (match ? extractHeadings(match.chapter.content) : []),
    [match]
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [chapterId]);

  useEffect(() => {
    const onScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) {
        setReadProgress(100);
      } else {
        setReadProgress(Math.min(100, Math.max(0, Math.round((scrollTop / docHeight) * 100))));
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [chapterId]);

  if (!match) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Chapter Not Found</h1>
        <p className="mt-2 text-sm text-slate-500">
          The requested chapter could not be located in the curriculum.
        </p>
        <Link
          to="/"
          className="inline-flex items-center gap-2 mt-6 px-4 py-2 rounded-md bg-indigo-600 text-white text-sm font-medium"
        >
          Back to Overview
        </Link>
      </div>
    );
  }

  const { module, chapter } = match;
  const isCompleted = completedChapters.includes(chapter.id);
  const isBookmarked = bookmarkedChapters.includes(chapter.id);

  return (
    <div className="relative">
      {/* Sticky reading progress bar */}
      <div className="fixed top-14 left-0 right-0 h-0.5 bg-transparent z-30 pointer-events-none">
        <div
          className="h-full bg-indigo-600 dark:bg-indigo-400 transition-[width] duration-100"
          style={{ width: `${readProgress}%` }}
        />
      </div>

      <div className="flex items-start">
        {/* Main Content Column */}
        <article className="flex-1 min-w-0 max-w-4xl mx-auto px-6 sm:px-8 py-8">
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-4">
            <Link to="/" className="hover:text-slate-900 dark:hover:text-slate-200">
              Curriculum
            </Link>
            <span>/</span>
            <span className="text-indigo-600 dark:text-indigo-400 font-medium">
              Module {module.number}: {module.shortTitle}
            </span>
          </div>

          {/* Header */}
          <header className="pb-6 border-b border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400">
                Chapter {chapter.number}
              </span>
              <DifficultyBadge level={chapter.difficulty} />
              <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                <Clock className="w-3.5 h-3.5" />
                {chapter.estimatedMinutes} min read
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {chapter.title}
            </h1>
            <p className="mt-2 text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              {chapter.subtitle}
            </p>

            {/* Prerequisites & Action Buttons */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-slate-500 dark:text-slate-400 font-medium">
                  Prerequisites:
                </span>
                {chapter.prerequisites.map((p, i) => (
                  <span
                    key={i}
                    className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800/90 text-slate-700 dark:text-slate-300"
                  >
                    {p}
                  </span>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleBookmark(chapter.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                    isBookmarked
                      ? 'bg-amber-50 border-amber-300 text-amber-800 dark:bg-amber-950/50 dark:border-amber-700 dark:text-amber-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
                  {isBookmarked ? 'Bookmarked' : 'Bookmark'}
                </button>

                <button
                  type="button"
                  onClick={() => toggleChapterComplete(chapter.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                    isCompleted
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {isCompleted ? 'Completed' : 'Mark Complete'}
                </button>
              </div>
            </div>

            {/* Topics covered pills */}
            {chapter.topicsCovered.length > 0 && (
              <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800/70">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Topics Covered in This Chapter
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {chapter.topicsCovered.map((t, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 text-[11px] rounded border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </header>

          {/* Main Markdown Content */}
          <div className="mt-8">
            <MarkdownRenderer content={chapter.content} />
          </div>

          {/* Real-world applications & Common mistakes */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-10">
            {chapter.realWorldApplications.length > 0 && (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-5 bg-slate-50/50 dark:bg-slate-900/40">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2 mb-3">
                  <Briefcase className="w-4 h-4 text-indigo-500" />
                  Real-World Production Applications
                </h3>
                <ul className="space-y-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300 list-disc pl-4">
                  {chapter.realWorldApplications.map((app, i) => (
                    <li key={i}>{app}</li>
                  ))}
                </ul>
              </div>
            )}

            {chapter.commonMistakes.length > 0 && (
              <div className="rounded-lg border border-amber-200/80 dark:border-amber-900/60 p-5 bg-amber-50/40 dark:bg-amber-950/20">
                <h3 className="text-sm font-semibold text-amber-900 dark:text-amber-300 flex items-center gap-2 mb-3">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  Common Pitfalls &amp; Mistakes
                </h3>
                <ul className="space-y-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300 list-disc pl-4">
                  {chapter.commonMistakes.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Interview Questions Section */}
          <InterviewSection
            questions={chapter.interviewQuestions}
            chapterTitle={chapter.title}
          />

          {/* Interactive Quiz & Flashcards */}
          <ChapterPractice quiz={chapter.quiz} flashcards={chapter.flashcards} />

          {/* Prev / Next Navigation */}
          <nav className="mt-12 pt-6 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {adjacent.prev ? (
              <Link
                to={`/module/${adjacent.prev.module.slug}/${adjacent.prev.chapter.id}`}
                className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500 transition-colors flex flex-col"
              >
                <span className="text-xs text-slate-400 flex items-center gap-1">
                  <ArrowLeft className="w-3.5 h-3.5" /> Previous Chapter
                </span>
                <span className="mt-1 text-sm font-medium text-slate-900 dark:text-white">
                  {adjacent.prev.chapter.number} {adjacent.prev.chapter.title}
                </span>
              </Link>
            ) : (
              <div />
            )}

            {adjacent.next && (
              <Link
                to={`/module/${adjacent.next.module.slug}/${adjacent.next.chapter.id}`}
                className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500 transition-colors flex flex-col sm:items-end text-left sm:text-right"
              >
                <span className="text-xs text-slate-400 flex items-center gap-1">
                  Next Chapter <ArrowRight className="w-3.5 h-3.5" />
                </span>
                <span className="mt-1 text-sm font-medium text-slate-900 dark:text-white">
                  {adjacent.next.chapter.number} {adjacent.next.chapter.title}
                </span>
              </Link>
            )}
          </nav>
        </article>

        {/* Right Sidebar (TOC + Key Concepts + Quick Revision + Related Qs) */}
        <aside className="hidden xl:block w-72 shrink-0 sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto border-l border-slate-200 dark:border-slate-800 p-5 space-y-6 text-xs">
          {/* Table of Contents */}
          <div>
            <div className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-[11px] mb-2.5">
              <ListTree className="w-3.5 h-3.5" />
              On This Page
            </div>
            <ul className="space-y-1.5 border-l border-slate-200 dark:border-slate-800">
              {headings.map((h) => (
                <li key={h.id}>
                  <a
                    href={`#${h.id}`}
                    className={`block py-0.5 text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors ${
                      h.level === 2 ? 'pl-3 font-medium' : 'pl-5 text-[11px]'
                    }`}
                  >
                    {h.text}
                  </a>
                </li>
              ))}
              <li>
                <a
                  href="#interview-questions"
                  className="block py-0.5 pl-3 font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Interview Q&amp;A ({chapter.interviewQuestions.length})
                </a>
              </li>
              <li>
                <a
                  href="#practice-section"
                  className="block py-0.5 pl-3 font-medium text-slate-600 dark:text-slate-400 hover:text-indigo-600"
                >
                  Quiz &amp; Flashcards
                </a>
              </li>
            </ul>
          </div>

          {/* Key Concepts */}
          {chapter.keyConcepts.length > 0 && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-[11px] mb-2">
                <KeyRound className="w-3.5 h-3.5" />
                Key Concepts
              </div>
              <div className="flex flex-wrap gap-1.5">
                {chapter.keyConcepts.map((kc, i) => (
                  <span
                    key={i}
                    className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px]"
                  >
                    {kc}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Quick Revision */}
          {chapter.quickRevision.length > 0 && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-[11px] mb-2">
                <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
                Quick Revision
              </div>
              <ul className="space-y-2 text-slate-600 dark:text-slate-400 leading-relaxed list-disc pl-4">
                {chapter.quickRevision.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
