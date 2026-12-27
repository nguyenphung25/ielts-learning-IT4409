import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Bookmark, BookmarkCheck, Captions, Glasses, Mic, NotebookPen, PenLine, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { getVideoTenses } from '../api/tenses.ts';
import { listWords } from '../api/words.ts';
import { TenseStrip } from '../components/tenses/TenseStrip.tsx';
import { cn } from '../lib/cn.ts';
import { getVideo, setSaved } from '../api/videos.ts';
import { ApiError } from '../lib/api.ts';
import { useWatchHotkeys } from '../hooks/useWatchHotkeys.ts';
import { useWatchProgress } from '../hooks/useWatchProgress.ts';
import { useYouTubePlayer } from '../hooks/useYouTubePlayer.ts';
import { activeIndex } from '../components/video/timing.ts';
import PlayerControlsBar from '../components/video/PlayerControlsBar.tsx';
import SentenceBar from '../components/video/SentenceBar.tsx';
import { DictationPanel, ShadowingPanel, WordPopover } from '../components/video/slots.ts';
import Transcript from '../components/video/Transcript.tsx';
import NotesPanel from '../components/video/NotesPanel.tsx';
import DifficultyPanel from '../components/video/DifficultyPanel.tsx';
import UploadSubtitleModal from '../components/video/UploadSubtitleModal.tsx';
import type { Sentence, VideoDetail } from '../types/videos.ts';
import ErrorBox from '../components/ui/ErrorBox.tsx';
import Spinner from '../components/ui/Spinner.tsx';

type Tab = 'watch' | 'shadow' | 'dictation' | 'notes';
const TABS: [Tab, string, typeof Mic][] = [
  ['watch', 'Phụ đề', Captions], ['shadow', 'Shadowing', Mic], ['dictation', 'Chính tả', PenLine], ['notes', 'Ghi chú', NotebookPen],
];
const isPractice = (t: Tab) => t === 'shadow' || t === 'dictation';

