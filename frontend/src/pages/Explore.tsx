import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, BookmarkCheck, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '../lib/cn.ts';
import { Emoji3D } from '../components/ui/Emoji3D.tsx';
import { deleteHistory, getHistory, getSaved, parseYouTubeId, searchVideos, setSaved } from '../api/videos.ts';
import { fmtTime } from '../components/video/timing.ts';
import VideoCard from '../components/video/VideoCard.tsx';
import ErrorBox from '../components/ui/ErrorBox.tsx';
import Spinner from '../components/ui/Spinner.tsx';
import type { WatchedVideo } from '../types/videos.ts';

// Từ khoá mặc định để trang không trống khi mới mở
const DEFAULT_QUERY = 'BBC Learning English';

// [nhãn, từ khoá] — từ khoá rỗng là trang gợi ý mặc định
const TOPICS: [string, string][] = [
  ['Tất cả (BBC)', ''],
  ['IELTS Speaking', 'IELTS speaking test'],
  ['TED Talks', 'TED talk'],
  ['Khoa học', 'science explained English'],
  ['Kinh doanh', 'business English'],
  ['Hội thoại hàng ngày', 'daily English conversation'],
  ['Luyện nghe IELTS', 'IELTS listening practice'],
];

const ICON_BUTTON = 'grid size-9 place-items-center rounded-full bg-black/70 text-white hover:bg-black disabled:opacity-50';

