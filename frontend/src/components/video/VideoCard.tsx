import { Link } from 'react-router';
import type { VideoCard as Card } from '../../types/videos.ts';

export default function VideoCard({ v, to = `/watch/${v.id}`, badge, progress }: {
  v: Card;
  to?: string;
  badge?: string;
  /** Đã xem được bao nhiêu (0–1), vẽ thanh mảnh dưới ảnh */
  progress?: number;
}) {
  return (
    <Link
      to={to}
      className="card card-hover group flex h-full flex-col overflow-hidden p-0"
    >
      <div className="relative aspect-video overflow-hidden bg-surface-3">
        <img
          src={v.thumbnail}
          alt=""
          loading="lazy"
          className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <span aria-hidden="true" className="absolute inset-0 grid place-items-center opacity-0 transition group-hover:bg-black/15 group-hover:opacity-100">
          <span className="rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold text-brand-700 shadow-lift">▶ Học với video này</span>
        </span>
        {v.duration && (
          <span className="absolute right-2 bottom-2 rounded-md bg-black/80 px-1.5 py-0.5 text-xs font-bold text-white">
            {v.duration}
          </span>
        )}
        {progress !== undefined && (
          <div className="absolute inset-x-0 bottom-0 h-1 bg-black/30">
            <div className="h-full bg-orange-500" style={{ width: `${Math.min(100, Math.max(2, progress * 100))}%` }} />
          </div>
        )}
        {badge && (
          <span className="absolute top-2 left-2 rounded-md bg-brand-600 px-1.5 py-0.5 text-xs font-bold text-white">
            {badge}
          </span>
        )}
      </div>
      <div className="space-y-1 p-3">
        <p className="line-clamp-2 text-[15px] font-bold leading-snug text-ink group-hover:text-brand-700 dark:group-hover:text-brand-300">{v.title}</p>
        <p className="muted truncate text-sm">{v.channel}</p>
      </div>
    </Link>
  );
}
