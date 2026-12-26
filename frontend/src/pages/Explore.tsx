import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, BookmarkCheck, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '../lib/cn.ts';
import { Emoji3D } from '../components/ui/Emoji3D.tsx';
import { Pagination } from '../components/ui/Pagination.tsx';
import { getChannels } from '../api/settings.ts';
import { deleteHistory, getFeedChips, getHistory, getSaved, getVideoFeed, parseYouTubeId, searchVideos, setSaved } from '../api/videos.ts';
import { fmtTime } from '../components/video/timing.ts';
import VideoCard from '../components/video/VideoCard.tsx';
import ErrorBox from '../components/ui/ErrorBox.tsx';
import Spinner from '../components/ui/Spinner.tsx';
import { usePagedList } from '../hooks/usePagedList.ts';
import type { WatchedVideo } from '../types/videos.ts';

const PAGE_SIZE = 12;
const ICON_BUTTON = 'grid size-9 place-items-center rounded-full bg-black/70 text-white hover:bg-black disabled:opacity-50';

export default function Explore() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q')?.trim() ?? '';
  const chip = params.get('chip') ?? 'all';
  const page = Math.max(1, Number(params.get('p')) || 1);
  const [text, setText] = useState(q);
  const navigate = useNavigate();
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => setText(q), [q]);

  const chips = useQuery({ queryKey: ['videos', 'chips'], queryFn: getFeedChips, staleTime: Infinity });
  const channels = useQuery({ queryKey: ['videos', 'channels'], queryFn: getChannels, staleTime: Infinity });

  const feed = useInfiniteQuery({
    queryKey: q ? ['videos', 'search', q] : ['videos', 'feed', chip],
    queryFn: ({ pageParam }) => (q ? searchVideos(q, pageParam) : getVideoFeed(chip, pageParam)),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.cursor ?? undefined,
    staleTime: 10 * 60_000,
  });

  const paged = usePagedList(feed, page, PAGE_SIZE);

  // Nếu ?p= vượt quá số trang thực có thì lùi về trang cuối
  useEffect(() => {
    if (!paged.outOfRange) return;
    const next = new URLSearchParams(params);
    if (paged.knownPages <= 1) next.delete('p');
    else next.set('p', String(paged.knownPages));
    setParams(next, { replace: true });
  }, [paged.outOfRange, paged.knownPages, params, setParams]);

  function goPage(nextPage: number) {
    const next = new URLSearchParams(params);
    if (nextPage <= 1) next.delete('p');
    else next.set('p', String(nextPage));
    setParams(next);
    gridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const onHome = !q && page === 1;
  const history = useQuery({ queryKey: ['videos', 'history'], queryFn: getHistory, enabled: onHome });
  const saved = useQuery({ queryKey: ['videos', 'history', 'saved'], queryFn: getSaved, enabled: onHome });
  const [list, setList] = useState<'history' | 'saved'>('history');
  const continueItems = (history.data?.items ?? []).slice(0, 6);
  const savedItems = saved.data?.items ?? [];
  const personalItems = list === 'history' ? continueItems : savedItems;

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
    if (id) return navigate(`/watch/${id}`);
    if (text.trim()) setParams({ q: text.trim() });
    else setParams({});
  }

  return (
    <div className="space-y-6">
      <header className="relative overflow-hidden rounded-3xl bg-hero px-5 py-7 text-white shadow-glow sm:px-8">
        <div className="flex items-center gap-3">
          <h1 className="min-w-0 flex-1 text-2xl font-black sm:text-3xl">Khám phá video</h1>
          <Emoji3D emoji="🎬" size={48} />
        </div>
        <p className="mt-1 max-w-xl text-sm text-white/85">
          Hàng trăm video tiếng Anh có phụ đề từ 17 kênh IELTS & học thuật tuyển chọn, hoặc dán link YouTube bất kỳ để mở ngay.
        </p>
        <form onSubmit={submit} className="mt-5 flex max-w-2xl gap-2" role="search">
          <input
            className="input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Tìm video tiếng Anh hoặc dán link YouTube…"
            aria-label="Từ khoá hoặc link YouTube"
          />
          <button className="btn-ghost shrink-0" aria-label="Tìm">
            <Search size={18} />
          </button>
        </form>
      </header>

      {/* Thanh danh mục 12 chip giống YouTube */}
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-0" role="group" aria-label="Chủ đề">
        {(chips.data?.items ?? []).map(({ key, label }) => {
          const active = !q && chip === key;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={active}
              className={cn(
                'min-h-10 shrink-0 rounded-xl px-4 text-sm font-bold transition-colors',
                active ? 'bg-ink text-bg' : 'bg-surface-2 text-ink hover:bg-surface-3',
              )}
              onClick={() => setParams(key === 'all' ? {} : { chip: key })}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* 17 kênh tiếng Anh tuyển chọn */}
      {onHome && !!channels.data?.items.length && (
        <section className="space-y-2.5" aria-label="Kênh học tiếng Anh">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-extrabold text-ink">Kênh tiếng Anh tuyển chọn</h2>
            <Link to="/library" className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-300">
              Xem tất cả →
            </Link>
          </div>
          <div className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
            {channels.data.items.map((ch) => (
              <Link
                key={ch.id}
                to={`/channel/${ch.id}`}
                className="card card-hover flex shrink-0 items-center gap-2.5 px-3.5 py-2.5"
              >
                <Emoji3D emoji={ch.emoji} size={26} />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-ink">{ch.name}</p>
                  <p className="text-[11px] text-muted">{ch.handle}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {onHome && (continueItems.length > 0 || savedItems.length > 0) && (
        <section className="space-y-3" aria-label="Video của bạn">
          <div className="flex gap-2">
            {([['history', 'Xem tiếp'], ['saved', 'Đã lưu']] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={list === key}
                className={`${list === key ? 'btn-primary' : 'btn-ghost'} text-sm`}
                onClick={() => setList(key)}
              >
                {label}
              </button>
            ))}
          </div>
          {change.error && <p className="error text-sm" role="alert">{change.error.message}</p>}
          {!personalItems.length && (
            <div className="card flex items-center gap-3 p-4">
              <Emoji3D emoji={list === 'saved' ? '🔖' : '📺'} size={40} />
              <p className="muted text-sm">{list === 'saved' ? 'Chưa lưu video nào.' : 'Chưa có video đang xem dở.'}</p>
            </div>
          )}
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3">
            {personalItems.map((v) => (
              <div key={v.id} className="relative w-64 shrink-0 snap-start sm:w-auto">
                <VideoCard
                  v={{ ...v, title: v.title || 'Video chưa có tiêu đề', duration: v.durationSec ? fmtTime(v.durationSec) : '' }}
                  to={`/watch/${v.id}${v.lastPosition >= 5 ? `?t=${Math.floor(v.lastPosition)}` : ''}`}
                  badge={v.lastPosition >= 5 ? `Dừng ở ${fmtTime(v.lastPosition)}` : undefined}
                  progress={v.durationSec ? v.lastPosition / v.durationSec : undefined}
                />
                <div className="absolute top-2 right-2 flex gap-1">
                  <button
                    type="button"
                    className={ICON_BUTTON}
                    disabled={change.isPending}
                    aria-pressed={v.saved}
                    aria-label={v.saved ? 'Bỏ lưu video' : 'Lưu video'}
                    title={v.saved ? 'Bỏ lưu' : 'Lưu video'}
                    onClick={() => change.mutate({ v, action: 'bookmark' })}
                  >
                    {v.saved ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
                  </button>
                  {list === 'history' && (
                    <button
                      type="button"
                      className={ICON_BUTTON}
                      disabled={change.isPending}
                      aria-label="Xoá khỏi lịch sử"
                      title="Xoá khỏi lịch sử"
                      onClick={() => change.mutate({ v, action: 'remove' })}
                    >
                      <Trash2 size={18} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div ref={gridRef} className="scroll-mt-20 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-extrabold text-ink">
            {q ? `Kết quả cho “${q}”` : (chips.data?.items.find((c) => c.key === chip)?.label ?? 'Gợi ý')}
          </h2>
          {paged.totalLoaded > 0 && (
            <span className="text-xs font-semibold text-muted">
              Trang {page}{!paged.hasMore ? ` / ${paged.knownPages}` : ''}
            </span>
          )}
        </div>

        {(feed.isPending || (paged.filling && !paged.pageItems.length)) && <Spinner />}
        {feed.error && <ErrorBox error={feed.error} onRetry={() => feed.refetch()} />}
        {feed.data && !paged.filling && !paged.pageItems.length && (
          <div className="card flex flex-col items-center gap-2 py-10 text-center">
            <Emoji3D emoji="🔎" size={64} />
            <p className="text-lg font-extrabold">Không có video phù hợp</p>
            <p className="muted text-sm">Thử từ khoá hoặc chủ đề khác</p>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {paged.pageItems.map((v) => <VideoCard key={v.id} v={v} />)}
          {paged.filling && Array.from({ length: Math.max(0, PAGE_SIZE - paged.pageItems.length) }, (_, i) => (
            <div key={`sk-${i}`} className="card overflow-hidden p-0">
              <div className="skeleton aspect-video w-full" />
              <div className="space-y-2 p-3.5">
                <div className="skeleton h-4 w-5/6 rounded" />
                <div className="skeleton h-3 w-1/2 rounded" />
              </div>
            </div>
          ))}
        </div>

        <Pagination
          page={page}
          knownPages={paged.knownPages}
          hasMore={paged.hasMore}
          loading={feed.isFetchingNextPage}
          onChange={goPage}
          className="pt-2"
        />
      </div>
    </div>
  );
}
