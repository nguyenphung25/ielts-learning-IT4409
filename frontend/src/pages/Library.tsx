import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, BookmarkCheck, Trash2 } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { getChannels } from '../api/settings.ts';
import { deleteHistory, getHistory, getSaved, setSaved } from '../api/videos.ts';
import { cn } from '../lib/cn.ts';
import { Emoji3D } from '../components/ui/Emoji3D.tsx';
import Empty from '../components/ui/Empty.tsx';
import ErrorBox from '../components/ui/ErrorBox.tsx';
import Spinner from '../components/ui/Spinner.tsx';
import { fmtTime } from '../components/video/timing.ts';
import VideoCard from '../components/video/VideoCard.tsx';
import type { WatchedVideo } from '../types/videos.ts';

const TABS = [['history', 'Lịch sử xem'], ['saved', 'Video đã lưu'], ['channels', 'Kênh gợi ý']] as const;
const ICON_BUTTON = 'grid size-9 place-items-center rounded-full bg-black/70 text-white hover:bg-black disabled:opacity-50';

function Videos({ tab }: { tab: 'history' | 'saved' }) {
  const q = useQuery({
    queryKey: tab === 'saved' ? ['videos', 'history', 'saved'] : ['videos', 'history'],
    queryFn: tab === 'saved' ? getSaved : getHistory,
  });
  const qc = useQueryClient();
  const change = useMutation({
    mutationFn: ({ v, action }: { v: WatchedVideo; action: 'bookmark' | 'remove' }): Promise<unknown> =>
      action === 'remove' ? deleteHistory(v.id) : setSaved(v, !v.saved),
    onSuccess: (_, { v, action }) => {
      toast.success(action === 'remove' ? 'Đã xoá khỏi lịch sử' : v.saved ? 'Đã bỏ lưu video' : 'Đã lưu video');
      qc.invalidateQueries({ queryKey: ['videos', 'history'] });
      qc.invalidateQueries({ queryKey: ['video', v.id] });
    },
    onError: (e) => toast.error(e.message),
  });

  if (q.isLoading) return <Spinner />;
  if (q.error) return <ErrorBox error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data?.items.length) {
    return (
      <Empty title={tab === 'saved' ? 'Chưa lưu video nào' : 'Chưa xem video nào'}
        action={<Link className="btn-primary" to="/explore">Khám phá video</Link>} />
    );
  }
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {q.data.items.map((v) => (
        <div key={v.id} className="relative">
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
            {tab === 'history' && (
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
  );
}

function Channels() {
  const q = useQuery({ queryKey: ['channels'], queryFn: getChannels, staleTime: Infinity });
  if (q.isLoading) return <Spinner />;
  if (q.error) return <ErrorBox error={q.error} onRetry={() => q.refetch()} />;
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {q.data?.items.map((c) => (
        <Link key={c.id} to={`/channel/${c.id}`} className="card card-hover flex items-center gap-3 p-4">
          <Emoji3D emoji={c.emoji} size={44} />
          <span className="min-w-0">
            <span className="block font-display font-extrabold">{c.name}</span>
            <span className="block text-sm text-muted">{c.description}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}

export default function Library() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.find(([key]) => key === params.get('tab'))?.[0] ?? 'history';

  return (
    <div className="space-y-5">
      <header className="relative overflow-hidden rounded-3xl bg-hero px-5 py-7 text-white shadow-glow sm:px-8">
        <div className="flex items-center gap-3">
          <h1 className="min-w-0 flex-1 font-display text-2xl font-black sm:text-3xl">Thư viện</h1>
          <Emoji3D emoji="📚" size={48} />
        </div>
        <p className="mt-1 text-sm text-white/85">Video đã xem, đã lưu và các kênh nên theo dõi.</p>
      </header>

      <div className="flex gap-1 rounded-2xl bg-surface-2 p-1" role="group" aria-label="Mục thư viện">
        {TABS.map(([key, label]) => (
          <button key={key} type="button" aria-pressed={tab === key}
            className={cn('flex-1 rounded-xl px-3 py-2 font-display text-sm font-extrabold transition',
              tab === key ? 'bg-surface text-ink shadow-soft' : 'text-muted hover:text-ink')}
            onClick={() => setParams({ tab: key }, { replace: true })}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'channels' ? <Channels /> : <Videos key={tab} tab={tab} />}
    </div>
  );
}
