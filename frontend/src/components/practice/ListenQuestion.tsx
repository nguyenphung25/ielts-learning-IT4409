import { useEffect, useState, type FormEvent } from 'react';
import { Volume2 } from 'lucide-react';
import { cn } from '../../lib/cn.ts';
import { speak } from '../../lib/speak.ts';
import type { Question } from '../../types/practice.ts';
import { Feedback } from './ChoiceQuestion.tsx';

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
    <section className="card space-y-5 text-center">
      <p className="muted text-xs font-extrabold tracking-widest">NGHE VÀ GÕ TỪ</p>
      <p className="muted">Nghe từ tiếng Anh, sau đó nhập từ bạn nghe được.</p>
      <button
        className="press mx-auto grid size-20 place-items-center rounded-full bg-brand text-white [--edge:var(--color-brand-800)]"
        type="button"
        aria-label="Nghe lại"
        onClick={() => speak(question.word, question.audio)}
      >
        <Volume2 size={32} />
      </button>
      <form className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto]" onSubmit={submit}>
        <label className="sr-only" htmlFor="listen-answer">Từ bạn nghe được</label>
        <div className={cn(submitted && (correct ? 'animate-pop' : 'animate-shake'), submitted && 'col-span-full')}>
          <input
            id="listen-answer"
            className={cn('input text-center !text-lg', submitted && (correct ? '!border-emerald-500' : '!border-rose-500'))}
            type="text"
            autoFocus
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="Nhập từ tiếng Anh…"
            value={answer}
            readOnly={submitted}
            onChange={(event) => setAnswer(event.target.value)}
          />
        </div>
        {!submitted && <button className="btn-primary" type="submit" disabled={!answer.trim()}>Kiểm tra</button>}
      </form>
      {submitted && <Feedback correct={correct} answer={question.answer} onNext={() => onAnswered(correct)} />}
    </section>
  );
}
