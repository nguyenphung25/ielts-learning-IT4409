import { cn } from '../../lib/cn.ts';
import type { ReviewCard } from '../../types/review.ts';

interface RatingButtonsProps {
  card: ReviewCard;
  disabled: boolean;
  onRate: (rating: 1 | 2 | 3 | 4) => void;
}

const ratings = [
  { value: 1, title: 'Quên', color: 'bg-rose-500 [--edge:var(--color-rose-700)]' },
  { value: 2, title: 'Khó', color: 'bg-amber-500 [--edge:var(--color-amber-700)]' },
  { value: 3, title: 'Nhớ', color: 'bg-emerald-500 [--edge:var(--color-emerald-700)]' },
  { value: 4, title: 'Dễ', color: 'bg-brand [--edge:var(--color-brand-800)]' },
] as const;

export default function RatingButtons({ card, disabled, onRate }: RatingButtonsProps) {
  return (
    <div className="grid grid-cols-4 gap-2 pb-1 sm:gap-3">
      {ratings.map((rating) => (
        <button
          key={rating.value}
          type="button"
          disabled={disabled}
          aria-keyshortcuts={String(rating.value)}
          onClick={() => onRate(rating.value)}
          className={cn('press flex min-h-20 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-3 text-white hover:brightness-110 disabled:opacity-60', rating.color)}
        >
          <span className="font-display text-base font-black">{rating.title}</span>
          <span className="text-xs font-semibold">{card.intervals[rating.value]}</span>
          <kbd className="mt-1 rounded-md border border-white/40 bg-white/20 px-2 font-sans text-[11px] font-bold">{rating.value}</kbd>
        </button>
      ))}
    </div>
  );
}
