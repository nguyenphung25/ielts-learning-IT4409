import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { addTopicWords, deleteTopic, getTopic, removeCustomWord } from '../api/topics.ts';
import AddTopicWordForm from '../components/topics/AddTopicWordForm.tsx';
import { canPronounce, pronounce } from '../components/topics/pronounce.ts';
import { refreshTopic } from '../components/topics/refresh-topic.ts';
import SwipeDeck from '../components/topics/SwipeDeck.tsx';
import type { TopicWord } from '../types/topics.ts';

function WordList({ words, busy, addWord, removeWord }: {
  words: TopicWord[];
  busy: boolean;
  addWord(id: number): void;
  removeWord?(word: TopicWord): void;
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
            {removeWord && (
              <button type="button" className="btn-ghost text-red-600" aria-label={`Xoá ${word.word} khỏi bộ`} disabled={busy} onClick={() => removeWord(word)}>
                Xoá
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
  const navigate = useNavigate();
  const [mode, setMode] = useState<'list' | 'cards'>('list');
  const detail = useQuery({ queryKey: ['topic', slug], queryFn: () => getTopic(slug) });
  const add = useMutation({
    mutationFn: (ids?: number[]) => addTopicWords(slug, ids),
    onSuccess: () => refreshTopic(client, slug),
  });
  const removeWord = useMutation({
    mutationFn: (id: number) => removeCustomWord(slug, id),
    onSuccess: () => refreshTopic(client, slug),
  });
  const removeTopic = useMutation({
    mutationFn: () => deleteTopic(slug),
    onSuccess: () => {
      void navigate('/topics');
      client.removeQueries({ queryKey: ['topic', slug] });
      return client.invalidateQueries({ queryKey: ['topics'] });
    },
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
        <h1 className="text-2xl font-bold"><span aria-hidden="true">{topic.icon}</span> {topic.nameVi || topic.name}</h1>
        {topic.description && <p className="text-slate-600">{topic.description}</p>}
        <p className="text-slate-600">
          {topic.isCustom ? 'Bộ của tôi' : <span lang="en">{topic.name}</span>} · {topic.inNotebook}/{topic.wordCount} từ trong sổ
        </p>
      </header>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary" disabled={add.isPending || topic.inNotebook >= topic.wordCount} onClick={() => add.mutate(undefined)}>
          {add.isPending ? 'Đang thêm vào sổ…' : 'Thêm cả chủ đề vào sổ'}
        </button>
        {topic.wordCount > 0 && (
          <Link className="btn-ghost" to={`/practice?topic=${encodeURIComponent(slug)}`}>Luyện tập chủ đề này</Link>
        )}
        {topic.isCustom && (
          <button
            type="button"
            className="btn-ghost text-red-600"
            disabled={removeTopic.isPending}
            onClick={() => {
              if (window.confirm(`Xoá bộ từ "${topic.name}"? Các từ đã lưu vào sổ vẫn được giữ lại.`)) removeTopic.mutate();
            }}
          >
            Xoá bộ từ
          </button>
        )}
      </div>
      {topic.isCustom && <AddTopicWordForm slug={slug} />}
      {removeTopic.isError && <p role="alert" className="text-red-700">{removeTopic.error.message}</p>}
      {removeWord.isError && <p role="alert" className="text-red-700">{removeWord.error.message}</p>}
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
      {!words.length ? <p>Bộ này chưa có từ nào.</p> : mode === 'cards' ? <SwipeDeck key={words.map((word) => word.id).join()} slug={slug} words={words} /> : (
        <WordList
          words={words}
          busy={add.isPending || removeWord.isPending}
          addWord={(id) => add.mutate([id])}
          removeWord={topic.isCustom ? (word) => {
            if (window.confirm(`Xoá từ "${word.word}" khỏi bộ?`)) removeWord.mutate(word.id);
          } : undefined}
        />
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
