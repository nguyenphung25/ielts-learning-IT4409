import { useState } from 'react';
import type { Question } from '../../types/practice.ts';

interface Props {
  question: Question;
  onAnswered: (correct: boolean) => void;
}

export default function ClozeQuestion({ question, onAnswered }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const answered = selected !== null;

  return (
    <section className="card space-y-4">
      <p className="muted text-xs font-extrabold tracking-widest">HOÀN THÀNH CÂU</p>
      <p className="text-xl font-bold leading-relaxed sm:text-2xl">{question.prompt}</p>
      <p className="muted text-sm">Gợi ý: {question.hint}</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {question.options.map((option, index) => {
          const correct = option === question.answer;
          const wrong = option === selected && !correct;
          return (
            <button
              key={`${index}-${option}`}
              className={`min-h-12 rounded-xl border px-3 text-left ${
                answered && correct ? 'border-green-400 bg-green-50 dark:bg-green-950'
                  : wrong ? 'border-red-400 bg-red-50 dark:bg-red-950'
                    : 'border-slate-200 hover:border-indigo-400 dark:border-slate-700'
              }`}
              disabled={answered}
              onClick={() => setSelected(option)}
            >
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
