import { Link } from 'react-router';
import type { Topic } from '../../types/topics.ts';

export default function TopicCard({ topic }: { topic: Topic }) {
  const percent = topic.wordCount ? Math.round(100 * topic.inNotebook / topic.wordCount) : 0;

  const title = topic.nameVi || topic.name;
  const subtitle = topic.isCustom ? topic.description || 'Bộ của tôi' : topic.name;

  return (
    <Link className="card card-hover block space-y-3 p-4 hover:border-brand-400" to={`/topics/${topic.slug}`}>
      <span className="block text-3xl" aria-hidden="true">{topic.icon}</span>
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="text-sm text-muted">{subtitle}</p>
      </div>
      <div>
        <progress className="block w-full accent-brand-600" value={percent} max={100} aria-label={`Tiến độ ${title}`} />
        <p className="mt-1 text-sm text-muted">{topic.inNotebook}/{topic.wordCount} từ trong sổ</p>
      </div>
    </Link>
  );
}
