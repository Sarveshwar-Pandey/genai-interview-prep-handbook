import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X, BookOpen, HelpCircle, Code2, FolderKanban } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ALL_MODULES, ALL_CODING_PROBLEMS, ALL_PROJECTS } from '../content';

interface SearchResult {
  type: 'chapter' | 'interview' | 'coding' | 'project';
  title: string;
  subtitle: string;
  path: string;
  badge?: string;
}

export const SearchModal: React.FC = () => {
  const { searchOpen, setSearchOpen } = useApp();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => inputRef.current?.focus(), 30);
    } else {
      setQuery('');
    }
  }, [searchOpen]);

  const results = useMemo<SearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return ALL_MODULES.slice(0, 6).flatMap((m) =>
        m.chapters.slice(0, 1).map((c) => ({
          type: 'chapter' as const,
          title: `${c.number} ${c.title}`,
          subtitle: `Module ${m.number}: ${m.shortTitle}`,
          path: `/module/${m.slug}/${c.id}`,
          badge: c.difficulty,
        }))
      );
    }

    const out: SearchResult[] = [];

    for (const m of ALL_MODULES) {
      for (const c of m.chapters) {
        const hay = `${c.title} ${c.subtitle} ${c.topicsCovered.join(' ')} ${c.keyConcepts.join(' ')}`.toLowerCase();
        if (hay.includes(q)) {
          out.push({
            type: 'chapter',
            title: `${c.number} ${c.title}`,
            subtitle: `Module ${m.number}: ${m.shortTitle}`,
            path: `/module/${m.slug}/${c.id}`,
            badge: c.difficulty,
          });
        }
        for (const iq of c.interviewQuestions) {
          if (
            iq.question.toLowerCase().includes(q) ||
            iq.directAnswer.toLowerCase().includes(q)
          ) {
            out.push({
              type: 'interview',
              title: iq.question,
              subtitle: `${m.shortTitle} → ${c.title}`,
              path: `/module/${m.slug}/${c.id}#interview-questions`,
              badge: iq.level,
            });
          }
        }
      }
    }

    for (const p of ALL_CODING_PROBLEMS) {
      if (
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      ) {
        out.push({
          type: 'coding',
          title: `#${p.number} ${p.title}`,
          subtitle: `Coding Interview • ${p.category}`,
          path: `/coding?problem=${p.id}`,
          badge: p.difficulty,
        });
      }
    }

    for (const proj of ALL_PROJECTS) {
      if (
        proj.title.toLowerCase().includes(q) ||
        proj.summary.toLowerCase().includes(q)
      ) {
        out.push({
          type: 'project',
          title: proj.title,
          subtitle: `Project • ${proj.difficulty}`,
          path: `/projects?id=${proj.id}`,
          badge: proj.difficulty,
        });
      }
    }

    return out.slice(0, 30);
  }, [query]);

  if (!searchOpen) return null;

  const iconFor = (type: SearchResult['type']) => {
    switch (type) {
      case 'chapter':
        return <BookOpen className="w-4 h-4 text-indigo-500 shrink-0" />;
      case 'interview':
        return <HelpCircle className="w-4 h-4 text-emerald-500 shrink-0" />;
      case 'coding':
        return <Code2 className="w-4 h-4 text-amber-500 shrink-0" />;
      case 'project':
        return <FolderKanban className="w-4 h-4 text-violet-500 shrink-0" />;
    }
  };

  const handleSelect = (path: string) => {
    setSearchOpen(false);
    navigate(path);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-slate-950/60 backdrop-blur-xs"
      onClick={() => setSearchOpen(false)}
    >
      <div
        className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search topics, interview questions, Python problems, projects..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
          {results.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              No results found for "{query}". Try searching for RAG, Transformers, LoRA, FastAPI, or LRU Cache.
            </div>
          ) : (
            results.map((r, i) => (
              <button
                key={`${r.path}-${i}`}
                type="button"
                onClick={() => handleSelect(r.path)}
                className="w-full text-left px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="mt-0.5">{iconFor(r.type)}</div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {r.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {r.subtitle}
                    </div>
                  </div>
                </div>
                {r.badge && (
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                    {r.badge}
                  </span>
                )}
              </button>
            ))
          )}
        </div>

        <div className="px-4 py-2 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
          <span>Search across all 22 modules, interview Q&A, coding lab & projects</span>
          <span>ESC to close</span>
        </div>
      </div>
    </div>
  );
};
