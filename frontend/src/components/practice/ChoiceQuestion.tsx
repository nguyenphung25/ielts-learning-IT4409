import { useEffect, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { cn } from '../../lib/cn.ts';
import { speak } from '../../lib/speak.ts';
import type { Question } from '../../types/practice.ts';

interface Props {
  question: Question;
  onAnswered: (correct: boolean) => void;
}

export function OptionGrid({ question, selected, onSelect }: { question: Question; selected: string | null; onSelect: (option: string) => void }) {
  const answered = selected !== null;

  useEffect(() => {
    if (answered) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const option = question.options[Number(event.key) - 1];
      if (option !== undefined) onSelect(option);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [answered, question.options, onSelect]);

  return (
    <div className="grid grid-cols-1 gap-3 pb-1 sm:grid-cols-2">
      {question.options.map((option, index) => {
        const correct = answered && option === question.answer;
        const wrong = option === selected && !correct;
        return (
          <button
            key={`${index}-${option}`}
            type="button"
            aria-keyshortcuts={String(index + 1)}
            className={cn(
              'press flex min-h-14 items-center gap-3 rounded-2xl border-2 px-3 py-2 text-left font-semibold',
              correct && 'animate-pop border-emerald-500 bg-emerald-50 [--edge:var(--color-emerald-500)] dark:bg-emerald-950',
              wrong && 'animate-shake border-rose-500 bg-rose-50 [--edge:var(--color-rose-500)] dark:bg-rose-950',
              !correct && !wrong && 'border-line bg-surface',
              !answered && 'hover:border-brand-400 hover:bg-brand-50 dark:hover:bg-brand-950',
            )}
            disabled={answered}
            onClick={() => onSelect(option)}
          >
            <kbd className="grid size-7 shrink-0 place-items-center rounded-lg bg-brand-100 font-sans text-xs font-black text-brand-700 dark:bg-brand-900 dark:text-brand-200">
              {index + 1}
            </kbd>
            <span className="wrap-anywhere">{option}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Feedback({ correct, answer, explain, onNext }: { correct: boolean; answer: string; explain?: string; onNext: () => void }) {
  const nextButton = useRef<HTMLButtonElement>(null);

  // Chuyển tiêu điểm sang nút "Tiếp theo" để nhấn Enter là sang câu mới
  useEffect(() => {
    nextButton.current?.focus();
  }, []);

  return (
    <div
      className={cn(
        'animate-slide-up flex flex-col gap-3 rounded-2xl p-3 sm:flex-row sm:items-center sm:justify-between',
        correct
          ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
          : 'bg-rose-50 text-rose-800 dark:bg-rose-950 dark:text-rose-200',
      )}
    >
      <div className="min-w-0">
        <p role="status" className="wrap-anywhere font-display font-extrabold">
          {correct ? 'Chính xác!' : `Chưa đúng — đáp án: ${answer}`}
        </p>
        {explain && <p className="mt-1 whitespace-pre-line text-sm">{explain}</p>}
      </div>
      <button ref={nextButton} className="btn-primary" type="button" onClick={onNext}>Tiếp theo</button>
    </div>
  );
}

export default function ChoiceQuestion({ question, onAnswered }: Props) {
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <section className="card space-y-5">
      <p className="muted text-xs font-extrabold tracking-widest">CHỌN NGHĨA ĐÚNG</p>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="wrap-anywhere text-3xl font-black sm:text-4xl">{question.prompt}</h2>
        {question.ipa && <span className="muted font-ipa">{question.ipa}</span>}
        <button className="btn-ghost !px-3" type="button" aria-label="Nghe từ" onClick={() => speak(question.word, question.audio)}>
          <Volume2 size={18} />
        </button>
      </div>
      <OptionGrid question={question} selected={selected} onSelect={setSelected} />
      {selected !== null && (
        <Feedback correct={selected === question.answer} answer={question.answer} onNext={() => onAnswered(selected === question.answer)} />
      )}
    </section>
  );
}
