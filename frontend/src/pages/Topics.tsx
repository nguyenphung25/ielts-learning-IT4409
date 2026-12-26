import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { listTopics } from '../api/topics.ts';
import CreateTopicModal from '../components/topics/CreateTopicModal.tsx';
import TopicCard from '../components/topics/TopicCard.tsx';

const TABS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'shared', label: 'Bộ chung IELTS' },
  { key: 'mine', label: 'Bộ của tôi' },
] as const;

/** Bỏ dấu tiếng Việt để gõ "giao duc" vẫn tìm ra "Giáo dục". */
const fold = (text: string) => text.toLowerCase().replaceAll('đ', 'd').normalize('NFD').replace(/\p{M}/gu, '');

export default function Topics() {
  const topics = useQuery({ queryKey: ['topics'], queryFn: listTopics });
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('all');
  const [creating, setCreating] = useState(false);

  const needle = fold(search.trim());
  const shown = topics.data?.filter((topic) =>
    (tab === 'all' || topic.isCustom === (tab === 'mine'))
    && fold(`${topic.name} ${topic.nameVi} ${topic.description}`).includes(needle));

  return (
    <main className="mx-auto max-w-6xl space-y-5 px-4 py-6" aria-labelledby="topics-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 id="topics-title" className="text-2xl font-bold">Từ vựng theo chủ đề</h1>
        <button type="button" className="btn-primary" onClick={() => setCreating(true)}>Tạo bộ từ mới</button>
      </div>
      <input
        type="search"
        className="input"
        placeholder="Tìm chủ đề"
        aria-label="Tìm chủ đề"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      <div role="group" aria-label="Lọc bộ từ" className="flex flex-wrap gap-2">
        {TABS.map(({ key, label }) => (
          <button key={key} type="button" className={tab === key ? 'btn-primary' : 'btn-ghost'} aria-pressed={tab === key} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </div>
      {topics.isPending && <p role="status">Đang tải chủ đề…</p>}
      {topics.isError && (
        <div role="alert" className="card space-y-2 p-4">
          <p>{topics.error.message}</p>
          <button type="button" className="btn-ghost" onClick={() => void topics.refetch()}>Thử lại</button>
        </div>
      )}
      {shown?.length === 0 && (
        <p>{tab === 'mine' && !needle ? 'Bạn chưa có bộ từ riêng. Hãy tạo bộ từ mới.' : 'Không tìm thấy bộ từ phù hợp.'}</p>
      )}
      {!!shown?.length && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((topic) => <TopicCard key={topic.slug} topic={topic} />)}
        </div>
      )}
      {creating && <CreateTopicModal onClose={() => setCreating(false)} />}
    </main>
  );
}
