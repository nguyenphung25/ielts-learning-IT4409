import ChoiceQuestion from './ChoiceQuestion.tsx';
import ClozeQuestion from './ClozeQuestion.tsx';
import ListenQuestion from './ListenQuestion.tsx';
import type { Question } from '../../types/practice.ts';

interface QuestionViewProps {
  question: Question;
  index: number;
  total: number;
  onAnswered: (correct: boolean) => void;
}

export default function QuestionView({ question, index, total, onAnswered }: QuestionViewProps) {
  return (
    <div className="practice-question">
      <div className="question-progress">
        <div className="question-progress__labels"><span>Câu {index + 1} / {total}</span><span>{Math.round(((index + 1) / total) * 100)}%</span></div>
        <div className="progress-track"><span style={{ width: `${((index + 1) / total) * 100}%` }} /></div>
      </div>
      {question.mode === 'choice' && <ChoiceQuestion question={question} onAnswered={onAnswered} />}
      {question.mode === 'cloze' && <ClozeQuestion question={question} onAnswered={onAnswered} />}
      {question.mode === 'listen' && <ListenQuestion question={question} onAnswered={onAnswered} />}
    </div>
  );
}
