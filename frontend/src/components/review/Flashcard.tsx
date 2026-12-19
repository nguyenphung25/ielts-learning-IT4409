import { Volume2 } from 'lucide-react';
import type { KeyboardEvent } from 'react';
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
    <section className={`flashcard card ${flipped ? 'flashcard--flipped' : ''}`}>
      <div
        className="flashcard__face"
        role="button"
        tabIndex={0}
        aria-label={flipped ? 'Mặt sau của thẻ. Bấm để xem lại mặt trước.' : 'Bấm để lật thẻ.'}
        onClick={onFlip}
        onKeyDown={onKeyDown}
      >
        <div className="flashcard__eyebrow">{flipped ? 'NGHĨA CỦA TỪ' : 'TỪ VỰNG'}</div>
        <h2 className="flashcard__word">{card.word}</h2>
        {card.ipa && <p className="flashcard__ipa">{card.ipa}</p>}
        {flipped ? (
          <div className="flashcard__answer">
            <p className="flashcard__meaning">{card.meaningVi || 'Chưa có nghĩa tiếng Việt'}</p>
            {card.definition && <p>{card.definition}</p>}
            {card.sentence && <blockquote>“{card.sentence}”</blockquote>}
          </div>
        ) : (
          <p className="flashcard__hint">Chạm thẻ hoặc nhấn Space để lật</p>
        )}
      </div>
      <button
        className="icon-button flashcard__speak"
        type="button"
        aria-label={`Nghe cách phát âm từ ${card.word}`}
        onClick={(event) => {
          event.stopPropagation();
          onSpeak();
        }}
      >
        <Volume2 size={20} />
      </button>
    </section>
  );
}