export default function Watch() {
  const { id = '' } = useParams();
  const q = useQuery({ queryKey: ['video', id], queryFn: () => getVideo(id), staleTime: Infinity, retry: false });
  const { containerRef, ready, time, playing, rate, error: playerError, controls } = useYouTubePlayer(id);
  const sentences = useMemo(() => q.data?.sentences ?? [], [q.data]);
  const playingIdx = useMemo(() => activeIndex(sentences, time), [sentences, time]);

  // Tab Shadowing / Chính tả giữ cố định câu đang luyện: bảng phát xong một câu thì video dừng
  // đúng đầu câu sau, nếu đổi theo thời gian thì bảng bị tạo lại và mất bài đang làm
  const [tab, setTab] = useState<Tab>('watch');
  const [locked, setLocked] = useState(0);
  const practicing = isPractice(tab);
  const cur = practicing ? Math.min(locked, Math.max(0, sentences.length - 1)) : playingIdx;

  // Tự dừng sau mỗi câu: vừa phát sang câu kế tiếp → dừng và tua về đầu câu đó,
  // để lần phát sau nghe trọn câu mới
  const [autoPause, setAutoPause] = useState(false);
  const lastIdx = useRef(cur);
  useEffect(() => {
    if (autoPause && !practicing && playing && cur === lastIdx.current + 1) {
      controls.pause();
      controls.seek(sentences[cur].start);
    }
    lastIdx.current = cur;
  }, [cur, autoPause, practicing, playing, controls, sentences]);

  useWatchProgress(id, playing, time, controls);

  // Từ đã lưu → tô màu trong phụ đề
  const words = useQuery({ queryKey: ['words', 'status-map'], queryFn: () => listWords({}), staleTime: 60_000 });
  const statuses = useMemo(
    () => new Map<string, string>(words.data?.items.map((w) => [w.word.toLowerCase(), w.status])),
    [words.data],
  );

  // /watch/<id>?t=<giây>: mở đúng chỗ (link từ sổ từ, mục Xem tiếp). Mỗi link chỉ tua một lần
  const [params] = useSearchParams();
  const startAt = Number(params.get('t')) || 0;
  const appliedStart = useRef('');
  useEffect(() => {
    const key = `${id}@${startAt}`;
    if (!ready || startAt <= 0 || appliedStart.current === key) return;
    appliedStart.current = key;
    controls.seek(startAt);
  }, [ready, id, startAt, controls]);

  // Kính thì: chỉ phân tích khi người học bật
  const [lens, setLens] = useState(false);
  const tenses = useQuery({
    queryKey: ['video-tenses', id],
    queryFn: () => getVideoTenses(id),
    enabled: lens && Boolean(q.data),
    staleTime: Infinity,
  });
  const tenseForms = useMemo(
    () => new Set(Object.values(tenses.data ?? {}).flatMap((words) => Object.values(words))),
    [tenses.data],
  );

  const [picked, setPicked] = useState<{ word: string; rect: DOMRect; sentence: Sentence } | null>(null);

  /** Người dùng chủ động chọn câu i (không tính là "phát sang câu kế tiếp"). Đang luyện thì chỉ tua, không phát */
  const jumpTo = useCallback((i: number) => {
    const s = sentences[i];
    if (!s) return;
    lastIdx.current = i;
    setLocked(i);
    controls.seek(s.start);
    if (!practicing) controls.play();
  }, [sentences, controls, practicing]);

  useWatchHotkeys({
    togglePlay: () => (playing ? controls.pause() : controls.play()),
    prev: () => jumpTo(cur - 1),
    next: () => jumpTo(cur + 1),
    replay: () => sentences[cur] && controls.playSegment(sentences[cur].start, sentences[cur].end),
  });

  function switchTab(t: Tab) {
    if (isPractice(t)) {
      controls.pause();
      setLocked(playingIdx);
    }
    setPicked(null);
    setTab(t);
  }

  const qc = useQueryClient();
  const bookmark = useMutation({
    mutationFn: ({ video, saved }: VideoDetail) => setSaved(video, !saved),
    onSuccess: ({ saved }, { video }) => {
      qc.setQueryData<VideoDetail>(['video', video.id], (d) => d && { ...d, saved });
      qc.invalidateQueries({ queryKey: ['videos', 'history'] });
      toast.success(saved ? 'Đã lưu video' : 'Đã bỏ lưu video');
    },
  });

  const [uploading, setUploading] = useState(false);

  // Chuyển sang video khác trên cùng route /watch/:id → đưa giao diện về trạng thái ban đầu
  useEffect(() => {
    setTab('watch');
    setLocked(0);
    setLens(false);
    setPicked(null);
    setUploading(false);
    lastIdx.current = 0;
  }, [id]);
  async function applyUpload(data: VideoDetail) {
    await qc.cancelQueries({ queryKey: ['video', data.video.id] });
    qc.setQueryData(['video', data.video.id], data);
    void qc.invalidateQueries({ queryKey: ['difficulty', data.video.id] });
    void qc.resetQueries({ queryKey: ['video-tenses', data.video.id] });
    // Phụ đề mới → bỏ câu đang luyện và từ đang tra của phụ đề cũ
    setTab('watch');
    setLocked(0);
    setPicked(null);
    lastIdx.current = 0;
    setUploading(false);
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
      <div className="min-w-0 space-y-3">
        {/* Luôn render khung video (kể cả khi phụ đề đang tải) để trình phát khởi tạo ngay */}
        <div ref={containerRef} className="aspect-video w-full overflow-hidden rounded-2xl bg-black" />
        {/* Server đã báo lỗi (sai id, không có phụ đề) thì không hiện thêm lỗi của trình phát */}
        {playerError && !q.error && <p className="card error" role="alert">{playerError}</p>}

        {q.data && (
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h1 className="min-w-0 flex-1 basis-60 text-lg font-extrabold leading-snug sm:text-xl">{q.data.video.title}</h1>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-ghost text-sm" aria-pressed={q.data.saved}
                disabled={bookmark.isPending} onClick={() => bookmark.mutate(q.data)}>
                {q.data.saved ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
                {q.data.saved ? 'Đã lưu' : 'Lưu video'}
              </button>
              <button type="button" className={cn('btn-ghost text-sm', lens && 'ring-2 ring-brand-500')} aria-pressed={lens}
                onClick={() => setLens((v) => !v)}>
                <Glasses size={18} /> Kính thì
              </button>
              <button type="button" className="btn-ghost text-sm" onClick={() => setUploading(true)}>
                <Upload size={18} /> Tải phụ đề (.srt/.vtt)
              </button>
            </div>
          </div>
        )}
        {sentences.length > 0 && <DifficultyPanel key={id} videoId={id} sentences={sentences} />}
        {bookmark.error && <p className="error text-sm" role="alert">{bookmark.error.message}</p>}
        {q.isLoading && <Spinner />}
        {q.error && (
          <div className="space-y-2">
            {/* Lỗi 4xx (không có phụ đề, sai id) thử lại cũng vậy → chỉ cho thử lại khi lỗi mạng/máy chủ */}
            <ErrorBox error={q.error}
              onRetry={q.error instanceof ApiError && q.error.status < 500 ? undefined : () => q.refetch()} />
            <div className="flex flex-wrap gap-2">
              {/* 400 = id sai, tải phụ đề cũng không cứu được */}
              {!(q.error instanceof ApiError && q.error.status === 400) && (
                <button type="button" className="btn-primary" onClick={() => setUploading(true)}>
                  <Upload size={18} /> Tải phụ đề (.srt/.vtt)
                </button>
              )}
              <Link to="/explore" className="btn-ghost"><ArrowLeft size={18} /> Chọn video khác</Link>
            </div>
          </div>
        )}
        {sentences[cur] && (
          <SentenceBar
            hidden={tab === 'dictation'}
            sentence={sentences[cur]}
            statuses={statuses}
            tenseMap={lens ? tenses.data?.[cur] : undefined}
            currentTime={playing ? time : undefined}
            onWord={(word, rect) => {
              controls.pause();
              setPicked({ word, rect, sentence: sentences[cur] });
            }}
          />
        )}
        {sentences.length > 0 && (
          <PlayerControlsBar sentences={sentences} current={cur} playing={playing} rate={rate}
            autoPause={autoPause} onAutoPause={setAutoPause} onGo={jumpTo} controls={controls} />
        )}
        {lens && sentences[cur] && tab !== 'dictation' && (
          tenses.error ? <p className="error text-sm" role="alert">{tenses.error.message}</p>
            : tenses.data ? <TenseStrip forms={tenseForms} />
              : <p className="muted text-sm">Đang phân tích thì trong phụ đề…</p>
        )}
        {picked && (
          <WordPopover word={picked.word} sentence={picked.sentence} videoId={id}
            anchor={picked.rect} onClose={() => setPicked(null)} />
        )}
        {sentences.length > 0 && (
          <p className="muted hidden text-xs md:block">
            Phím tắt: <kbd>Space</kbd> phát/dừng · <kbd>←</kbd> <kbd>→</kbd> câu trước/sau · <kbd>R</kbd> lặp câu
          </p>
        )}

      </div>
      <aside className="min-w-0 lg:sticky lg:top-20 lg:self-start">
        {sentences[cur] && (
          <div className="card flex max-h-[70vh] flex-col overflow-hidden p-0 lg:h-[calc(100dvh-6.5rem)] lg:max-h-none">
            <div className="flex shrink-0 border-b border-line" role="tablist" aria-label="Chế độ học">
              {TABS.map(([t, label, Icon]) => (
                <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => switchTab(t)}
                  className={cn('flex min-w-0 flex-1 flex-col items-center gap-0.5 border-b-2 px-1 py-2 text-xs font-bold transition-colors',
                    tab === t
                      ? 'border-brand-600 text-brand-700 dark:border-brand-300 dark:text-brand-300'
                      : 'border-transparent text-muted hover:bg-surface-2 hover:text-ink')}>
                  <Icon size={18} aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>
            {tab === 'watch' ? (
              <Transcript
                sentences={sentences}
                current={cur}
                statuses={statuses}
                onPick={(s) => jumpTo(s.i)}
                onWord={(word, rect, sentence) => {
                  controls.pause();
                  setPicked({ word, rect, sentence });
                }}
              />
            ) : (
              <div role="tabpanel" className="min-h-0 flex-1 overflow-y-auto">
                {/* key = số câu: đổi câu thì tạo bảng mới, không giữ kết quả của câu cũ */}
                {tab === 'shadow' && (
                  <ShadowingPanel key={cur} videoId={id} sentence={sentences[cur]} player={controls} />
                )}
                {tab === 'dictation' && (
                  <DictationPanel key={cur} videoId={id} sentence={sentences[cur]} player={controls}
                    onNext={() => jumpTo(Math.min(cur + 1, sentences.length - 1))} />
                )}
                {tab === 'notes' && <NotesPanel key={id} videoId={id} time={time} player={controls} />}
              </div>
            )}
          </div>
        )}
      </aside>
      {uploading && (
        <UploadSubtitleModal videoId={id} onClose={() => setUploading(false)} onUploaded={applyUpload} />
      )}
    </div>
  );
}
