import { Link } from 'react-router';
import type { VideoCard as Card } from '../../types/videos.ts';

export default function VideoCard({ v, to = `/watch/${v.id}`, badge }: { v: Card; to?: string; badge?: string }) {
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
