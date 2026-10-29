import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { addTopicWords, getTopic } from '../api/topics.ts';
import { canPronounce, pronounce } from '../components/topics/pronounce.ts';
import { refreshTopic } from '../components/topics/refresh-topic.ts';
import SwipeDeck from '../components/topics/SwipeDeck.tsx';
import type { TopicWord } from '../types/topics.ts';

function WordList({ words, busy, addWord }: {
  words: TopicWord[];
  busy: boolean;
  addWord(id: number): void;
}) {
  const audioAvailable = canPronounce();
  return (
    <ul className="space-y-2" aria-label="Danh sách từ">
      {words.map((word) => (
        <li key={word.id} className="card grid grid-cols-1 gap-3 p-4 sm:grid-cols-[1fr_2fr_auto] sm:items-center">
          <div>
            <p lang="en" className="font-semibold">{word.word}</p>
            <p className="text-sm text-slate-600">{[word.ipa, word.pos].filter(Boolean).join(' · ')}</p>
          </div>
          <div>
            <p>{word.meaningVi}</p>
            {word.example && <p lang="en" className="text-sm text-slate-700">{word.example}</p>}
            {word.exampleVi && <p className="text-sm text-slate-600">{word.exampleVi}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {audioAvailable && (
              <button type="button" className="btn-ghost" aria-label={`Nghe ${word.word}`} onClick={() => pronounce(word.word)}>
                Nghe
              </button>
            )}
            {word.inNotebook ? <span className="text-sm text-green-700">✓ Trong sổ</span> : (
              <button type="button" className="btn-ghost" aria-label={`Thêm ${word.word} vào sổ`} disabled={busy} onClick={() => addWord(word.id)}>
                + Thêm
              </button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

function TopicContent({ slug }: { slug: string }) {
  const client = useQueryClient();
  const [mode, setMode] = useState<'list' | 'cards'>('list');
  const detail = useQuery({ queryKey: ['topic', slug], queryFn: () => getTopic(slug) });
  const add = useMutation({
    mutationFn: (ids?: number[]) => addTopicWords(slug, ids),
    onSuccess: () => refreshTopic(client, slug),
  });

  if (detail.isPending) return <p role="status">Đang tải bộ từ…</p>;
  if (!detail.data) return (
    <div role="alert" className="space-y-2">
      <p>{detail.error?.message ?? 'Không tìm thấy bộ từ.'}</p>
      <button type="button" className="btn-ghost" onClick={() => void detail.refetch()}>Thử lại</button>
    </div>
  );

  const { topic, words } = detail.data;
  return (
    <>
      <header className="space-y-1">
        <h1 className="text-2xl font-bold"><span aria-hidden="true">{topic.icon}</span> {topic.nameVi}</h1>
        <p className="text-slate-600"><span lang="en">{topic.name}</span> · {topic.inNotebook}/{topic.wordCount} từ trong sổ</p>
      </header>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary" disabled={add.isPending || topic.inNotebook >= topic.wordCount} onClick={() => add.mutate(undefined)}>
          {add.isPending ? 'Đang thêm vào sổ…' : 'Thêm cả chủ đề vào sổ'}
        </button>
        <Link className="btn-ghost" to={`/practice?topic=${encodeURIComponent(slug)}`}>Luyện tập chủ đề này</Link>
      </div>
      {add.isError && <p role="alert" className="text-red-700">{add.error.message}</p>}
      {add.isSuccess && <p role="status">{add.data.added ? `Đã thêm ${add.data.added} từ vào sổ.` : 'Các từ đã có trong sổ.'}</p>}
      <div role="group" aria-label="Chế độ học từ" className="flex gap-2">
        <button type="button" className={mode === 'cards' ? 'btn-primary' : 'btn-ghost'} aria-pressed={mode === 'cards'} onClick={() => setMode('cards')}>
          Lướt thẻ
        </button>
        <button type="button" className={mode === 'list' ? 'btn-primary' : 'btn-ghost'} aria-pressed={mode === 'list'} onClick={() => setMode('list')}>
          Danh sách
        </button>
      </div>
      {mode === 'cards' ? <SwipeDeck slug={slug} words={words} /> : (
        <WordList words={words} busy={add.isPending} addWord={(id) => add.mutate([id])} />
      )}
    </>
  );
}

export default function TopicDetail() {
  const { slug } = useParams<{ slug: string }>();
  return (
    <main className="mx-auto max-w-5xl space-y-4 px-4 py-6">
      <Link className="btn-ghost" to="/topics">← Tất cả chủ đề</Link>
      {slug ? <TopicContent key={slug} slug={slug} /> : <p role="alert">Không tìm thấy chủ đề.</p>}
    </main>
  );
}
