import React, { useState } from 'react';
import { CheckCircle2, XCircle, RotateCcw, Layers, BrainCircuit, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Flashcard, QuizQuestion } from '../types/curriculum';

interface ChapterPracticeProps {
  quiz: QuizQuestion[];
  flashcards: Flashcard[];
}

export const ChapterPractice: React.FC<ChapterPracticeProps> = ({ quiz, flashcards }) => {
  const [tab, setTab] = useState<'quiz' | 'flashcards'>('quiz');
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  if (quiz.length === 0 && flashcards.length === 0) return null;

  const answeredCount = Object.keys(answers).length;
  const correctCount = quiz.filter((q) => answers[q.id] === q.correctIndex).length;

  const currentCard = flashcards[cardIndex];

  return (
    <section id="practice-section" className="mt-12 pt-8 border-t border-slate-200 dark:border-slate-800 scroll-mt-24">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <BrainCircuit className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          Active Recall & Self-Check
        </h2>
        <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 p-0.5 bg-slate-100/70 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setTab('quiz')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              tab === 'quiz'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Quiz ({quiz.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('flashcards')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              tab === 'flashcards'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Flashcards ({flashcards.length})
          </button>
        </div>
      </div>

      {tab === 'quiz' && quiz.length > 0 && (
        <div className="space-y-4">
          {answeredCount > 0 && (
            <div className="flex items-center justify-between px-4 py-2.5 rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
              <span className="text-slate-700 dark:text-slate-300 font-medium">
                Score: {correctCount} / {quiz.length} ({Math.round((correctCount / quiz.length) * 100)}%)
              </span>
              <button
                type="button"
                onClick={() => setAnswers({})}
                className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset Quiz
              </button>
            </div>
          )}

          {quiz.map((q, qIdx) => {
            const picked = answers[q.id];
            const isAnswered = picked !== undefined;
            return (
              <div
                key={q.id}
                className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 bg-white dark:bg-slate-900/40"
              >
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100 mb-3">
                  {qIdx + 1}. {q.question}
                </p>
                <div className="space-y-2">
                  {q.options.map((opt, idx) => {
                    const isCorrect = idx === q.correctIndex;
                    const isSelected = picked === idx;
                    let cls =
                      'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300';
                    if (isAnswered) {
                      if (isCorrect) {
                        cls =
                          'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200';
                      } else if (isSelected) {
                        cls =
                          'border-rose-400 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200';
                      } else {
                        cls = 'border-slate-200 dark:border-slate-800 opacity-60';
                      }
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={isAnswered}
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: idx }))}
                        className={`w-full text-left px-3.5 py-2.5 rounded-md border text-sm flex items-center justify-between gap-2 transition-colors ${
                          isAnswered ? 'cursor-default' : 'cursor-pointer'
                        } ${cls}`}
                      >
                        <span>{opt}</span>
                        {isAnswered && isCorrect && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        )}
                        {isAnswered && isSelected && !isCorrect && (
                          <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
                {isAnswered && (
                  <p className="mt-3 text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-900 p-3 rounded border border-slate-200/70 dark:border-slate-800">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Explanation:{' '}
                    </span>
                    {q.explanation}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === 'flashcards' && currentCard && (
        <div className="max-w-2xl">
          <div
            onClick={() => setFlipped((f) => !f)}
            className="min-h-[200px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-6 flex flex-col justify-between cursor-pointer hover:border-indigo-400 dark:hover:border-indigo-500 transition-colors"
          >
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="inline-flex items-center gap-1 font-medium text-indigo-600 dark:text-indigo-400">
                <Layers className="w-3.5 h-3.5" />
                {currentCard.tag}
              </span>
              <span>
                {flipped ? 'Answer (click to flip back)' : 'Prompt (click to reveal)'}
              </span>
            </div>

            <div className="my-6 text-center">
              <p className="text-base font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
                {flipped ? currentCard.back : currentCard.front}
              </p>
            </div>

            <div className="text-center text-xs text-slate-400">
              Card {cardIndex + 1} of {flashcards.length}
            </div>
          </div>

          <div className="flex items-center justify-between mt-3">
            <button
              type="button"
              onClick={() => {
                setFlipped(false);
                setCardIndex((i) => (i === 0 ? flashcards.length - 1 : i - 1));
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-800 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Previous
            </button>
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className="px-3 py-1.5 rounded-md bg-slate-900 dark:bg-indigo-600 text-white text-xs font-medium cursor-pointer"
            >
              Flip Card
            </button>
            <button
              type="button"
              onClick={() => {
                setFlipped(false);
                setCardIndex((i) => (i + 1) % flashcards.length);
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-800 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
