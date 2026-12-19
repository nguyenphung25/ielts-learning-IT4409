import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { speak } from '../../lib/speak.ts';
import type { Question } from '../../types/practice.ts';

interface Props {
  question: Question;
  onAnswered: (correct: boolean) => void;
}

export default function ListenQuestion({ question, onAnswered }: Props) {
  const [answer, setAnswer] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [audioError, setAudioError] = useState('');

  async function play() {
    setAudioError('');
    try {
      await speak(question.word, question.audio);
    } catch (error) {
      setAudioError(error instanceof Error ? error.message : 'Không thể phát âm từ này.');
    }
  }

  useEffect(() => {
    void play();
  }, [question.key]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!answer.trim()) return;
    setSubmitted(true);
  }

  const correct = answer.trim().toLocaleLowerCase() === question.answer.trim().toLocaleLowerCase();

  return (
    <section className="question-card card">
      <div className="eyebrow">NGHE VÀ GÕ TỪ</div>
      <p className="listen-instruction">Nghe từ tiếng Anh, sau đó nhập từ bạn nghe được.</p>
      <button className="listen-button" type="button" onClick={() => void play()}>
        <span className="listen-button__icon"><Volume2 size={25} /></span>
        <span>Nghe lại</span>
      </button>
      {audioError && <p className="field-error" role="status">{audioError}</p>}
      <form className="listen-form" onSubmit={submit}>
        <label className="sr-only" htmlFor="listen-answer">Từ bạn nghe được</label>
        <input
          id="listen-answer"
          className="text-input"
          type="text"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="Nhập từ tiếng Anh…"
          value={answer}
          disabled={submitted}
          onChange={(event) => setAnswer(event.target.value)}
        />
        {!submitted ? (
          <button className="button button--primary" type="submit" disabled={!answer.trim()}>Kiểm tra</button>
        ) : (
          <div className={`answer-feedback ${correct ? 'answer-feedback--correct' : 'answer-feedback--wrong'}`}>
            <span>{correct ? 'Chính xác!' : `Đáp án: ${question.answer}`}</span>
            <button className="button button--primary" type="button" onClick={() => onAnswered(correct)}>Tiếp theo</button>
          </div>
        )}
      </form>
    </section>
  );
}
