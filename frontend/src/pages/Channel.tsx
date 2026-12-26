import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { getChannel } from '../api/settings.ts';
import { Emoji3D } from '../components/ui/Emoji3D.tsx';
import Empty from '../components/ui/Empty.tsx';
import ErrorBox from '../components/ui/ErrorBox.tsx';
import Spinner from '../components/ui/Spinner.tsx';
import VideoCard from '../components/video/VideoCard.tsx';

export default function Channel() {
  const { id = '' } = useParams();
  const q = useQuery({ queryKey: ['channels', id], queryFn: () => getChannel(id), staleTime: 10 * 60_000 });
  const channel = q.data?.channel;

  return (
    <div className="space-y-5">
      <Link to="/library?tab=channels" className="btn-ghost text-sm">← Kênh gợi ý</Link>

      {channel && (
        <header className="relative overflow-hidden rounded-3xl bg-hero px-5 py-7 text-white shadow-glow sm:px-8">
          <div className="flex items-center gap-4">
            {channel.avatar
              ? <img src={channel.avatar} alt="" referrerPolicy="no-referrer" className="size-16 rounded-full" />
              : <Emoji3D emoji={channel.emoji} size={56} />}
            <div className="min-w-0">
              <h1 className="font-display text-2xl font-black sm:text-3xl">{channel.name}</h1>
              <p className="text-sm text-white/85">{channel.handle} · {channel.description}</p>
            </div>
          </div>
        </header>
      )}

      {q.isLoading && <Spinner />}
      {q.error && <ErrorBox error={q.error} onRetry={() => q.refetch()} />}
      {q.data && !q.data.items.length && <Empty title="Chưa lấy được video nào" hint="Thử lại sau ít phút." />}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {q.data?.items.map((v) => <VideoCard key={v.id} v={v} />)}
      </div>
    </div>
  );
}
