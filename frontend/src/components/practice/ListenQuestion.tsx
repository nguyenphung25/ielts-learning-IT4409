import { useEffect, useState, type FormEvent } from 'react';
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

  useEffect(() => {
    speak(question.word, question.audio);
  }, [question.key, question.word, question.audio]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (answer.trim()) setSubmitted(true);
  }

  const correct = answer.trim().toLocaleLowerCase() === question.answer.trim().toLocaleLowerCase();

  return (
    <section className="card space-y-5">
      <p className="muted text-xs font-extrabold tracking-widest">NGHE VÀ GÕ TỪ</p>
      <p className="muted">Nghe từ tiếng Anh, sau đó nhập từ bạn nghe được.</p>
      <button className="btn-ghost mx-auto flex" type="button" onClick={() => speak(question.word, question.audio)}>
        <Volume2 size={19} /> Nghe lại
      </button>
      <form className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto]" onSubmit={submit}>
        <label className="sr-only" htmlFor="listen-answer">Từ bạn nghe được</label>
        <input
          id="listen-answer"
          className="input"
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
          <button className="btn-primary" type="submit" disabled={!answer.trim()}>Kiểm tra</button>
        ) : (
          <div className="col-span-full flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className={correct ? 'font-bold text-green-700 dark:text-green-300' : 'font-bold text-red-700 dark:text-red-300'}>
              {correct ? 'Chính xác!' : `Đáp án: ${question.answer}`}
            </p>
            <button className="btn-primary" type="button" onClick={() => onAnswered(correct)}>Tiếp theo</button>
          </div>
        )}
      </form>
    </section>
  );
}
