import { Link } from 'react-router';
import type { Topic } from '../../types/topics.ts';

export default function TopicCard({ topic }: { topic: Topic }) {
  const percent = topic.wordCount ? Math.round(100 * topic.inNotebook / topic.wordCount) : 0;

  return (
    <Link className="card block space-y-3 p-4 hover:border-blue-500" to={`/topics/${topic.slug}`}>
      <span className="block text-3xl" aria-hidden="true">{topic.icon}</span>
      <div>
        <h2 className="text-lg font-semibold">{topic.nameVi}</h2>
        <p className="text-sm text-slate-600">{topic.name}</p>
      </div>
      <div>
        <progress className="block w-full" value={percent} max={100} aria-label={`Tiến độ ${topic.nameVi}`} />
        <p className="mt-1 text-sm text-slate-600">{topic.inNotebook}/{topic.wordCount} từ trong sổ</p>
      </div>
    </Link>
  );
}
