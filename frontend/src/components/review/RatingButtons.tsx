import type { ReviewCard } from '../../types/review.ts';

interface RatingButtonsProps {
  card: ReviewCard;
  disabled: boolean;
  onRate: (rating: 1 | 2 | 3 | 4) => void;
}

const ratings = [
  { value: 1, title: 'Quên', color: 'bg-red-600 hover:bg-red-700' },
  { value: 2, title: 'Khó', color: 'bg-orange-500 hover:bg-orange-600' },
  { value: 3, title: 'Nhớ', color: 'bg-green-600 hover:bg-green-700' },
  { value: 4, title: 'Dễ', color: 'bg-sky-600 hover:bg-sky-700' },
] as const;

export default function RatingButtons({ card, disabled, onRate }: RatingButtonsProps) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {ratings.map((rating) => (
        <button
          key={rating.value}
          type="button"
          disabled={disabled}
          onClick={() => onRate(rating.value)}
          className={`flex min-h-20 flex-col items-center justify-center rounded-xl px-2 py-3 text-white transition-colors ${rating.color}`}
        >
          <span className="font-extrabold">{rating.title}</span>
          <span className="text-sm font-bold">{card.intervals[rating.value]}</span>
          <span className="text-xs opacity-80">[{rating.value}]</span>
        </button>
      ))}
    </div>
  );
}
