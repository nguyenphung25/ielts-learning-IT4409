import { Link } from 'react-router';
import { cn } from '../../lib/cn.ts';
import type { Topic } from '../../types/topics.ts';
import { Emoji3D } from '../ui/Emoji3D.tsx';

// Viết đủ tên class để Tailwind nhận ra
const ACCENTS = [
  { wash: 'from-brand-500/20', bar: 'bg-brand-500', text: 'text-brand-700 dark:text-brand-300', hero: 'from-brand-600 to-brand-900' },
  { wash: 'from-emerald-500/20', bar: 'bg-emerald-500', text: 'text-emerald-700 dark:text-emerald-300', hero: 'from-emerald-700 to-emerald-900' },
  { wash: 'from-amber-500/25', bar: 'bg-amber-500', text: 'text-amber-700 dark:text-amber-300', hero: 'from-amber-700 to-amber-900' },
  { wash: 'from-sky-500/20', bar: 'bg-sky-500', text: 'text-sky-700 dark:text-sky-300', hero: 'from-sky-700 to-sky-900' },
  { wash: 'from-rose-500/20', bar: 'bg-rose-500', text: 'text-rose-700 dark:text-rose-300', hero: 'from-rose-700 to-rose-900' },
  { wash: 'from-purple-500/20', bar: 'bg-purple-500', text: 'text-purple-700 dark:text-purple-300', hero: 'from-purple-600 to-purple-900' },
  { wash: 'from-orange-500/20', bar: 'bg-orange-500', text: 'text-orange-700 dark:text-orange-300', hero: 'from-orange-700 to-orange-900' },
  { wash: 'from-teal-500/20', bar: 'bg-teal-500', text: 'text-teal-700 dark:text-teal-300', hero: 'from-teal-700 to-teal-900' },
];

/** Màu chủ đạo cố định theo slug của chủ đề */
export function topicAccent(slug: string) {
  let hash = 0;
  for (const char of slug) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return ACCENTS[hash % ACCENTS.length];
}

export default function TopicCard({ topic }: { topic: Topic }) {
  const percent = topic.wordCount ? Math.round(100 * topic.inNotebook / topic.wordCount) : 0;
  const accent = topicAccent(topic.slug);

  const title = topic.nameVi || topic.name;
  const subtitle = topic.isCustom ? topic.description || 'Bộ của tôi' : topic.name;

  return (
    <Link className="card card-hover group relative flex flex-col overflow-hidden" to={`/topics/${topic.slug}`}>
      <div aria-hidden="true" className={cn('pointer-events-none absolute inset-x-0 top-0 h-28 bg-linear-to-bl to-transparent to-70%', accent.wash)} />
      <Emoji3D
        emoji={topic.icon || '📚'}
        size={76}
        className="absolute right-3 top-3 rotate-[8deg] drop-shadow-[0_10px_12px_rgb(28_27_26/0.18)] transition-transform duration-300 group-hover:rotate-0 group-hover:scale-110"
      />
      <div className="relative min-h-20 pr-20">
        {topic.isCustom && (
          <span className="mb-1 inline-block rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-bold text-muted">Tự tạo</span>
        )}
        <h2 className="line-clamp-2 text-lg font-extrabold leading-snug text-balance">{title}</h2>
        <p className={cn('mt-0.5 line-clamp-2 text-sm font-semibold', accent.text)}>{subtitle}</p>
      </div>
      <div className="relative mt-auto pt-4">
        <div className="mb-1.5 flex justify-between gap-2 text-xs font-semibold text-muted">
          <span>{topic.inNotebook}/{topic.wordCount} từ trong sổ</span>
          <span>{percent}%</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={`Tiến độ ${title}`}>
          <div className={cn('h-full rounded-full', accent.bar)} style={{ width: `${percent}%` }} />
        </div>
      </div>
    </Link>
  );
}
