import { useEffect, useRef, useState } from 'react';
import type { Question } from '../../types/practice.ts';

interface Props {
  questions: Question[];
  onFinish: (mistaken: Question[], seconds: number) => void;
}

interface Pick {
  left: string | null;
  right: string | null;
}

const NONE: Pick = { left: null, right: null };

function shuffle<T>(values: T[]): T[] {
  const shuffled = [...values];
  for (let index = shuffled.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  return shuffled;
}

export default function MatchBoard({ questions, onFinish }: Props) {
  const [meanings] = useState(() => shuffle(questions));
  const [pick, setPick] = useState<Pick>(NONE);
  const [wrongPick, setWrongPick] = useState<Pick>(NONE);
  const [matched, setMatched] = useState<string[]>([]);
  const [mistakes, setMistakes] = useState<Record<string, number>>({});
  const [seconds, setSeconds] = useState(0);
  const [startedAt] = useState(() => Date.now());
  const wrongTimer = useRef<number | undefined>(undefined);
  const done = matched.length === questions.length;

  useEffect(() => {
    if (done) return;
    const timer = window.setInterval(() => setSeconds(Math.floor((Date.now() - startedAt) / 1000)), 500);
    return () => window.clearInterval(timer);
  }, [done, startedAt]);

  useEffect(() => () => window.clearTimeout(wrongTimer.current), []);

  function choose(side: keyof Pick, key: string) {
    const next = { ...(wrongPick.left ? NONE : pick), [side]: key };
    window.clearTimeout(wrongTimer.current);
    setWrongPick(NONE);
    if (!next.left || !next.right) {
      setPick(next);
      return;
    }

    setPick(NONE);
    if (next.left !== next.right) {
      const word = next.left;
      setMistakes((current) => ({ ...current, [word]: (current[word] ?? 0) + 1 }));
      setWrongPick(next);
      wrongTimer.current = window.setTimeout(() => setWrongPick(NONE), 600);
      return;
    }

    const nextMatched = [...matched, next.left];
    setMatched(nextMatched);
    if (nextMatched.length === questions.length) {
      const elapsed = Math.round((Date.now() - startedAt) / 1000);
      setSeconds(elapsed);
      onFinish(questions.filter((question) => mistakes[question.key]), elapsed);
    }
  }

  function tile(side: keyof Pick, question: Question) {
    const isMatched = matched.includes(question.key);
    const isWrong = wrongPick[side] === question.key;
    const isPicked = pick[side] === question.key;
    const style = isMatched
      ? 'border-green-400 bg-green-50 text-green-700 opacity-60 dark:bg-green-950 dark:text-green-300'
      : isWrong
        ? 'match-shake border-red-400 bg-red-50 dark:bg-red-950'
        : isPicked
          ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950'
          : 'border-slate-200 hover:border-indigo-400 dark:border-slate-700';
    return (
      <button
        key={question.key}
        type="button"
        aria-pressed={isPicked}
        disabled={isMatched}
        onClick={() => choose(side, question.key)}
        className={`min-h-16 break-words rounded-xl border px-3 py-2 text-sm font-bold transition-colors sm:text-base ${style}`}
      >
        {side === 'left' ? question.prompt : question.hint}
      </button>
    );
  }

  const totalMistakes = Object.values(mistakes).reduce((sum, value) => sum + value, 0);

  return (
    <section className="card mx-auto max-w-3xl space-y-4">
      <style>{`
        @keyframes match-shake { 25% { transform: translateX(-6px); } 75% { transform: translateX(6px); } }
        @media (prefers-reduced-motion: no-preference) { .match-shake { animation: match-shake .2s linear 3; } }
      `}</style>
      <p className="muted text-xs font-extrabold tracking-widest">GHÉP CẶP TỪ – NGHĨA</p>
      <div className="muted flex flex-wrap justify-between gap-2 text-sm font-bold" aria-live="off">
        <span>Đã ghép {matched.length}/{questions.length}</span>
        <span>Sai {totalMistakes} lần</span>
        <span>{seconds} giây</span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:gap-4">
        <div className="flex flex-col gap-2">{questions.map((question) => tile('left', question))}</div>
        <div className="flex flex-col gap-2">{meanings.map((question) => tile('right', question))}</div>
      </div>
    </section>
  );
}
