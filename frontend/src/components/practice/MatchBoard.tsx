import { useEffect, useRef, useState } from 'react';
import { Timer } from 'lucide-react';
import { cn } from '../../lib/cn.ts';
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
    return (
      <button
        key={question.key}
        type="button"
        aria-pressed={isPicked}
        disabled={isMatched}
        onClick={() => choose(side, question.key)}
        className={cn(
          'press min-h-16 wrap-anywhere rounded-2xl border-2 px-3 py-2 text-sm font-bold sm:text-base',
          side === 'left' && 'font-display font-extrabold',
          isMatched && 'animate-pop border-emerald-400 bg-emerald-50 text-emerald-700 opacity-60 [--edge:var(--color-emerald-400)] dark:bg-emerald-950 dark:text-emerald-300',
          isWrong && 'animate-shake border-rose-500 bg-rose-50 text-rose-700 [--edge:var(--color-rose-500)] dark:bg-rose-950 dark:text-rose-200',
          isPicked && 'border-brand-500 bg-brand-50 text-brand-700 [--edge:var(--color-brand-500)] dark:bg-brand-950 dark:text-brand-200',
          !isMatched && !isWrong && !isPicked && 'border-line bg-surface hover:border-brand-400',
        )}
      >
        {side === 'left' ? question.prompt : question.hint}
      </button>
    );
  }

  const totalMistakes = Object.values(mistakes).reduce((sum, value) => sum + value, 0);

  return (
    <section className="card mx-auto max-w-3xl space-y-4">
      <p className="muted text-xs font-extrabold tracking-widest">{questions[0]?.mode === 'synonym' ? 'GHÉP CẶP TỪ ĐỒNG NGHĨA' : 'GHÉP CẶP TỪ – NGHĨA'}</p>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5 tabular-nums">
          <Timer size={16} className="text-brand-600" /> {seconds} giây
        </span>
        <span className="rounded-full bg-emerald-100 px-3 py-1.5 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" role="status">
          Đã ghép {matched.length}/{questions.length}
        </span>
        <span className="muted">Sai {totalMistakes} lần</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-surface-3">
        <div className="shine h-full rounded-full bg-brand transition-all duration-500" style={{ width: `${(matched.length / questions.length) * 100}%` }} />
      </div>
      <div className="grid grid-cols-2 gap-2 pb-1 sm:gap-4">
        <div className="flex flex-col gap-3">{questions.map((question) => tile('left', question))}</div>
        <div className="flex flex-col gap-3">{meanings.map((question) => tile('right', question))}</div>
      </div>
    </section>
  );
}
