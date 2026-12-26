import { useState } from 'react';
import type { Question } from '../../types/practice.ts';
import { Feedback, OptionGrid } from './ChoiceQuestion.tsx';

interface Props {
  question: Question;
  onAnswered: (correct: boolean) => void;
}

export default function SentenceChoiceQuestion({ question, onAnswered }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const upgrade = question.mode === 'upgrade';

  return (
    <section className="card space-y-5">
      <p className="muted text-xs font-extrabold tracking-widest">
        {upgrade ? 'THAY TỪ ĐƯỢC TÔ BẰNG TỪ HAY HƠN' : 'CHỌN COLLOCATION ĐÚNG'}
      </p>
      <p className="wrap-anywhere text-xl font-bold leading-relaxed sm:text-2xl">
        {question.prompt.split(/\[\[(.+?)\]\]/).map((part, index) => (index % 2
          ? <mark key={index} className="rounded-lg bg-brand-100 px-1 text-brand-700 dark:bg-brand-900 dark:text-brand-200">{part}</mark>
          : part))}
      </p>
      {!upgrade && <p className="muted text-sm">Nghĩa cần diễn đạt: {question.hint}</p>}
      <OptionGrid question={question} selected={selected} onSelect={setSelected} />
      {selected !== null && (
        <Feedback correct={selected === question.answer} answer={question.answer} explain={question.explain}
          onNext={() => onAnswered(selected === question.answer)} />
      )}
    </section>
  );
}
