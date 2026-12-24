import { useQuery } from '@tanstack/react-query';
import { listTopics } from '../api/topics.ts';
import TopicCard from '../components/topics/TopicCard.tsx';

export default function Topics() {
  const topics = useQuery({ queryKey: ['topics'], queryFn: listTopics });

  return (
    <main className="mx-auto max-w-6xl space-y-5 px-4 py-6" aria-labelledby="topics-title">
      <h1 id="topics-title" className="text-2xl font-bold">Từ vựng theo chủ đề</h1>
      {topics.isPending && <p role="status">Đang tải chủ đề…</p>}
      {topics.isError && (
        <div role="alert" className="card space-y-2 p-4">
          <p>{topics.error.message}</p>
          <button type="button" className="btn-ghost" onClick={() => void topics.refetch()}>Thử lại</button>
        </div>
      )}
      {topics.data?.length === 0 && <p>Chưa có bộ từ chủ đề.</p>}
      {!!topics.data?.length && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {topics.data.map((topic) => <TopicCard key={topic.slug} topic={topic} />)}
        </div>
      )}
    </main>
  );
}
