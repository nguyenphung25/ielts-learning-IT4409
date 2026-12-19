import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { getVideo } from '../api/videos.ts';
import { useWatchProgress } from '../hooks/useWatchProgress.ts';
import { useYouTubePlayer } from '../hooks/useYouTubePlayer.ts';
import { activeIndex } from '../components/video/timing.ts';
import PlayerControlsBar from '../components/video/PlayerControlsBar.tsx';
import SentenceBar from '../components/video/SentenceBar.tsx';
import { WordPopover } from '../components/video/slots.ts';
import Transcript from '../components/video/Transcript.tsx';
import type { Sentence } from '../types/videos.ts';
import ErrorBox from '../components/ui/ErrorBox.tsx';
import Spinner from '../components/ui/Spinner.tsx';

export default function Watch() {
  const { id = '' } = useParams();
  const q = useQuery({ queryKey: ['video', id], queryFn: () => getVideo(id), staleTime: Infinity, retry: false });
  const { containerRef, time, playing, rate, error: playerError, controls } = useYouTubePlayer(id);
  const sentences = useMemo(() => q.data?.sentences ?? [], [q.data]);
  const cur = useMemo(() => activeIndex(sentences, time), [sentences, time]);

  // Tự dừng sau mỗi câu: vừa phát sang câu kế tiếp → dừng và tua về đầu câu đó,
  // để lần phát sau nghe trọn câu mới
  const [autoPause, setAutoPause] = useState(false);
  const lastIdx = useRef(cur);
  useEffect(() => {
    if (autoPause && playing && cur === lastIdx.current + 1) {
      controls.pause();
      controls.seek(sentences[cur].start);
    }
    lastIdx.current = cur;
  }, [cur, autoPause, playing, controls, sentences]);

  useWatchProgress(id, playing, time, controls);

  const [picked, setPicked] = useState<{ word: string; rect: DOMRect; sentence: Sentence } | null>(null);

  /** Người dùng chủ động nhảy tới câu i (không tính là "phát sang câu kế tiếp") */
  const jumpTo = useCallback((i: number) => {
    const s = sentences[i];
    if (!s) return;
    lastIdx.current = i;
    controls.seek(s.start);
    controls.play();
  }, [sentences, controls]);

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
        {sentences[cur] && (
          <SentenceBar
            sentence={sentences[cur]}
            onWord={(word, rect) => {
              controls.pause();
              setPicked({ word, rect, sentence: sentences[cur] });
            }}
          />
        )}
        {picked && (
          <WordPopover word={picked.word} sentence={picked.sentence} videoId={id}
            anchor={picked.rect} onClose={() => setPicked(null)} />
        )}
        {sentences.length > 0 && (
          <PlayerControlsBar sentences={sentences} current={cur} playing={playing} rate={rate}
            autoPause={autoPause} onAutoPause={setAutoPause} onGo={jumpTo} controls={controls} />
        )}
      </div>
      <aside className="min-w-0 lg:sticky lg:top-6 lg:self-start">
        {sentences.length > 0 && (
          <Transcript
            sentences={sentences}
            current={cur}
            onPick={(s) => jumpTo(s.i)}
          />
        )}
      </aside>
    </div>
  );
}
