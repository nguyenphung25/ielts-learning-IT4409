import { useState } from 'react';
import { Term } from '../ui/Term.tsx';
import type { Question } from '../../types/practice.ts';
import { Feedback, OptionGrid } from './ChoiceQuestion.tsx';

interface Props {
  question: Question;
  onAnswered: (correct: boolean) => void;
}

export default function ClozeQuestion({ question, onAnswered }: Props) {
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <section className="card space-y-4">
      <p className="muted flex items-center gap-1.5 text-xs font-extrabold tracking-widest">
        HOÀN THÀNH CÂU <Term k="cloze" icon />
      </p>
      <p className="wrap-anywhere text-xl font-bold leading-relaxed sm:text-2xl">{question.prompt}</p>
      <p className="muted text-sm">Gợi ý: {question.hint}</p>
      <OptionGrid question={question} selected={selected} onSelect={setSelected} />
      {selected !== null && (
        <Feedback correct={selected === question.answer} answer={question.answer} onNext={() => onAnswered(selected === question.answer)} />
      )}
    </section>
  );
}
