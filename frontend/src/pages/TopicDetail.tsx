import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, Network, Plus, Trash2, Volume2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { addTopicWords, deleteTopic, getTopic, removeCustomWord } from '../api/topics.ts';
import AddTopicWordForm from '../components/topics/AddTopicWordForm.tsx';
import { canPronounce, pronounce } from '../components/topics/pronounce.ts';
import { refreshTopic } from '../components/topics/refresh-topic.ts';
import SwipeDeck from '../components/topics/SwipeDeck.tsx';
import { topicAccent } from '../components/topics/TopicCard.tsx';
import { Emoji3D } from '../components/ui/Emoji3D.tsx';
import { cn } from '../lib/cn.ts';
import { posVi } from '../lib/pos.ts';
import type { TopicWord } from '../types/topics.ts';

function WordList({ words, busy, addWord, removeWord }: {
  words: TopicWord[];
  busy: boolean;
  addWord(id: number): void;
  removeWord?(word: TopicWord): void;
}) {
  const audioAvailable = canPronounce();
  return (
    <ul className="stagger space-y-2" aria-label="Danh sách từ">
      {words.map((word) => {
        const isSingle = !/\s/.test(word.word.trim());
        const profileUrl = `/profile/${encodeURIComponent(word.word.trim().toLowerCase())}`;
        return (
          <li key={word.id} className="card card-hover grid grid-cols-1 gap-3 p-4 sm:grid-cols-[1fr_2fr_auto] sm:items-center">
            <div>
              {isSingle ? (
                <Link
                  to={profileUrl}
                  lang="en"
                  title="Xem hồ sơ từ (họ từ, đồng nghĩa, CEFR)"
                  className="font-display text-lg font-extrabold text-ink transition-colors hover:text-brand-600 dark:hover:text-brand-300"
                >
                  {word.word}
                </Link>
              ) : (
                <p lang="en" className="font-display text-lg font-extrabold">{word.word}</p>
              )}
              <p className="font-ipa text-sm text-muted">{[word.ipa, posVi(word.pos)].filter(Boolean).join(' · ')}</p>
            </div>
            <div>
              <p className="font-semibold">{word.meaningVi}</p>
              {word.example && <p lang="en" className="mt-1 text-sm">{word.example}</p>}
              {word.exampleVi && <p className="text-sm text-muted">{word.exampleVi}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {audioAvailable && (
                <button type="button" className="btn-ghost" aria-label={`Nghe ${word.word}`} onClick={() => pronounce(word.word)}>
                  <Volume2 size={16} aria-hidden="true" /> Nghe
                </button>
              )}
              {isSingle && (
                <Link to={profileUrl} className="btn-ghost" aria-label={`Hồ sơ từ ${word.word}`}>
                  <Network size={16} className="text-sky-500" aria-hidden="true" /> Hồ sơ
                </Link>
              )}
              {word.inNotebook ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <Check size={14} aria-hidden="true" /> Trong sổ
                </span>
              ) : (
                <button type="button" className="btn-ghost" aria-label={`Thêm ${word.word} vào sổ`} disabled={busy} onClick={() => addWord(word.id)}>
                  <Plus size={16} aria-hidden="true" /> Thêm
                </button>
              )}
              {removeWord && (
                <button type="button" className="btn-ghost text-red-600 dark:text-red-400" aria-label={`Xoá ${word.word} khỏi bộ`} disabled={busy} onClick={() => removeWord(word)}>
                  <Trash2 size={16} aria-hidden="true" /> Xoá
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function ProgressRing({ percent }: { percent: number }) {
  return (
    <div className="relative size-20 shrink-0" role="progressbar" aria-label="Tiến độ chủ đề" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
      <svg viewBox="0 0 36 36" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="18" cy="18" r="15.9155" fill="none" strokeWidth="3.5" className="stroke-white/25" />
        <circle cx="18" cy="18" r="15.9155" fill="none" strokeWidth="3.5" strokeLinecap="round" strokeDasharray={`${percent} 100`} className="stroke-white" />
      </svg>
      <span className="absolute inset-0 grid place-items-center font-display text-base font-black">{percent}%</span>
    </div>
  );
}

function TopicContent({ slug }: { slug: string }) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'list' | 'cards'>('list');
  const detail = useQuery({ queryKey: ['topic', slug], queryFn: () => getTopic(slug) });
  const add = useMutation({
    mutationFn: (ids?: number[]) => addTopicWords(slug, ids),
    onSuccess: (data) => {
      toast.success(data.added ? `Đã thêm ${data.added} từ vào sổ.` : 'Các từ đã có trong sổ.');
      return refreshTopic(client, slug);
    },
  });
  const removeWord = useMutation({
    mutationFn: (id: number) => removeCustomWord(slug, id),
    onSuccess: () => {
      toast.success('Đã xoá từ khỏi bộ.');
      return refreshTopic(client, slug);
    },
  });
  const removeTopic = useMutation({
    mutationFn: () => deleteTopic(slug),
    onSuccess: () => {
      toast.success('Đã xoá bộ từ.');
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
  const percent = topic.wordCount ? Math.round(100 * topic.inNotebook / topic.wordCount) : 0;
  return (
    <>
      <header className={cn('relative isolate overflow-hidden rounded-3xl bg-linear-to-br p-6 text-white shadow-card sm:p-8', topicAccent(slug).hero)}>
        <div aria-hidden="true" className="bg-dots absolute inset-0 -z-10" />
        <div className="flex flex-wrap items-center gap-4">
          <Emoji3D emoji={topic.icon || '📚'} size={88} className="drop-shadow-[0_14px_16px_rgb(0_0_0/0.4)]" />
          <div className="min-w-0 flex-1 basis-56">
            <h1 className="text-3xl font-black text-balance">{topic.nameVi || topic.name}</h1>
            <p className="text-lg font-semibold text-white/90">
              {topic.isCustom ? 'Bộ của tôi' : <span lang="en">{topic.name}</span>}
            </p>
            {topic.description && <p className="mt-1 max-w-xl text-sm text-white/90">{topic.description}</p>}
            <p className="mt-2 text-sm font-bold">{topic.inNotebook}/{topic.wordCount} từ trong sổ</p>
          </div>
          <ProgressRing percent={percent} />
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" className="btn bg-white text-slate-900 hover:bg-white/90" disabled={add.isPending || topic.inNotebook >= topic.wordCount} onClick={() => add.mutate(undefined)}>
            {add.isPending ? 'Đang thêm vào sổ…' : 'Thêm cả chủ đề vào sổ'}
          </button>
          {topic.wordCount > 0 && (
            <Link className="btn bg-white/15 text-white hover:bg-white/30" to={`/practice?topic=${encodeURIComponent(slug)}`}>Luyện tập chủ đề này</Link>
          )}
          {topic.isCustom && (
            <button
              type="button"
              className="btn bg-white/15 text-white hover:bg-rose-600"
              disabled={removeTopic.isPending}
              onClick={() => {
                if (window.confirm(`Xoá bộ từ "${topic.name}"? Các từ đã lưu vào sổ vẫn được giữ lại.`)) removeTopic.mutate();
              }}
            >
              <Trash2 size={16} aria-hidden="true" /> Xoá bộ từ
            </button>
          )}
        </div>
      </header>
      {topic.isCustom && <AddTopicWordForm slug={slug} />}
      {removeTopic.isError && <p role="alert" className="error">{removeTopic.error.message}</p>}
      {removeWord.isError && <p role="alert" className="error">{removeWord.error.message}</p>}
      {add.isError && <p role="alert" className="error">{add.error.message}</p>}
      <div role="group" aria-label="Chế độ học từ" className="flex w-fit gap-1 rounded-2xl bg-surface-2 p-1">
        {([['cards', 'Lướt thẻ'], ['list', 'Danh sách']] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={cn('rounded-xl px-4 py-2 font-display text-sm font-extrabold transition', mode === key ? 'bg-surface text-ink shadow-soft' : 'text-muted hover:text-ink')}
            aria-pressed={mode === key}
            onClick={() => setMode(key)}
          >
            {label}
          </button>
        ))}
      </div>
      {!words.length ? <p className="card text-center text-muted">Bộ này chưa có từ nào.</p> : mode === 'cards' ? <SwipeDeck key={words.map((word) => word.id).join()} slug={slug} words={words} /> : (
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
      <Link className="btn-ghost" to="/topics"><ArrowLeft size={16} aria-hidden="true" /> Tất cả chủ đề</Link>
      {slug ? <TopicContent key={slug} slug={slug} /> : <p role="alert">Không tìm thấy chủ đề.</p>}
    </main>
  );
}
