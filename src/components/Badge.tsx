import React from 'react';
import type { DifficultyLevel, InterviewLevel } from '../types/curriculum';

type Level = DifficultyLevel | InterviewLevel;

const styles: Record<Level, string> = {
  Beginner:
    'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70',
  Intermediate:
    'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/70',
  Advanced:
    'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
  Expert:
    'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800/70',
  Senior:
    'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800/70',
};

export const DifficultyBadge: React.FC<{ level: Level; className?: string }> = ({
  level,
  className = '',
}) => (
  <span
    className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-md border ${styles[level]} ${className}`}
  >
    {level}
  </span>
);
