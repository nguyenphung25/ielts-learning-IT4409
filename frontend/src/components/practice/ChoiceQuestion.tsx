import { useState } from 'react';
import { Volume2 } from 'lucide-react';
import { speak } from '../../lib/speak.ts';
import type { Question } from '../../types/practice.ts';

interface Props {
  question: Question;
  onAnswered: (correct: boolean) => void;
}

export default function ChoiceQuestion({ question, onAnswered }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const answered = selected !== null;

  return (
    <section className="card space-y-5">
      <p className="muted text-xs font-extrabold tracking-widest">CHỌN NGHĨA ĐÚNG</p>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="wrap-anywhere text-3xl font-black sm:text-4xl">{question.prompt}</h2>
        {question.ipa && <span className="muted font-mono">{question.ipa}</span>}
        <button className="btn-ghost !min-h-10 !px-3" type="button" aria-label="Nghe từ" onClick={() => speak(question.word, question.audio)}>
          <Volume2 size={18} />
        </button>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {question.options.map((option, index) => {
          const correct = option === question.answer;
          const wrong = option === selected && !correct;
          return (
            <button
              key={`${index}-${option}`}
              className={`flex min-h-14 items-center gap-3 rounded-xl border px-3 text-left ${
                answered && correct ? 'border-green-400 bg-green-50 dark:bg-green-950'
                  : wrong ? 'border-red-400 bg-red-50 dark:bg-red-950'
                    : 'border-slate-200 hover:border-indigo-400 dark:border-slate-700'
              }`}
              disabled={answered}
              onClick={() => setSelected(option)}
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-indigo-100 text-xs font-black text-indigo-700 dark:bg-indigo-900 dark:text-indigo-200">
                {String.fromCharCode(65 + index)}
              </span>
              {option}
            </button>
          );
        })}
      </div>
      {answered && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className={selected === question.answer ? 'font-bold text-green-700 dark:text-green-300' : 'font-bold text-red-700 dark:text-red-300'}>
            {selected === question.answer ? 'Chính xác!' : `Chưa đúng — đáp án: ${question.answer}`}
          </p>
          <button className="btn-primary" onClick={() => onAnswered(selected === question.answer)}>Tiếp theo</button>
        </div>
      )}
    </section>
  );
}
