import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BookOpen,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Code2,
  Compass,
  FolderKanban,
  ListChecks,
  Menu,
  Moon,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ALL_MODULES, getAllChapters } from '../content';
import { SearchModal } from './SearchModal';

export const Layout: React.FC = () => {
  const {
    darkMode,
    toggleDarkMode,
    completedChapters,
    bookmarkedChapters,
    setSearchOpen,
    mobileNavOpen,
    setMobileNavOpen,
  } = useApp();

  const location = useLocation();
  const [sidebarTab, setSidebarTab] = useState<'all' | 'bookmarks'>('all');
  const [expandedModules, setExpandedModules] = useState<string[]>(() =>
    ALL_MODULES.slice(0, 3).map((m) => m.id)
  );

  const allChapters = getAllChapters();
  const totalChapters = allChapters.length;
  const progressPct =
    totalChapters > 0 ? Math.round((completedChapters.length / totalChapters) * 100) : 0;

  const toggleModule = (id: string) => {
    setExpandedModules((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const navLinks = [
    { to: '/', label: 'Overview', icon: BookOpen },
    { to: '/learning-path', label: 'Learning Path', icon: Compass },
    { to: '/coding', label: 'Coding Lab', icon: Code2 },
    { to: '/projects', label: 'Projects', icon: FolderKanban },
    { to: '/checklist', label: 'Prep & Flashcards', icon: ListChecks },
  ];

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Progress Card */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between text-xs mb-1.5">
          <span className="font-medium text-slate-700 dark:text-slate-300">
            Curriculum Progress
          </span>
          <span className="font-mono text-indigo-600 dark:text-indigo-400 font-semibold">
            {progressPct}%
          </span>
        </div>
        <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-indigo-600 dark:bg-indigo-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
          {completedChapters.length} of {totalChapters} chapters completed
        </div>

        {/* Filter toggle */}
        <div className="mt-3 grid grid-cols-2 gap-1 p-0.5 rounded-md bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setSidebarTab('all')}
            className={`py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
              sidebarTab === 'all'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            All Modules
          </button>
          <button
            type="button"
            onClick={() => setSidebarTab('bookmarks')}
            className={`py-1 text-xs font-medium rounded transition-colors cursor-pointer flex items-center justify-center gap-1 ${
              sidebarTab === 'bookmarks'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Bookmark className="w-3 h-3" />
            Saved ({bookmarkedChapters.length})
          </button>
        </div>
      </div>

      {/* Module Tree */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {sidebarTab === 'bookmarks' ? (
          bookmarkedChapters.length === 0 ? (
            <div className="text-center py-8 px-3 text-xs text-slate-500 dark:text-slate-400">
              No bookmarked chapters yet. Click the bookmark button on any chapter to save it here.
            </div>
          ) : (
            <div className="space-y-1">
              {allChapters
                .filter((c) => bookmarkedChapters.includes(c.chapter.id))
                .map(({ module, chapter }) => {
                  const active = location.pathname === `/module/${module.slug}/${chapter.id}`;
                  return (
                    <Link
                      key={chapter.id}
                      to={`/module/${module.slug}/${chapter.id}`}
                      onClick={() => setMobileNavOpen(false)}
                      className={`block px-3 py-2 rounded-md text-xs transition-colors ${
                        active
                          ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-medium'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <div className="font-medium truncate">
                        {chapter.number} {chapter.title}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        M{module.number}: {module.shortTitle}
                      </div>
                    </Link>
                  );
                })}
            </div>
          )
        ) : (
          ALL_MODULES.map((mod) => {
            const isActiveMod = location.pathname.startsWith(`/module/${mod.slug}`);
            const isOpen = expandedModules.includes(mod.id) || isActiveMod;
            const modCompleted = mod.chapters.filter((c) =>
              completedChapters.includes(c.id)
            ).length;

            return (
              <div key={mod.id} className="select-none">
                <button
                  type="button"
                  onClick={() => toggleModule(mod.id)}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-left text-xs font-medium transition-colors cursor-pointer ${
                    isActiveMod
                      ? 'text-indigo-700 dark:text-indigo-300 bg-indigo-50/70 dark:bg-indigo-950/40'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {isOpen ? (
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    )}
                    <span className="font-mono text-[11px] text-slate-400 shrink-0">
                      {String(mod.number).padStart(2, '0')}
                    </span>
                    <span className="truncate">{mod.shortTitle}</span>
                  </div>
                  <span className="text-[10px] font-mono text-slate-400 shrink-0">
                    {modCompleted}/{mod.chapters.length}
                  </span>
                </button>

                {isOpen && (
                  <div className="ml-4 pl-2.5 mt-1 mb-2 border-l border-slate-200 dark:border-slate-800 space-y-0.5">
                    {mod.chapters.map((ch) => {
                      const active = location.pathname === `/module/${mod.slug}/${ch.id}`;
                      const done = completedChapters.includes(ch.id);
                      return (
                        <Link
                          key={ch.id}
                          to={`/module/${mod.slug}/${ch.id}`}
                          onClick={() => setMobileNavOpen(false)}
                          className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-xs transition-colors ${
                            active
                              ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-medium'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100/70 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <span className="truncate">
                            <span className="font-mono text-[11px] opacity-60 mr-1.5">
                              {ch.number}
                            </span>
                            {ch.title}
                          </span>
                          {done && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          )}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </nav>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top Header */}
      <header className="sticky top-0 z-40 h-14 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md">
        <div className="h-full max-w-[1600px] mx-auto px-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(!mobileNavOpen)}
              className="lg:hidden p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Toggle navigation"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <Link to="/" className="flex items-center gap-2 font-semibold text-sm tracking-tight">
              <div className="w-7 h-7 rounded-md bg-indigo-600 text-white flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </div>
              <span className="hidden sm:inline text-slate-900 dark:text-white">
                GenAI Engineering Handbook
              </span>
              <span className="sm:hidden text-slate-900 dark:text-white">GenAI Docs</span>
            </Link>
          </div>

          {/* Primary Nav */}
          <nav className="hidden md:flex items-center gap-1">
            {navLinks.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900'
                  }`
                }
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </NavLink>
            ))}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Search docs...</span>
              <kbd className="hidden md:inline px-1.5 py-0.5 text-[10px] font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded">
                Ctrl K
              </kbd>
            </button>

            <button
              type="button"
              onClick={toggleDarkMode}
              className="p-2 rounded-md border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Toggle dark mode"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-30 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-950 border-r border-slate-200 dark:border-slate-800 pt-14 flex flex-col h-full z-40">
            <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap gap-1 md:hidden">
              {navLinks.map(({ to, label }) => (
                <Link
                  key={to}
                  to={to}
                  onClick={() => setMobileNavOpen(false)}
                  className="px-2.5 py-1 rounded text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  {label}
                </Link>
              ))}
            </div>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Body Shell */}
      <div className="flex-1 max-w-[1600px] w-full mx-auto flex">
        {/* Desktop Left Sidebar */}
        <aside className="hidden lg:block w-72 shrink-0 border-r border-slate-200 dark:border-slate-800 sticky top-14 h-[calc(100vh-3.5rem)]">
          {sidebarContent}
        </aside>

        {/* Main View */}
        <main className="flex-1 min-w-0">
          <Outlet />
        </main>
      </div>

      <SearchModal />
    </div>
  );
};
