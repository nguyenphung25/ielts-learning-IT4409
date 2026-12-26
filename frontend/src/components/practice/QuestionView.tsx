import ChoiceQuestion from './ChoiceQuestion.tsx';
import ClozeQuestion from './ClozeQuestion.tsx';
import ListenQuestion from './ListenQuestion.tsx';
import SpellingQuestion from './SpellingQuestion.tsx';
import type { Question } from '../../types/practice.ts';

interface Props {
  question: Question;
  index: number;
  total: number;
  onAnswered: (correct: boolean) => void;
}

export default function QuestionView({ question, index, total, onAnswered }: Props) {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <div className="muted mb-2 flex justify-between text-sm font-bold">
          <span>Câu {index + 1} / {total}</span><span>{Math.round(((index + 1) / total) * 100)}%</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div className="h-full rounded-full bg-indigo-600" style={{ width: `${((index + 1) / total) * 100}%` }} />
        </div>
      </div>
      {question.mode === 'choice' && <ChoiceQuestion question={question} onAnswered={onAnswered} />}
      {question.mode === 'cloze' && <ClozeQuestion question={question} onAnswered={onAnswered} />}
      {question.mode === 'listen' && <ListenQuestion question={question} onAnswered={onAnswered} />}
      {question.mode === 'spelling' && <SpellingQuestion question={question} onAnswered={onAnswered} />}
    </div>
  );
}
