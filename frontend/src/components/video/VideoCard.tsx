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
      className="card group block overflow-hidden p-0 transition-colors hover:border-indigo-300 dark:hover:border-indigo-700"
    >
      <div className="relative">
        <img
          src={v.thumbnail}
          alt=""
          loading="lazy"
          className="aspect-video w-full bg-slate-200 object-cover dark:bg-slate-800"
        />
        {v.duration && (
          <span className="absolute right-2 bottom-2 rounded-md bg-black/75 px-1.5 py-0.5 text-xs font-bold text-white">
            {v.duration}
          </span>
        )}
        {progress !== undefined && (
          <div className="absolute inset-x-0 bottom-0 h-1 bg-black/30">
            <div className="h-full bg-red-600" style={{ width: `${Math.min(100, Math.max(2, progress * 100))}%` }} />
          </div>
        )}
        {badge && (
          <span className="absolute top-2 left-2 rounded-md bg-indigo-600 px-1.5 py-0.5 text-xs font-bold text-white">
            {badge}
          </span>
        )}
      </div>
      <div className="space-y-1 p-3">
        <p className="line-clamp-2 font-bold group-hover:text-indigo-700 dark:group-hover:text-indigo-300">{v.title}</p>
        <p className="muted truncate text-sm">{v.channel}</p>
      </div>
    </Link>
  );
}
