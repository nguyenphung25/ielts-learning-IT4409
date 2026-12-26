import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Lightbulb, Volume2 } from 'lucide-react';
import { speak } from '../../lib/speak.ts';
import type { Question } from '../../types/practice.ts';

interface Props {
  question: Question;
  onAnswered: (correct: boolean) => void;
}

const normalize = (value: string) => value.trim().replace(/\s+/g, ' ').replace(/’/g, "'").toLocaleLowerCase();

export default function SpellingQuestion({ question, onAnswered }: Props) {
  const [answer, setAnswer] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const nextButton = useRef<HTMLButtonElement>(null);
  const correct = normalize(answer) === normalize(question.answer);
  const letters = [...question.answer].filter((letter) => /[\p{L}\p{N}]/u.test(letter)).length;

  // Chuyển tiêu điểm sang nút "Tiếp theo" để nhấn Enter lần nữa là sang câu mới
  useEffect(() => {
    if (submitted) nextButton.current?.focus();
  }, [submitted]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (answer.trim()) setSubmitted(true);
  }

  return (
    <section className="card space-y-5">
      <p className="muted text-xs font-extrabold tracking-widest">CHÍNH TẢ THEO NGHĨA</p>
      <p className="text-xl font-bold leading-relaxed sm:text-2xl">{question.prompt}</p>
      <div className="flex flex-wrap gap-2">
        <button className="btn-ghost" type="button" onClick={() => setShowHint(true)} disabled={showHint}>
          <Lightbulb size={18} /> Gợi ý
        </button>
        <button className="btn-ghost" type="button" onClick={() => speak(question.word, question.audio)}>
          <Volume2 size={18} /> Nghe phát âm
        </button>
      </div>
      {showHint && (
        <p className="muted text-sm">
          <span className="whitespace-pre-wrap font-mono text-lg font-bold">{question.hint}</span> · {letters} chữ cái
        </p>
      )}
      <form className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto]" onSubmit={submit}>
        <label className="sr-only" htmlFor="spelling-answer">Từ tiếng Anh</label>
        <input
          id="spelling-answer"
          className="input"
          type="text"
          autoFocus
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="Nhập từ tiếng Anh…"
          value={answer}
          readOnly={submitted}
          onChange={(event) => setAnswer(event.target.value)}
        />
        {!submitted ? (
          <button className="btn-primary" type="submit" disabled={!answer.trim()}>Kiểm tra</button>
        ) : (
          <div className="col-span-full flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p
              role="status"
              className={correct ? 'font-bold text-green-700 dark:text-green-300' : 'font-bold text-red-700 dark:text-red-300'}
            >
              {correct ? 'Chính xác!' : `Đáp án: ${question.answer}`}
            </p>
            <button ref={nextButton} className="btn-primary" type="button" onClick={() => onAnswered(correct)}>
              Tiếp theo
            </button>
          </div>
        )}
      </form>
    </section>
  );
}
