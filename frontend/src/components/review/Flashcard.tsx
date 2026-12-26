import type { MouseEvent, ReactNode } from 'react';
import { Video, Volume2 } from 'lucide-react';
import { Link } from 'react-router';
import { cn } from '../../lib/cn.ts';
import type { ReviewCard } from '../../types/review.ts';

interface FlashcardProps {
  card: ReviewCard;
  flipped: boolean;
  onFlip: () => void;
  onSpeak: () => void;
}

export default function Flashcard({ card, flipped, onFlip, onSpeak }: FlashcardProps) {
  const audioButton = (
    <button
      type="button"
      className="press grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-100 text-brand-700 [--edge:var(--color-brand-300)] dark:bg-brand-900 dark:text-brand-200 dark:[--edge:var(--color-brand-950)]"
      aria-label={`Nghe cách phát âm từ ${card.word}`}
      onClick={(event: MouseEvent) => {
        event.stopPropagation();
        onSpeak();
      }}
    >
      <Volume2 size={20} />
    </button>
  );

  return (
    <section className="perspective mx-auto max-w-2xl" aria-live="polite">
      {/* Hai mặt xếp chung một ô lưới để thẻ cao theo mặt dài hơn; bàn phím lật bằng Space hoặc nút bên dưới */}
      <div
        onClick={onFlip}
        className={cn('preserve-3d grid cursor-pointer transition-transform duration-500', flipped && 'rotate-y-180')}
      >
        <Face hidden={flipped} stripe="bg-brand">
          {card.lapses > 0 && (
            <span className="absolute left-4 top-5 rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
              Đã quên {card.lapses} lần
            </span>
          )}
          <div className="flex flex-1 flex-col items-center justify-center gap-3 py-10">
            <h2 className={cn('wrap-anywhere font-display font-black tracking-tight', card.word.length > 18 ? 'text-2xl sm:text-3xl' : 'text-4xl sm:text-5xl')}>{card.word}</h2>
            {card.ipa && <p className="muted font-ipa text-lg">{card.ipa}</p>}
            {audioButton}
          </div>
          <p className="muted text-xs font-semibold">Bấm hoặc nhấn Space để lật</p>
        </Face>

        <Face hidden={!flipped} stripe="bg-linear-to-r from-emerald-400 to-sky-400" className="rotate-y-180">
          <div className="flex items-center justify-center gap-3 border-b border-line pb-3">
            <div className="min-w-0">
              <h2 className="wrap-anywhere text-2xl font-black">{card.word}</h2>
              {card.ipa && <p className="muted font-ipa text-sm">{card.ipa}</p>}
            </div>
            {audioButton}
          </div>
          <div className="flex flex-1 flex-col items-center justify-center gap-3 py-4">
            <p className="wrap-anywhere font-display text-2xl font-black text-brand-700 sm:text-3xl dark:text-brand-300">
              {card.meaningVi || 'Chưa có nghĩa tiếng Việt'}
            </p>
            {card.definition && <p className="muted text-sm">{card.definition}</p>}
            {card.sentence && (
              <blockquote className="w-full rounded-2xl bg-surface-2 px-4 py-3">
                <p className="wrap-anywhere font-semibold italic">“{card.sentence}”</p>
                {card.sentenceVi && <p className="muted mt-1 text-sm">{card.sentenceVi}</p>}
              </blockquote>
            )}
            {card.videoId && (
              <Link
                className="btn-ghost"
                to={`/watch/${card.videoId}?t=${Math.floor(card.videoTime ?? 0)}`}
                onClick={(event) => event.stopPropagation()}
              >
                <Video size={17} /> Xem đoạn trong video
              </Link>
            )}
          </div>
        </Face>
      </div>
    </section>
  );
}

function Face({ hidden, stripe, className, children }: { hidden: boolean; stripe: string; className?: string; children: ReactNode }) {
  return (
    <div
      inert={hidden}
      className={cn('card backface-hidden relative flex min-h-80 flex-col overflow-hidden text-center shadow-lift [grid-area:1/1] sm:min-h-96', className)}
    >
      <div aria-hidden="true" className={cn('absolute inset-x-0 top-0 h-1.5', stripe)} />
      {children}
    </div>
  );
}
