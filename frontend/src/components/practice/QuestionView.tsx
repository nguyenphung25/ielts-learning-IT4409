import ChoiceQuestion from './ChoiceQuestion.tsx';
import ClozeQuestion from './ClozeQuestion.tsx';
import ListenQuestion from './ListenQuestion.tsx';
import SentenceChoiceQuestion from './SentenceChoiceQuestion.tsx';
import SpellingQuestion from './SpellingQuestion.tsx';
import type { Question } from '../../types/practice.ts';

interface Props {
  question: Question;
  index: number;
  total: number;
  onAnswered: (correct: boolean) => void;
}

export default function QuestionView({ question, index, total, onAnswered }: Props) {
  const progress = Math.round(((index + 1) / total) * 100);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <div className="muted mb-2 flex justify-between text-sm font-bold">
          <span>Câu {index + 1} / {total}</span><span>{progress}%</span>
        </div>
        <div
          className="h-3 overflow-hidden rounded-full bg-surface-3"
          role="progressbar"
          aria-label="Tiến độ bài luyện"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
          <div className="shine h-full rounded-full bg-brand transition-all duration-500" style={{ width: `${progress}%` }} />
        </div>
      </div>
      <div key={question.key} className="animate-slide-up">
        {question.mode === 'choice' && <ChoiceQuestion question={question} onAnswered={onAnswered} />}
        {question.mode === 'cloze' && <ClozeQuestion question={question} onAnswered={onAnswered} />}
        {question.mode === 'listen' && <ListenQuestion question={question} onAnswered={onAnswered} />}
        {(question.mode === 'spelling' || question.mode === 'wordform') && <SpellingQuestion question={question} onAnswered={onAnswered} />}
        {(question.mode === 'collocation' || question.mode === 'upgrade') && <SentenceChoiceQuestion question={question} onAnswered={onAnswered} />}
      </div>
    </div>
  );
}
