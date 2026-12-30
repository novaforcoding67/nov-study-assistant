import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Layers,
  RefreshCw,
  RotateCw,
  Shuffle,
} from 'lucide-react';

export default function FlashcardsTab({
  flashcardsData,
  loading,
  selectedDoc,
  onGenerateFlashcards,
}) {
  const [cards, setCards] = useState([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [mastered, setMastered] = useState({});

  useEffect(() => {
    setCards(flashcardsData?.flashcards || []);
    setIndex(0);
    setFlipped(false);
    setMastered({});
  }, [flashcardsData]);

  const goPrev = useCallback(() => {
    setFlipped(false);
    setIndex((prev) => (prev > 0 ? prev - 1 : Math.max(cards.length - 1, 0)));
  }, [cards.length]);

  const goNext = useCallback(() => {
    setFlipped(false);
    setIndex((prev) => (prev < cards.length - 1 ? prev + 1 : 0));
  }, [cards.length]);

  const toggleFlip = useCallback(() => {
    setFlipped((prev) => !prev);
  }, []);

  useEffect(() => {
    if (!cards.length) return;
    const handleKey = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
      if (e.key === 'ArrowRight') goNext();
      else if (e.key === 'ArrowLeft') goPrev();
      else if (e.key === ' ') {
        e.preventDefault();
        toggleFlip();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [cards.length, goNext, goPrev, toggleFlip]);

  const shuffleDeck = () => {
    const copy = [...cards];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    setCards(copy);
    setIndex(0);
    setFlipped(false);
    setMastered({});
  };

  if (loading) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-12">
        <div className="mb-5 flex items-center gap-2.5 text-indigo-300">
          <Layers className="h-5 w-5 animate-pulse" />
          <span className="text-sm font-medium">
            Building 3D flashcard deck from {selectedDoc}…
          </span>
        </div>
        <div className="skeleton h-80 w-full max-w-xl rounded-3xl border border-indigo-400/20" />
      </div>
    );
  }

  if (!cards.length) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center animate-fade-in">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-indigo-400/35 bg-indigo-500/10 shadow-neon-indigo">
          <Layers className="h-7 w-7 text-indigo-300" />
        </div>
        <h2 className="text-xl font-bold text-white">3D Flip-Card Study Deck</h2>
        <p className="mt-2 max-w-md text-sm text-zinc-400">
          {selectedDoc
            ? `Distill "${selectedDoc}" into 5 crisp, high-yield flashcards with exact page references.`
            : 'Upload and select a PDF in the sidebar, then click "Generate Flashcards" to create an interactive deck.'}
        </p>
        {selectedDoc && (
          <button
            type="button"
            onClick={onGenerateFlashcards}
            className="mt-6 inline-flex items-center gap-2 rounded-xl border border-indigo-400/50 bg-indigo-500/20 px-5 py-2.5 text-sm font-semibold text-indigo-100 shadow-neon-indigo transition hover:bg-indigo-500/30 hover:shadow-neon-indigo-strong"
          >
            <Layers className="h-4 w-4 text-indigo-300" />
            Generate Flashcards
          </button>
        )}
      </div>
    );
  }

  const current = cards[index];
  const isMastered = Boolean(mastered[current.front]);
  const masteredCount = Object.values(mastered).filter(Boolean).length;

  return (
    <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto px-4 py-8 sm:px-8">
      <div className="w-full max-w-2xl space-y-6">
        {/* Top Metadata Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800/90 bg-[#111827]/85 px-4 py-3">
          <div className="min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-wider text-indigo-300">
              Flashcard Deck
            </p>
            <p className="truncate text-sm font-semibold text-white">
              {flashcardsData.filename}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-lg border border-zinc-800 bg-zinc-900/90 px-2.5 py-1 font-mono text-xs text-zinc-300">
              <span className="font-bold text-indigo-300">{masteredCount}</span>/{cards.length}{' '}
              mastered
            </span>
            <button
              type="button"
              onClick={shuffleDeck}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800/70 px-2.5 py-1 text-xs font-medium text-zinc-200 transition hover:border-indigo-400/50 hover:text-indigo-200"
              title="Shuffle deck"
            >
              <Shuffle className="h-3.5 w-3.5" />
              Shuffle
            </button>
            <button
              type="button"
              onClick={onGenerateFlashcards}
              className="inline-flex items-center gap-1 rounded-lg border border-indigo-400/40 bg-indigo-500/15 px-2.5 py-1 text-xs font-medium text-indigo-200 transition hover:bg-indigo-500/25"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Regenerate
            </button>
          </div>
        </div>

        {/* 3D Flip Card */}
        <div
          className="flip-scene h-80 w-full cursor-pointer select-none sm:h-[22rem]"
          onClick={toggleFlip}
          role="button"
          tabIndex={0}
          aria-label={flipped ? 'Show front of flashcard' : 'Show back of flashcard'}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              toggleFlip();
            }
          }}
        >
          <div className={`flip-card h-full w-full ${flipped ? 'is-flipped' : ''}`}>
            {/* Front Face */}
            <div className="flip-face flex flex-col justify-between rounded-3xl border border-cyan-400/40 bg-gradient-to-br from-[#111827] via-[#0e1525] to-[#09090b] p-7 shadow-neon-cyan">
              <div className="flex items-center justify-between">
                <span className="rounded-full border border-cyan-400/35 bg-cyan-500/10 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-widest text-cyan-300">
                  Question / Concept
                </span>
                <span className="font-mono text-xs text-zinc-500">
                  {index + 1} / {cards.length}
                </span>
              </div>

              <div className="my-auto px-2 text-center">
                <p className="text-lg font-semibold leading-relaxed text-zinc-50 sm:text-2xl">
                  {current.front}
                </p>
              </div>

              <div className="flex items-center justify-center gap-1.5 text-xs text-zinc-500">
                <RotateCw className="h-3.5 w-3.5 text-cyan-400" />
                Click card or press Space to reveal answer
              </div>
            </div>

            {/* Back Face */}
            <div className="flip-face flip-face-back flex flex-col justify-between rounded-3xl border border-indigo-400/50 bg-gradient-to-br from-[#151833] via-[#111827] to-[#09090b] p-7 shadow-neon-indigo">
              <div className="flex items-center justify-between">
                <span className="rounded-full border border-indigo-400/40 bg-indigo-500/15 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-widest text-indigo-300">
                  Grounded Answer
                </span>
                <span className="font-mono text-xs text-zinc-500">
                  {index + 1} / {cards.length}
                </span>
              </div>

              <div className="my-auto px-2 text-center">
                <p className="text-base leading-relaxed text-indigo-50 sm:text-xl">
                  {current.back}
                </p>
              </div>

              <div className="flex items-center justify-center gap-1.5 text-xs text-zinc-500">
                <RotateCw className="h-3.5 w-3.5 text-indigo-400" />
                Click card to flip back
              </div>
            </div>
          </div>
        </div>

        {/* Deck Controls */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={goPrev}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-[#111827] px-4 py-2.5 text-sm font-medium text-zinc-200 transition hover:border-cyan-400/50 hover:text-cyan-200"
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </button>

          <div className="flex flex-col items-center gap-2.5">
            <div className="flex items-center gap-2">
              {cards.map((c, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setFlipped(false);
                    setIndex(idx);
                  }}
                  aria-label={`Go to card ${idx + 1}`}
                  className={`h-2 rounded-full transition-all duration-200 ${
                    idx === index
                      ? 'w-7 bg-gradient-to-r from-cyan-400 to-indigo-400'
                      : mastered[c.front]
                        ? 'w-2 bg-emerald-400/70'
                        : 'w-2 bg-zinc-700 hover:bg-zinc-500'
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() =>
                setMastered((prev) => ({ ...prev, [current.front]: !prev[current.front] }))
              }
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-medium transition ${
                isMastered
                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                  : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-emerald-400/40 hover:text-emerald-200'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {isMastered ? 'Mastered' : 'Mark Mastered'}
            </button>
          </div>

          <button
            type="button"
            onClick={goNext}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-[#111827] px-4 py-2.5 text-sm font-medium text-zinc-200 transition hover:border-indigo-400/50 hover:text-indigo-200"
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <p className="text-center text-[11px] text-zinc-600">
          Keyboard shortcuts: <kbd className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-zinc-400">←</kbd>{' '}
          <kbd className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-zinc-400">→</kbd> navigate •{' '}
          <kbd className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-zinc-400">Space</kbd> flip
        </p>
      </div>
    </div>
  );
}
