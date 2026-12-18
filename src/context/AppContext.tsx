import React, { createContext, useContext, useEffect, useState } from 'react';

interface AppState {
  darkMode: boolean;
  toggleDarkMode: () => void;
  completedChapters: string[];
  toggleChapterComplete: (chapterId: string) => void;
  bookmarkedChapters: string[];
  toggleBookmark: (chapterId: string) => void;
  solvedProblems: string[];
  toggleProblemSolved: (problemId: string) => void;
  checkedChecklist: string[];
  toggleChecklistItem: (itemId: string) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  mobileNavOpen: boolean;
  setMobileNavOpen: (open: boolean) => void;
}

const AppContext = createContext<AppState | undefined>(undefined);

function loadArray(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('genai_dark_mode');
      if (saved !== null) return JSON.parse(saved);
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  });

  const [completedChapters, setCompletedChapters] = useState<string[]>(() =>
    loadArray('genai_completed_chapters')
  );
  const [bookmarkedChapters, setBookmarkedChapters] = useState<string[]>(() =>
    loadArray('genai_bookmarked_chapters')
  );
  const [solvedProblems, setSolvedProblems] = useState<string[]>(() =>
    loadArray('genai_solved_problems')
  );
  const [checkedChecklist, setCheckedChecklist] = useState<string[]>(() =>
    loadArray('genai_checked_checklist')
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('genai_dark_mode', JSON.stringify(darkMode));
  }, [darkMode]);

  useEffect(() => {
    localStorage.setItem('genai_completed_chapters', JSON.stringify(completedChapters));
  }, [completedChapters]);

  useEffect(() => {
    localStorage.setItem('genai_bookmarked_chapters', JSON.stringify(bookmarkedChapters));
  }, [bookmarkedChapters]);

  useEffect(() => {
    localStorage.setItem('genai_solved_problems', JSON.stringify(solvedProblems));
  }, [solvedProblems]);

  useEffect(() => {
    localStorage.setItem('genai_checked_checklist', JSON.stringify(checkedChecklist));
  }, [checkedChecklist]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setMobileNavOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleItem = (
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    id: string
  ) => {
    setter((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <AppContext.Provider
      value={{
        darkMode,
        toggleDarkMode: () => setDarkMode((d) => !d),
        completedChapters,
        toggleChapterComplete: (id) => toggleItem(setCompletedChapters, id),
        bookmarkedChapters,
        toggleBookmark: (id) => toggleItem(setBookmarkedChapters, id),
        solvedProblems,
        toggleProblemSolved: (id) => toggleItem(setSolvedProblems, id),
        checkedChecklist,
        toggleChecklistItem: (id) => toggleItem(setCheckedChecklist, id),
        searchOpen,
        setSearchOpen,
        mobileNavOpen,
        setMobileNavOpen,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppState {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
