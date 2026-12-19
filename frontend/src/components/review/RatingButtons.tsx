import type { ReviewCard } from '../../types/review.ts';

interface RatingButtonsProps {
  card: ReviewCard;
  disabled: boolean;
  onRate: (rating: 1 | 2 | 3 | 4) => void;
}

const ratings = [
  { value: 1, title: 'Quên', description: 'Thử lại sớm', className: 'rating--again' },
  { value: 2, title: 'Khó', description: 'Cần ôn thêm', className: 'rating--hard' },
  { value: 3, title: 'Nhớ', description: 'Đã nhớ được', className: 'rating--good' },
  { value: 4, title: 'Dễ', description: 'Nhớ rất rõ', className: 'rating--easy' },
] as const;

export default function RatingButtons({ card, disabled, onRate }: RatingButtonsProps) {
  return (
    <div className="rating-grid" aria-label="Đánh giá mức độ ghi nhớ">
      {ratings.map((rating) => (
        <button
          key={rating.value}
          type="button"
          className={`rating-button ${rating.className}`}
          disabled={disabled}
          onClick={() => onRate(rating.value)}
        >
          <span className="rating-button__title">{rating.title}</span>
          <span className="rating-button__interval">{card.intervals[rating.value]}</span>
          <span className="rating-button__hint">{rating.description}</span>
        </button>
      ))}
    </div>
  );
}
