import { useState, type FormEvent } from 'react';
import { Lightbulb, Volume2 } from 'lucide-react';
import { cn } from '../../lib/cn.ts';
import { speak } from '../../lib/speak.ts';
import type { Question } from '../../types/practice.ts';
import { Feedback } from './ChoiceQuestion.tsx';

interface Props {
  question: Question;
  onAnswered: (correct: boolean) => void;
}

const normalize = (value: string) => value.trim().replace(/\s+/g, ' ').replace(/’/g, "'").toLocaleLowerCase();

export default function SpellingQuestion({ question, onAnswered }: Props) {
  const [answer, setAnswer] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [showHint, setShowHint] = useState(false);
  // Dạng từ: đề là câu khuyết, gợi ý luôn hiện và không phát âm đáp án trước khi nộp
  const wordForm = question.mode === 'wordform';
  const correct = normalize(answer) === normalize(question.answer);
  const letters = [...question.answer].filter((letter) => /[\p{L}\p{N}]/u.test(letter)).length;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (answer.trim()) setSubmitted(true);
  }

  return (
    <section className="card space-y-5">
      <p className="muted text-xs font-extrabold tracking-widest">{wordForm ? 'ĐIỀN DẠNG ĐÚNG CỦA TỪ' : 'CHÍNH TẢ THEO NGHĨA'}</p>
      <p className="wrap-anywhere text-xl font-bold leading-relaxed sm:text-2xl">{question.prompt}</p>
      {wordForm && <p className="font-bold text-brand-600">{question.hint}</p>}
      {!wordForm && <div className="flex flex-wrap gap-2">
        <button className="btn-ghost" type="button" onClick={() => setShowHint(true)} disabled={showHint}>
          <Lightbulb size={18} /> Gợi ý
        </button>
        <button className="btn-ghost" type="button" onClick={() => speak(question.word, question.audio)}>
          <Volume2 size={18} /> Nghe phát âm
        </button>
      </div>}
      {showHint && (
        <p className="muted animate-fade-in text-sm">
          <span className="whitespace-pre-wrap font-mono text-lg font-bold">{question.hint}</span> · {letters} chữ cái
        </p>
      )}
      <form className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto]" onSubmit={submit}>
        <label className="sr-only" htmlFor="spelling-answer">Từ tiếng Anh</label>
        <div className={cn(submitted && (correct ? 'animate-pop' : 'animate-shake'), submitted && 'col-span-full')}>
          <input
            id="spelling-answer"
            className={cn('input !text-lg', submitted && (correct ? '!border-emerald-500' : '!border-rose-500'))}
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
        </div>
        {!submitted && <button className="btn-primary" type="submit" disabled={!answer.trim()}>Kiểm tra</button>}
      </form>
      {submitted && <Feedback correct={correct} answer={question.answer} explain={question.explain} onNext={() => onAnswered(correct)} />}
    </section>
  );
}
