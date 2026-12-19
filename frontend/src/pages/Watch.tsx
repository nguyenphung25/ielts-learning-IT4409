import { useMemo } from 'react';
import { Link, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { getVideo } from '../api/videos.ts';
import { useYouTubePlayer } from '../hooks/useYouTubePlayer.ts';
import { activeIndex } from '../components/video/timing.ts';
import Transcript from '../components/video/Transcript.tsx';
import ErrorBox from '../components/ui/ErrorBox.tsx';
import Spinner from '../components/ui/Spinner.tsx';

export default function Watch() {
  const { id = '' } = useParams();
  const q = useQuery({ queryKey: ['video', id], queryFn: () => getVideo(id), staleTime: Infinity, retry: false });
  const { containerRef, time, error: playerError, controls } = useYouTubePlayer(id);
  const sentences = useMemo(() => q.data?.sentences ?? [], [q.data]);
  const cur = useMemo(() => activeIndex(sentences, time), [sentences, time]);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-3">
        {/* Luôn render khung video (kể cả khi phụ đề đang tải) để trình phát khởi tạo ngay */}
        <div ref={containerRef} className="aspect-video w-full overflow-hidden rounded-2xl bg-black" />
        {playerError && <p className="card error" role="alert">{playerError}</p>}

        {q.data && <h1 className="text-lg font-extrabold">{q.data.video.title}</h1>}
        {q.isLoading && <Spinner />}
        {q.error && (
          <div className="space-y-2">
            <ErrorBox error={q.error} onRetry={() => q.refetch()} />
            <Link to="/explore" className="btn-ghost"><ArrowLeft size={18} /> Chọn video khác</Link>
          </div>
        )}
        {sentences[cur] && <p className="card text-center text-xl leading-relaxed">{sentences[cur].text}</p>}
      </div>
      <aside className="min-w-0 lg:sticky lg:top-6 lg:self-start">
        {sentences.length > 0 && (
          <Transcript
            sentences={sentences}
            current={cur}
            onPick={(s) => {
              controls.seek(s.start);
              controls.play();
            }}
          />
        )}
      </aside>
    </div>
  );
}
