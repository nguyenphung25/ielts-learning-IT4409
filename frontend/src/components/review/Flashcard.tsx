import type { KeyboardEvent } from 'react';
import { Volume2 } from 'lucide-react';
import type { ReviewCard } from '../../types/review.ts';

interface FlashcardProps {
  card: ReviewCard;
  flipped: boolean;
  onFlip: () => void;
  onSpeak: () => void;
}

export default function Flashcard({ card, flipped, onFlip, onSpeak }: FlashcardProps) {
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onFlip();
    }
  }

  return (
    <section className="card relative mx-auto min-h-72 max-w-2xl overflow-hidden p-6 text-center sm:p-9">
      <div
        role="button"
        tabIndex={0}
        aria-label={flipped ? 'Mặt sau của thẻ. Bấm để xem lại mặt trước.' : 'Bấm để lật thẻ.'}
        className="cursor-pointer outline-offset-4"
        onClick={onFlip}
        onKeyDown={onKeyDown}
      >
        <p className="muted text-xs font-extrabold tracking-widest">
          {flipped ? 'NGHĨA CỦA TỪ' : 'TỪ VỰNG'}
        </p>
        <h2 className="mt-7 wrap-anywhere text-4xl font-black tracking-tight sm:text-5xl">{card.word}</h2>
        {card.ipa && <p className="muted mt-2 font-mono">{card.ipa}</p>}

        {flipped ? (
          <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-700">
            <p className="text-xl font-extrabold text-indigo-700 dark:text-indigo-300">
              {card.meaningVi || 'Chưa có nghĩa tiếng Việt'}
            </p>
            {card.definition && <p className="muted mt-2">{card.definition}</p>}
            {card.sentence && <blockquote className="muted mt-3 text-sm italic">“{card.sentence}”</blockquote>}
          </div>
        ) : (
          <p className="muted mt-12 text-sm">Chạm thẻ hoặc nhấn Space để lật</p>
        )}
      </div>
      <button
        type="button"
        className="btn-ghost absolute right-4 top-4 !min-h-10 !px-3"
        aria-label={`Nghe cách phát âm từ ${card.word}`}
        onClick={onSpeak}
      >
        <Volume2 size={18} />
      </button>
    </section>
  );
}
