import { useEffect, useState } from 'react';
import {
  Award,
  BrainCircuit,
  CheckCircle2,
  RefreshCw,
  RotateCcw,
  XCircle,
} from 'lucide-react';

export default function QuizTab({
  quizData,
  loading,
  selectedDoc,
  onGenerateQuiz,
}) {
  const [answers, setAnswers] = useState({});

  useEffect(() => {
    setAnswers({});
  }, [quizData]);

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-5 px-4 py-8 sm:px-8">
        <div className="flex items-center gap-3 text-cyan-300">
          <BrainCircuit className="h-5 w-5 animate-pulse" />
          <span className="text-sm font-medium">
            Crafting 5 grounded multiple-choice questions from {selectedDoc}…
          </span>
        </div>
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="space-y-3 rounded-2xl border border-zinc-800 bg-[#111827]/80 p-5"
          >
            <div className="skeleton h-4 w-3/4 rounded" />
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="skeleton h-11 rounded-xl" />
              <div className="skeleton h-11 rounded-xl" />
              <div className="skeleton h-11 rounded-xl" />
              <div className="skeleton h-11 rounded-xl" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (!quizData || !quizData.questions?.length) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center animate-fade-in">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-400/35 bg-cyan-500/10 shadow-neon-cyan">
          <BrainCircuit className="h-7 w-7 text-cyan-300" />
        </div>
        <h2 className="text-xl font-bold text-white">Interactive 5-Question Quiz</h2>
        <p className="mt-2 max-w-md text-sm text-zinc-400">
          {selectedDoc
            ? `Generate a custom 5-question multiple-choice quiz strictly grounded in "${selectedDoc}" with instant explanations.`
            : 'Upload and select a PDF in the sidebar, then click "Generate 5-Q Quiz" to test your mastery.'}
        </p>
        {selectedDoc && (
          <button
            type="button"
            onClick={onGenerateQuiz}
            className="mt-6 inline-flex items-center gap-2 rounded-xl border border-cyan-400/50 bg-cyan-500/20 px-5 py-2.5 text-sm font-semibold text-cyan-100 shadow-neon-cyan transition hover:bg-cyan-500/30 hover:shadow-neon-cyan-strong"
          >
            <BrainCircuit className="h-4 w-4 text-cyan-300" />
            Generate 5-Q Quiz
          </button>
        )}
      </div>
    );
  }

  const questions = quizData.questions;
  const total = questions.length;
  const answeredCount = Object.keys(answers).length;
  const correctCount = questions.reduce(
    (sum, q, idx) => sum + (answers[idx] === q.correct_answer ? 1 : 0),
    0
  );
  const completed = answeredCount === total;
  const percentage = Math.round((correctCount / total) * 100);

  const handleSelect = (qIdx, option) => {
    if (answers[qIdx] !== undefined) return;
    setAnswers((prev) => ({ ...prev, [qIdx]: option }));
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-3xl space-y-6 pb-10">
        {/* Quiz Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-800/90 bg-[#111827]/85 p-4">
          <div className="min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-wider text-cyan-300">
              Active Quiz
            </p>
            <h2 className="truncate text-sm font-semibold text-white">
              {quizData.filename}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/90 px-3 py-1.5 font-mono text-xs">
              <span className="text-zinc-400">Score: </span>
              <span className="font-bold text-cyan-300">
                {correctCount}/{total}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setAnswers({})}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800/70 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-cyan-400/50 hover:text-cyan-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retake
            </button>
            <button
              type="button"
              onClick={onGenerateQuiz}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/25"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              New Quiz
            </button>
          </div>

          {/* Progress bar */}
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-indigo-400 transition-all duration-300"
              style={{ width: `${(answeredCount / total) * 100}%` }}
            />
          </div>
        </div>

        {/* Completion Score Card */}
        {completed && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-cyan-400/45 bg-gradient-to-r from-cyan-500/15 via-indigo-500/15 to-[#111827] p-5 shadow-neon-cyan animate-slide-up">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-400/40 bg-cyan-500/20 text-cyan-300">
                <Award className="h-6 w-6" />
              </div>
              <div>
                <p className="text-lg font-bold text-white">
                  {correctCount}/{total} Correct ({percentage}%)
                </p>
                <p className="text-xs text-zinc-300">
                  {percentage >= 80
                    ? 'Excellent mastery! You are exam-ready.'
                    : percentage >= 60
                      ? 'Solid progress! Review the explanations below to lock it in.'
                      : 'Good first pass — flip through the flashcards and retake!'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAnswers({})}
              className="rounded-xl border border-cyan-300/60 bg-cyan-500/25 px-4 py-2 text-xs font-semibold text-cyan-100 transition hover:bg-cyan-500/35"
            >
              Try Again
            </button>
          </div>
        )}

        {/* Questions */}
        <div className="space-y-4">
          {questions.map((q, qIdx) => {
            const chosen = answers[qIdx];
            const isAnswered = chosen !== undefined;
            const isRight = chosen === q.correct_answer;

            return (
              <div
                key={qIdx}
                className="rounded-2xl border border-zinc-800/90 bg-[#111827]/85 p-5 transition animate-slide-up"
              >
                <div className="mb-4 flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-cyan-400/35 bg-cyan-500/10 font-mono text-xs font-bold text-cyan-300">
                    {qIdx + 1}
                  </span>
                  <h3 className="text-sm font-semibold leading-relaxed text-zinc-100">
                    {q.question}
                  </h3>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  {q.options.map((option, optIdx) => {
                    const isSelected = chosen === option;
                    const isCorrectOption = option === q.correct_answer;
                    const letter = String.fromCharCode(65 + optIdx);

                    let stateClass =
                      'border-zinc-800 bg-zinc-900/75 text-zinc-300 hover:border-cyan-400/50 hover:bg-zinc-800/90 hover:text-white';
                    let icon = null;

                    if (isAnswered) {
                      if (isCorrectOption) {
                        stateClass =
                          'border-emerald-400/70 bg-emerald-500/15 text-emerald-100 shadow-[0_0_16px_rgba(16,185,129,0.18)]';
                        icon = (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                        );
                      } else if (isSelected && !isCorrectOption) {
                        stateClass =
                          'border-rose-400/70 bg-rose-500/15 text-rose-100 shadow-[0_0_16px_rgba(244,63,94,0.18)]';
                        icon = <XCircle className="h-4 w-4 shrink-0 text-rose-400" />;
                      } else {
                        stateClass =
                          'border-zinc-800/60 bg-zinc-900/40 text-zinc-500 opacity-75';
                      }
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={isAnswered}
                        onClick={() => handleSelect(qIdx, option)}
                        className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-3 text-left text-xs leading-relaxed transition-all duration-150 ${stateClass} ${
                          isAnswered ? 'cursor-default' : 'cursor-pointer'
                        }`}
                      >
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-current/25 font-mono text-[10px] font-bold">
                          {letter}
                        </span>
                        <span className="flex-1">{option}</span>
                        {icon}
                      </button>
                    );
                  })}
                </div>

                {isAnswered && (
                  <div
                    className={`mt-4 rounded-xl border p-3.5 text-xs leading-relaxed animate-fade-in ${
                      isRight
                        ? 'border-emerald-500/35 bg-emerald-950/25 text-emerald-100'
                        : 'border-rose-500/35 bg-rose-950/25 text-rose-100'
                    }`}
                  >
                    <p className="mb-1 font-semibold">
                      {isRight ? 'Correct!' : 'Not quite.'}
                    </p>
                    <p className="text-zinc-200/90">{q.explanation}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
