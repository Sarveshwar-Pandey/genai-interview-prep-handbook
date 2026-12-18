import React, { useMemo, useState } from 'react';
import { CheckSquare, Square, Layers, ChevronLeft, ChevronRight, Shuffle } from 'lucide-react';
import { INTERVIEW_CHECKLIST, getAllFlashcards } from '../content';
import { useApp } from '../context/AppContext';

export const ChecklistPage: React.FC = () => {
  const { checkedChecklist, toggleChecklistItem } = useApp();
  const [tab, setTab] = useState<'checklist' | 'flashcards'>('checklist');

  const allCards = useMemo(() => getAllFlashcards(), []);
  const [deck, setDeck] = useState(allCards);
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const categories = useMemo(
    () => Array.from(new Set(INTERVIEW_CHECKLIST.map((i) => i.category))),
    []
  );

  const pct =
    INTERVIEW_CHECKLIST.length > 0
      ? Math.round((checkedChecklist.length / INTERVIEW_CHECKLIST.length) * 100)
      : 0;

  const shuffleDeck = () => {
    const copy = [...deck];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    setDeck(copy);
    setCardIdx(0);
    setFlipped(false);
  };

  const currentCard = deck[cardIdx];

  return (
    <div className="max-w-4xl mx-auto px-6 py-10">
      <header className="pb-6 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Interview Prep Checklist &amp; Global Flashcards
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Track readiness across every Senior GenAI interview competency and drill key definitions
            across all 22 modules.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 p-0.5 bg-slate-100 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setTab('checklist')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              tab === 'checklist'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-500'
            }`}
          >
            Checklist ({checkedChecklist.length}/{INTERVIEW_CHECKLIST.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('flashcards')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              tab === 'flashcards'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-500'
            }`}
          >
            Flashcards ({allCards.length})
          </button>
        </div>
      </header>

      {tab === 'checklist' ? (
        <div className="mt-6 space-y-6">
          <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Overall Interview Readiness
              </span>
              <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                {pct}%
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {categories.map((cat) => (
            <section key={cat}>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
                {cat}
              </h2>
              <div className="space-y-2">
                {INTERVIEW_CHECKLIST.filter((i) => i.category === cat).map((item) => {
                  const checked = checkedChecklist.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleChecklistItem(item.id)}
                      className={`w-full text-left p-4 rounded-lg border flex items-start gap-3 transition-colors cursor-pointer ${
                        checked
                          ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/60'
                          : 'bg-white dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900'
                      }`}
                    >
                      {checked ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                      )}
                      <div>
                        <div
                          className={`text-sm font-medium ${
                            checked
                              ? 'line-through text-slate-500 dark:text-slate-400'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {item.title}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {item.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="mt-8 max-w-2xl mx-auto">
          {currentCard && (
            <>
              <div
                onClick={() => setFlipped((f) => !f)}
                className="min-h-[250px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-8 flex flex-col justify-between cursor-pointer hover:border-indigo-400 dark:hover:border-indigo-500 transition-colors"
              >
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1.5 font-medium text-indigo-600 dark:text-indigo-400">
                    <Layers className="w-3.5 h-3.5" />
                    {currentCard.tag}
                  </span>
                  <span>{flipped ? 'Answer' : 'Question — click to flip'}</span>
                </div>

                <div className="my-8 text-center">
                  <p className="text-lg font-medium text-slate-900 dark:text-white leading-relaxed">
                    {flipped ? currentCard.back : currentCard.front}
                  </p>
                </div>

                <div className="text-center text-xs font-mono text-slate-400">
                  {cardIdx + 1} / {deck.length}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setFlipped(false);
                    setCardIdx((i) => (i === 0 ? deck.length - 1 : i - 1));
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-md border border-slate-200 dark:border-slate-800 text-xs font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <ChevronLeft className="w-4 h-4" /> Previous
                </button>
                <button
                  type="button"
                  onClick={shuffleDeck}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-200 dark:border-slate-800 text-xs font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Shuffle className="w-3.5 h-3.5" /> Shuffle Deck
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFlipped(false);
                    setCardIdx((i) => (i + 1) % deck.length);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-md border border-slate-200 dark:border-slate-800 text-xs font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
