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
    <section className="question-card card">
      <div className="eyebrow">HOÀN THÀNH CÂU</div>
      <p className="cloze-prompt">{question.prompt}</p>
      <p className="cloze-hint">Gợi ý: {question.hint}</p>
      <div className="answer-grid">
        {question.options.map((option, index) => {
          const isCorrect = option === question.answer;
          const isSelected = option === selected;
          return (
            <button
              className={`answer-option ${answered && isCorrect ? 'answer-option--correct' : ''} ${answered && isSelected && !isCorrect ? 'answer-option--wrong' : ''}`}
              type="button"
              key={`${index}-${option}`}
              disabled={answered}
              onClick={() => setSelected(option)}
            >
              <span className="answer-option__letter">{String.fromCharCode(65 + index)}</span>{option}
            </button>
          );
        })}
      </div>
      {answered && (
        <div className={`answer-feedback ${selected === question.answer ? 'answer-feedback--correct' : 'answer-feedback--wrong'}`}>
          <span>{selected === question.answer ? 'Chính xác!' : `Chưa đúng — đáp án: ${question.answer}`}</span>
          <button className="button button--primary" onClick={() => onAnswered(selected === question.answer)}>Tiếp theo</button>
        </div>
      )}
    </section>
  );
}
