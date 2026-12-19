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
  const [audioError, setAudioError] = useState('');
  const answered = selected !== null;

  async function play() {
    setAudioError('');
    try {
      await speak(question.word, question.audio);
    } catch (error) {
      setAudioError(error instanceof Error ? error.message : 'Không thể phát âm từ này.');
    }
  }

  return (
    <section className="question-card card">
      <div className="eyebrow">CHỌN NGHĨA ĐÚNG</div>
      <div className="question-word-row">
        <h2>{question.prompt}</h2>
        {question.ipa && <span className="flashcard__ipa">{question.ipa}</span>}
        <button className="icon-button" type="button" aria-label="Nghe từ" onClick={() => void play()}>
          <Volume2 size={19} />
        </button>
      </div>
      {audioError && <p className="field-error" role="status">{audioError}</p>}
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
