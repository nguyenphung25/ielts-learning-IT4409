import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Mic, Square, Volume2 } from 'lucide-react';
import {
  getSpeakingSession, getSpeakingStats, sendAttempt, type SpeakingItem, type SpeakingSource,
} from '../api/speaking-practice.ts';
import { Celebration } from '../components/ui/Celebration.tsx';
import { Emoji3D } from '../components/ui/Emoji3D.tsx';
import Empty from '../components/ui/Empty.tsx';
import ErrorBox from '../components/ui/ErrorBox.tsx';
import Spinner from '../components/ui/Spinner.tsx';
import { useRecorder } from '../hooks/useRecorder.ts';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition.ts';
import { cn } from '../lib/cn.ts';
import { speak } from '../lib/speak.ts';

const SOURCES: { value: SpeakingSource; label: string }[] = [
  { value: 'words', label: 'Sổ từ' },
  { value: 'phrases', label: 'Mẫu câu' },
  { value: 'topic', label: 'Chủ đề IELTS' },
];

export default function Speaking() {
  const [source, setSource] = useState<SpeakingSource>('words');
  const [round, setRound] = useState(0);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <header className="relative overflow-hidden rounded-3xl bg-hero p-6 text-white shadow-glow [--hero-glow:var(--color-sky-400)] sm:p-8">
        <Emoji3D emoji="🗣️" size={96} className="absolute right-4 top-4 rotate-[8deg] max-sm:hidden" />
        <p className="text-xs font-extrabold tracking-widest text-white/85">NHỚ RA VÀ NÓI THÀNH TIẾNG</p>
        <h1 className="mt-1 text-2xl font-black sm:text-3xl">Luyện nói lại</h1>
        <p className="mt-1 max-w-xl text-sm text-white/90 sm:pr-24">
          Đặt một câu có chứa từ hoặc mẫu câu cho sẵn, nói to lên và xem máy có nghe ra không.
        </p>
      </header>

      <Stats />

      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-surface-2 p-1" role="group" aria-label="Nguồn luyện nói">
        {SOURCES.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            aria-pressed={source === value}
            onClick={() => setSource(value)}
            className={cn(
              'rounded-xl px-2 py-2 font-display text-sm font-extrabold transition-all',
              source === value ? 'bg-surface text-brand-700 shadow-soft dark:text-brand-300' : 'muted hover:text-ink',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <Session key={`${source}-${round}`} source={source} round={round} onRestart={() => setRound((n) => n + 1)} />
    </div>
  );
}

function Stats() {
  const stats = useQuery({ queryKey: ['speaking', 'stats'], queryFn: getSpeakingStats });
  if (stats.isError) return <ErrorBox error={stats.error} onRetry={() => void stats.refetch()} />;
  if (!stats.data) return null;

  return (
    <section className="space-y-2" aria-label="Thống kê luyện nói">
      <dl className="grid grid-cols-3 gap-2 text-center">
        {[
          { label: 'Lượt nói', value: stats.data.total },
          { label: 'Nhận ra từ', value: stats.data.matched },
          { label: 'Tỉ lệ khớp', value: `${stats.data.accuracy}%` },
        ].map(({ label, value }) => (
          <div key={label} className="card p-3">
            <dt className="muted text-sm">{label}</dt>
            <dd className="text-2xl font-black">{value}</dd>
          </div>
        ))}
      </dl>
      {stats.data.recent.length > 0 && (
        <details className="card p-3 text-sm">
          <summary className="cursor-pointer font-bold">Các lượt gần đây</summary>
          <ul className="mt-2 space-y-1">
            {stats.data.recent.map((attempt) => (
              <li key={attempt.id} className="wrap-anywhere">
                <span aria-label={attempt.matched ? 'Đúng' : 'Chưa đúng'}>{attempt.matched ? '✓' : '✗'}</span>{' '}
                <strong lang="en">{attempt.targetText}</strong> <span className="muted" lang="en">“{attempt.spoken}”</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function Session({ source, round, onRestart }: { source: SpeakingSource; round: number; onRestart: () => void }) {
  const session = useQuery({
    queryKey: ['speaking', 'session', source, round],
    queryFn: () => getSpeakingSession(source),
    staleTime: Infinity,
    gcTime: 0,
  });
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState({ matched: 0, xp: 0 });

  if (session.isPending) return <Spinner />;
  if (session.isError) return <ErrorBox error={session.error} onRetry={() => void session.refetch()} />;

  const { items, fallback } = session.data;
  if (!items.length) return <Empty title="Chưa có gì để luyện" hint="Hãy lưu thêm từ vào sổ." />;

  const item = items[index];
  if (!item) {
    return (
      <Celebration
        className="card"
        emoji="🎉"
        title="Xong lượt luyện nói!"
        description={`Nhận ra từ mục tiêu ${score.matched}/${items.length} câu · +${score.xp} XP`}
      >
        <button type="button" className="btn-primary" onClick={onRestart}>Luyện lượt mới</button>
      </Celebration>
    );
  }

  return (
    <>
      {fallback && (
        <p className="muted text-sm">
          {source === 'words' ? 'Sổ từ' : 'Danh sách mẫu câu'} của bạn đang trống, tạm luyện với từ trong chủ đề IELTS.
        </p>
      )}
      <p className="muted text-right text-sm font-bold">{index + 1}/{items.length}</p>
      <Target
        key={index}
        item={item}
        onNext={(matched, xp) => {
          setScore((value) => ({ matched: value.matched + Number(matched), xp: value.xp + xp }));
          setIndex((value) => value + 1);
        }}
      />
    </>
  );
}

function Target({ item, onNext }: { item: SpeakingItem; onNext: (matched: boolean, xp: number) => void }) {
  const queryClient = useQueryClient();
  const recorder = useRecorder();
  const speech = useSpeechRecognition();
  const [typed, setTyped] = useState('');
  const [recording, setRecording] = useState(false);
  // Giữ kết quả tốt nhất và tổng XP qua các lần thử của cùng một mục
  const [best, setBest] = useState({ matched: false, xp: 0 });
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const attempt = useMutation({
    mutationFn: (spoken: string) => sendAttempt({ targetType: item.targetType, targetText: item.targetText, spoken }),
    onSuccess: (result) => {
      setBest((value) => ({ matched: value.matched || result.matched, xp: value.xp + result.xp }));
      void queryClient.invalidateQueries({ queryKey: ['speaking', 'stats'] });
      void queryClient.invalidateQueries({ queryKey: ['home'] });
    },
  });

  function stop() {
    speech.stop();
    recorder.stop();
    setRecording(false);
  }

  async function start() {
    attempt.reset();
    setTyped('');
    const hasMic = await recorder.start();
    if (!hasMic || !mounted.current) return;
    setRecording(true);
    if (!speech.supported) return;
    speech.start((spoken) => {
      recorder.stop();
      setRecording(false);
      if (!spoken) return;
      setTyped(spoken);
      attempt.mutate(spoken);
    });
  }

  return (
    <section className="card space-y-4">
      <div className="text-center">
        <h2 className="wrap-anywhere font-display text-3xl font-black sm:text-4xl" lang="en">{item.targetText}</h2>
        {item.ipa && <p className="muted font-ipa">{item.ipa}</p>}
        {item.meaningVi && <p className="mt-1 font-bold text-brand-700 dark:text-brand-300">{item.meaningVi}</p>}
        <button type="button" className="btn-ghost mx-auto mt-2 flex" onClick={() => speak(item.targetText, item.audio)}>
          <Volume2 size={18} /> Nghe mẫu
        </button>
        {item.sentence && (
          <details className="mt-2 text-sm">
            <summary className="muted cursor-pointer">Xem câu gợi ý</summary>
            <p className="wrap-anywhere mt-1 italic" lang="en">“{item.sentence}”</p>
          </details>
        )}
      </div>

      {recording ? (
        <button type="button" className="btn-primary w-full" onClick={stop}><Square size={18} /> Dừng</button>
      ) : (
        <button
          type="button"
          className="btn-primary w-full"
          disabled={recorder.starting || attempt.isPending}
          onClick={() => void start()}
        >
          <Mic size={18} /> Bấm để nói
        </button>
      )}
      {speech.listening && <p className="muted text-center text-sm" role="status" lang="en">{speech.text || 'Listening…'}</p>}
      {recorder.error && <p className="error" role="alert">{recorder.error}</p>}
      {speech.error && <p className="error" role="alert">{speech.error}</p>}
      {recorder.url && <audio className="w-full" controls src={recorder.url} aria-label="Nghe lại giọng của bạn" />}

      <form
        className="flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (typed.trim()) attempt.mutate(typed.trim());
        }}
      >
        <input
          className="input min-w-0 flex-1"
          lang="en"
          maxLength={2000}
          value={typed}
          onChange={(event) => { setTyped(event.target.value); attempt.reset(); }}
          placeholder={speech.supported ? 'Hoặc gõ câu bạn vừa nói' : 'Trình duyệt không nhận dạng giọng nói — hãy gõ câu bạn nói'}
          aria-label="Câu bạn đã nói"
        />
        <button className="btn-ghost" disabled={!typed.trim() || recording || attempt.isPending}>Kiểm tra</button>
      </form>

      {attempt.isError && <p className="error" role="alert">{attempt.error.message}</p>}
      {attempt.data && (attempt.data.matched ? (
        <div className="space-y-2">
          <Celebration
            emoji="🎯"
            title="Đã nhận ra từ mục tiêu!"
            description={
              attempt.data.xp
                ? `+${attempt.data.xp} XP · Máy kiểm tra phát âm và sự xuất hiện của từ mục tiêu (chưa chấm ngữ pháp) — hãy tự đối chiếu với câu gợi ý.`
                : 'Mục này hôm nay đã được cộng XP rồi. Máy chỉ kiểm tra từ mục tiêu, chưa chấm ngữ pháp.'
            }
            className="py-2"
          />
          {!/\s/.test(item.targetText.trim()) && typed.trim().split(/\s+/).filter(Boolean).length < 5 && (
            <p className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-center text-xs font-medium text-amber-800 dark:text-amber-200">
              Mẹo IELTS: thử đặt câu hoàn chỉnh hơn (ít nhất 5–6 từ, có chủ ngữ và động từ) để luyện phản xạ nói tự nhiên hơn.
            </p>
          )}
        </div>
      ) : (
        <p className="rounded-xl bg-surface-2 p-3 text-center font-bold" role="status">
          Chưa nghe thấy đủ “{item.targetText}” (khớp {Math.round(attempt.data.score * 100)}%). Thử lại nhé!
        </p>
      ))}

      <button
        type="button"
        className="btn-ghost w-full"
        disabled={recording || attempt.isPending}
        onClick={() => onNext(best.matched, best.xp)}
      >
        {best.matched ? 'Tiếp theo' : 'Bỏ qua'}
      </button>
    </section>
  );
}