export default function Explore() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? DEFAULT_QUERY;
  const [text, setText] = useState(params.get('q') ?? '');
  const navigate = useNavigate();

  // Bấm Quay lại trên trình duyệt → ô tìm kiếm khớp với từ khoá trên URL
  useEffect(() => setText(params.get('q') ?? ''), [params]);

  const result = useQuery({
    queryKey: ['videos', 'search', q],
    queryFn: () => searchVideos(q),
    staleTime: 10 * 60_000,
  });

  // Video đang xem dở và đã lưu (chỉ hiện ở trang gợi ý, không hiện khi đang tìm)
  const onHome = !params.get('q');
  const history = useQuery({ queryKey: ['videos', 'history'], queryFn: getHistory, enabled: onHome });
  const saved = useQuery({ queryKey: ['videos', 'history', 'saved'], queryFn: getSaved, enabled: onHome });
  const [list, setList] = useState<'history' | 'saved'>('history');
  const continueItems = (history.data?.items ?? []).slice(0, 6);
  const savedItems = saved.data?.items ?? [];
  const items = list === 'history' ? continueItems : savedItems;

  const qc = useQueryClient();
  const change = useMutation({
    mutationFn: ({ v, action }: { v: WatchedVideo; action: 'bookmark' | 'remove' }): Promise<unknown> =>
      action === 'remove' ? deleteHistory(v.id) : setSaved(v, !v.saved),
    onSuccess: (_, { v, action }) => {
      toast.success(action === 'remove' ? 'Đã xoá khỏi lịch sử' : v.saved ? 'Đã bỏ lưu video' : 'Đã lưu video');
      qc.invalidateQueries({ queryKey: ['videos', 'history'] });
      qc.invalidateQueries({ queryKey: ['video', v.id] });
    },
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    const id = parseYouTubeId(text);
    if (id) return navigate(`/watch/${id}`); // dán link → mở luôn
    if (text.trim()) setParams({ q: text.trim() });
  }

  return (
    <div className="space-y-5">
      <header className="relative overflow-hidden rounded-3xl bg-hero px-5 py-7 text-white shadow-glow sm:px-8">
        <div className="flex items-center gap-3">
          <h1 className="min-w-0 flex-1 text-2xl font-black sm:text-3xl">Khám phá</h1>
          <Emoji3D emoji="🎬" size={48} />
        </div>
        <p className="mt-1 max-w-xl text-sm text-white/85">Tìm video tiếng Anh có phụ đề, hoặc dán link YouTube để mở ngay.</p>
        <form onSubmit={submit} className="mt-5 flex max-w-2xl gap-2" role="search">
          <input
            className="input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Tìm video hoặc dán link YouTube"
            aria-label="Từ khoá hoặc link YouTube"
          />
          <button className="btn-ghost shrink-0" aria-label="Tìm">
            <Search size={18} />
          </button>
        </form>
      </header>

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-0" role="group" aria-label="Chủ đề">
        {TOPICS.map(([label, query]) => {
          const active = (params.get('q') ?? '') === query;
          return (
            <button key={label} type="button" aria-pressed={active}
              className={cn('min-h-10 shrink-0 rounded-xl px-4 text-sm font-bold transition-colors',
                active ? 'bg-ink text-bg' : 'bg-surface-2 text-ink hover:bg-surface-3')}
              onClick={() => setParams(query ? { q: query } : {})}>
              {label}
            </button>
          );
        })}
      </div>

      {onHome && (continueItems.length > 0 || savedItems.length > 0) && (
        <section className="space-y-3" aria-label="Video của bạn">
          <div className="flex gap-2">
            {([['history', 'Xem tiếp'], ['saved', 'Đã lưu']] as const).map(([key, label]) => (
              <button key={key} type="button" aria-pressed={list === key}
                className={`${list === key ? 'btn-primary' : 'btn-ghost'} text-sm`} onClick={() => setList(key)}>
                {label}
              </button>
            ))}
          </div>
          {change.error && <p className="error text-sm" role="alert">{change.error.message}</p>}
          {!items.length && (
            <div className="card flex items-center gap-3 p-4">
              <Emoji3D emoji={list === 'saved' ? '🔖' : '📺'} size={40} />
              <p className="muted text-sm">{list === 'saved' ? 'Chưa lưu video nào.' : 'Chưa có video đang xem dở.'}</p>
            </div>
          )}
          {/* Điện thoại: vuốt ngang để không đẩy kết quả tìm kiếm xuống quá xa */}
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3">
            {items.map((v) => (
              <div key={v.id} className="relative w-64 shrink-0 snap-start sm:w-auto">
                <VideoCard
                  v={{ ...v, title: v.title || 'Video chưa có tiêu đề', duration: v.durationSec ? fmtTime(v.durationSec) : '' }}
                  to={`/watch/${v.id}${v.lastPosition >= 5 ? `?t=${Math.floor(v.lastPosition)}` : ''}`}
                  badge={v.lastPosition >= 5 ? `Dừng ở ${fmtTime(v.lastPosition)}` : undefined}
                  progress={v.durationSec ? v.lastPosition / v.durationSec : undefined}
                />
                {/* Nút nằm ngoài thẻ Link để bấm không mở video */}
                <div className="absolute top-2 right-2 flex gap-1">
                  <button type="button" className={ICON_BUTTON} disabled={change.isPending}
                    aria-pressed={v.saved} aria-label={v.saved ? 'Bỏ lưu video' : 'Lưu video'}
                    title={v.saved ? 'Bỏ lưu' : 'Lưu video'}
                    onClick={() => change.mutate({ v, action: 'bookmark' })}>
                    {v.saved ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
                  </button>
                  {list === 'history' && (
                    <button type="button" className={ICON_BUTTON} disabled={change.isPending}
                      aria-label="Xoá khỏi lịch sử" title="Xoá khỏi lịch sử"
                      onClick={() => change.mutate({ v, action: 'remove' })}>
                      <Trash2 size={18} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <h2 className="text-lg font-extrabold">{params.get('q') ? `Kết quả cho “${q}”` : 'Gợi ý'}</h2>
      {result.isLoading && <Spinner />}
      {result.error && <ErrorBox error={result.error} onRetry={() => result.refetch()} />}
      {result.data && !result.data.items.length && (
        <div className="card flex flex-col items-center gap-2 py-10 text-center">
          <Emoji3D emoji="🔎" size={64} />
          <p className="text-lg font-extrabold">Không có video phù hợp</p>
          <p className="muted text-sm">Thử từ khoá khác</p>
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {result.data?.items.map((v) => <VideoCard key={v.id} v={v} />)}
      </div>
    </div>
  );
}
