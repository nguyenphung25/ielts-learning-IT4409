import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Mic, NotebookPen, Pause, Play, RotateCcw, Square, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  createSession, deleteSession, getSessions, getTopics, roundAudioUrl, saveRound, uploadRoundAudio,
} from '../api/fluency.ts';
import { Celebration } from '../components/ui/Celebration.tsx';
import { Emoji3D } from '../components/ui/Emoji3D.tsx';
import Empty from '../components/ui/Empty.tsx';
import ErrorBox from '../components/ui/ErrorBox.tsx';
import Spinner from '../components/ui/Spinner.tsx';
import { Term } from '../components/ui/Term.tsx';
import { useRecorder } from '../hooks/useRecorder.ts';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition.ts';
import type {
  FluencyMode, FluencyRound, FluencySession, FluencyTopic, RoundNo, RoundResult,
} from '../types/fluency.ts';

const MODES: { value: FluencyMode; label: string }[] = [
  { value: 'standard', label: 'Chuẩn 4 / 3 / 2 phút' },
  { value: 'quick', label: 'Nhanh 2 / 1,5 / 1 phút' },
];

const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
const signed = (n: number) => `${n > 0 ? '+' : ''}${n}`;
// CSDL trả chuỗi giờ UTC dạng YYYY-MM-DD HH:MM:SS không kèm múi giờ
const formatDate = (value: string) => new Date(`${value.replace(' ', 'T')}Z`).toLocaleString('vi-VN');

export default function Fluency() {
  const [session, setSession] = useState<FluencySession | null>(null);
  const topics = useQuery({ queryKey: ['fluency', 'topics'], queryFn: getTopics });

  if (topics.isPending) return <Spinner />;
  if (topics.isError) return <ErrorBox error={topics.error} onRetry={topics.refetch} />;

  if (session) {
    return (
      <Practice
        key={session.id}
        session={session}
        topic={topics.data.topics.find((t) => t.id === session.topicId)}
        onExit={() => setSession(null)}
      />
    );
  }
  return <Setup topics={topics.data.topics} onStart={setSession} />;
}

function Setup({ topics, onStart }: { topics: FluencyTopic[]; onStart: (session: FluencySession) => void }) {
  const [topicId, setTopicId] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [mode, setMode] = useState<FluencyMode>('standard');
  const create = useMutation({ mutationFn: createSession, onSuccess: (data) => onStart(data.session) });
  const ready = Boolean(topicId || customTitle.trim());
  const selectedTopic = topics.find((t) => t.id === topicId);

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <header className="relative overflow-hidden rounded-3xl bg-hero p-6 text-white shadow-glow [--hero-glow:var(--color-rose-400)] sm:p-8">
        <Emoji3D emoji="🎙️" size={96} className="absolute right-4 top-4 rotate-[8deg] max-sm:hidden" />
        <p className="text-xs font-extrabold tracking-widest text-white/85">LUYỆN NÓI TRÔI CHẢY</p>
        <div className="mt-1 flex items-center gap-2">
          <h1 className="text-2xl font-black sm:text-3xl">Bài luyện 4/3/2</h1>
          <Term k="fluency432" icon className="text-white! hover:bg-white/20!" />
        </div>
        <p className="mt-1 max-w-xl text-sm text-white/90 sm:pr-10">
          Nói cùng một đề ba lần với thời gian ngắn dần (kỹ thuật của Paul Nation) để nói nhanh và ít ngập ngừng hơn.
        </p>
      </header>
      <p className="muted text-sm">
        Sau mỗi vòng, bạn xem được tốc độ <Term k="wpm">từ/phút</Term> và số <Term k="filler">từ đệm</Term> để so sánh tiến bộ.
      </p>

      <form
        className="card space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          create.mutate({ mode, ...(topicId ? { topicId } : { customTitle: customTitle.trim() }) });
        }}
      >
        <fieldset>
          <legend className="mb-2 font-extrabold">Chọn đề tài IELTS Speaking Part 2</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {topics.map((topic) => (
              <button
                key={topic.id}
                type="button"
                aria-pressed={topicId === topic.id}
                className={`rounded-xl border p-3 text-left ${topicId === topic.id
                  ? 'border-brand-600 bg-brand-50 dark:bg-brand-950'
                  : 'border-line bg-surface-2/60 hover:border-brand-300'}`}
                onClick={() => { setTopicId(topic.id); setCustomTitle(''); }}
              >
                <span className="block font-bold">{topic.title}</span>
                <span className="muted block text-sm">{topic.titleVi}</span>
              </button>
            ))}
          </div>
        </fieldset>
        {selectedTopic && (
          <div className="rounded-2xl border border-brand-500/30 bg-brand-500/6 p-4 text-sm" lang="en">
            <p className="text-xs font-extrabold tracking-wider text-brand-700 uppercase dark:text-brand-300" lang="vi">
              Thẻ đề IELTS Part 2 (Cue Card)
            </p>
            <p className="mt-1 font-bold text-ink">{selectedTopic.prompt}</p>
            <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-ink/90">
              {selectedTopic.bullets.map((b) => <li key={b}>{b}</li>)}
            </ul>
          </div>
        )}
        <label className="block">
          <span className="mb-1 block font-bold">Hoặc tự nhập đề của bạn</span>
          <input
            className="input"
            maxLength={200}
            placeholder="Describe..."
            value={customTitle}
            onChange={(event) => { setCustomTitle(event.target.value); setTopicId(''); }}
          />
        </label>
        <fieldset className="flex flex-wrap gap-2">
          <legend className="mb-1 font-bold">Thời lượng</legend>
          {MODES.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              className={mode === value ? 'btn-primary' : 'btn-ghost'}
              onClick={() => setMode(value)}
            >
              {label}
            </button>
          ))}
        </fieldset>
        {create.isError && <p className="error" role="alert">{create.error.message}</p>}
        <button className="btn-primary w-full" disabled={!ready || create.isPending}>Bắt đầu luyện</button>
      </form>

      <History onResume={onStart} />
    </div>
  );
}

function History({ onResume }: { onResume: (session: FluencySession) => void }) {
  const queryClient = useQueryClient();
  const sessions = useQuery({ queryKey: ['fluency', 'sessions'], queryFn: getSessions });
  const remove = useMutation({
    mutationFn: deleteSession,
    onSuccess: () => {
      toast.success('Đã xoá phiên luyện.');
      return queryClient.invalidateQueries({ queryKey: ['fluency', 'sessions'] });
    },
  });

  if (sessions.isPending) return <Spinner />;
  if (sessions.isError) return <ErrorBox error={sessions.error} onRetry={sessions.refetch} />;

  return (
    <section className="space-y-3">
      <h2 className="text-xl font-black">Lịch sử luyện</h2>
      {remove.isError && <p className="error" role="alert">{remove.error.message}</p>}
      {!sessions.data.sessions.length && <Empty title="Chưa có phiên nào" hint="Chọn một đề tài để bắt đầu." />}
      {sessions.data.sessions.map((item) => (
        <article key={item.id} className="card card-hover flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="min-w-0">
            <h3 className="font-bold">{item.topicTitle}</h3>
            <p className="muted text-sm">
              {formatDate(item.createdAt)} · {MODES.find((m) => m.value === item.mode)?.label}
            </p>
            <p className="mt-1 text-sm">
              {[1, 2, 3].map((no) => item.rounds.find((r) => r.roundNo === no)?.wpm ?? '–').join(' → ')} từ/phút
              {item.wpmDelta !== null && <strong> ({signed(item.wpmDelta)})</strong>}
            </p>
          </div>
          <div className="flex gap-2">
            {item.rounds.length < 3 && <button className="btn-ghost" onClick={() => onResume(item)}>Tiếp tục</button>}
            <button
              className="btn-ghost"
              aria-label={`Xoá phiên ${item.topicTitle}`}
              disabled={remove.isPending}
              onClick={() => { if (window.confirm('Xoá phiên luyện này?')) remove.mutate(item.id); }}
            >
              <Trash2 size={18} />
            </button>
          </div>
          {item.rounds.some((r) => r.hasAudio) && (
            <details className="w-full text-sm">
              <summary className="cursor-pointer font-bold">Nghe lại bản ghi</summary>
              <ul className="mt-2 space-y-2">
                {item.rounds.filter((r) => r.hasAudio).map((r) => (
                  <li key={r.id} className="flex items-center gap-2">
                    <span className="w-16 shrink-0">Vòng {r.roundNo}</span>
                    <audio className="min-w-0 flex-1" controls preload="none" src={roundAudioUrl(r.id)}
                      aria-label={`Bản ghi vòng ${r.roundNo}`} />
                  </li>
                ))}
              </ul>
            </details>
          )}
        </article>
      ))}
    </section>
  );
}

interface PracticeProps {
  session: FluencySession;
  topic?: FluencyTopic;
  onExit: () => void;
}

const firstMissing = (rounds: FluencyRound[]) =>
  ([1, 2, 3] as const).find((no) => !rounds.some((r) => r.roundNo === no)) ?? null;

function PrepCard({ notes, onNotes }: { notes: string; onNotes: (v: string) => void }) {
  const [secLeft, setSecLeft] = useState(60);
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!active) return;
    if (secLeft <= 0) {
      setActive(false);
      return;
    }
    const id = window.setInterval(() => {
      setSecLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [active, secLeft <= 0]);

  return (
    <section className="card space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <NotebookPen size={18} className="text-brand-600 dark:text-brand-300" />
          <h2 className="font-display text-base font-extrabold">Chuẩn bị 1 phút & giấy nháp (IELTS Part 2)</h2>
        </div>
        <div className="flex items-center gap-2">
          <span
            role="timer"
            aria-label="Thời gian chuẩn bị còn lại"
            className={`font-display text-xl font-black tabular-nums ${secLeft === 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-ink'}`}
          >
            {clock(secLeft)}
          </span>
          <button
            type="button"
            className="btn-ghost h-8 px-2.5 text-xs"
            onClick={() => {
              if (secLeft === 0) setSecLeft(60);
              setActive((v) => !v);
            }}
          >
            {active ? <><Pause size={14} /> Tạm dừng</> : <><Play size={14} /> {secLeft === 60 ? 'Đếm 1 phút' : secLeft === 0 ? 'Đếm lại' : 'Tiếp tục'}</>}
          </button>
          {secLeft < 60 && (
            <button
              type="button"
              className="btn-ghost h-8 px-2 text-xs"
              aria-label="Đặt lại 1 phút"
              onClick={() => { setActive(false); setSecLeft(60); }}
            >
              <RotateCcw size={14} />
            </button>
          )}
        </div>
      </div>
      {secLeft === 0 && (
        <p className="rounded-xl bg-emerald-500/12 px-3 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
          Hết 1 phút chuẩn bị! Bạn có thể bấm “Bắt đầu nói” bên dưới và nhìn ghi chú nháp khi nói.
        </p>
      )}
      <textarea
        className="input min-h-20 text-sm"
        maxLength={2000}
        value={notes}
        onChange={(e) => onNotes(e.target.value)}
        placeholder="Ghi nhanh từ khoá cho từng ý (Who / When / Details / Why) — bản nháp sẽ luôn hiện cạnh bạn trong suốt 3 vòng nói…"
        aria-label="Giấy nháp chuẩn bị nói Part 2"
      />
    </section>
  );
}

function Practice({ session, topic, onExit }: PracticeProps) {
  const [rounds, setRounds] = useState(session.rounds);
  const [current, setCurrent] = useState<RoundNo | null>(() => firstMissing(session.rounds));
  const [notes, setNotes] = useState('');

  function onSaved(round: FluencyRound) {
    setRounds((list) => [...list.filter((r) => r.roundNo !== round.roundNo), round]
      .sort((a, b) => a.roundNo - b.roundNo));
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <header className="flex items-center justify-between gap-3">
        <div>
          <p className="muted text-xs font-extrabold tracking-widest">PHIÊN LUYỆN 3 VÒNG</p>
          <h1 className="mt-1 text-2xl font-black">{session.topicTitle}</h1>
        </div>
        <button className="btn-ghost shrink-0" onClick={onExit}>Thoát</button>
      </header>

      {topic && (
        <section className="card grid gap-4 sm:grid-cols-2" lang="en">
          <div>
            <p className="text-xs font-extrabold tracking-wider text-brand-700 uppercase dark:text-brand-300" lang="vi">
              Thẻ đề IELTS Part 2
            </p>
            <p className="mt-1 font-bold">{topic.prompt}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {topic.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
            </ul>
          </div>
          <div>
            <p className="font-bold" lang="vi">Cụm từ gợi ý</p>
            <ul className="muted mt-2 space-y-1">
              {topic.usefulPhrases.map((phrase) => <li key={phrase}>{phrase}</li>)}
            </ul>
          </div>
        </section>
      )}

      {current !== null && <PrepCard notes={notes} onNotes={setNotes} />}

      {current === null && (
        <Celebration
          className="card"
          emoji="🏆"
          title="Bạn đã hoàn thành cả 3 vòng!"
          description="So sánh các chỉ số bên dưới để thấy mình nói trôi chảy hơn thế nào."
        />
      )}

      {current !== null && (
        <RoundPanel
          key={current}
          sessionId={session.id}
          roundNo={current}
          targetSec={session.targets[current - 1]}
          onSaved={onSaved}
          onNext={() => setCurrent(firstMissing(rounds))}
        />
      )}

      {rounds.length > 0 && <Comparison rounds={rounds} />}
      {current === null && <button className="btn-primary w-full" onClick={onExit}>Hoàn thành phiên luyện</button>}
    </div>
  );
}

interface RoundPanelProps {
  sessionId: number;
  roundNo: RoundNo;
  targetSec: number;
  onSaved: (round: FluencyRound) => void;
  onNext: () => void;
}

function RoundPanel({ sessionId, roundNo, targetSec, onSaved, onNext }: RoundPanelProps) {
  const queryClient = useQueryClient();
  const recorder = useRecorder();
  const speech = useSpeechRecognition();
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [transcript, setTranscript] = useState('');
  const [result, setResult] = useState<RoundResult | null>(null);
  const startedAt = useRef(0);
  const runningRef = useRef(false);
  const restartTimer = useRef<number | undefined>(undefined);
  const quickFailures = useRef(0);
  const mounted = useRef(true);

  const save = useMutation({
    mutationFn: async () => {
      const data = await saveRound(sessionId, { roundNo, targetSec, durationSec: elapsed, transcript });
      if (!recorder.blob) return data;
      // Vòng đã lưu xong; tải âm thanh lỗi thì chỉ cảnh báo
      try {
        await uploadRoundAudio(data.round.id, recorder.blob);
        return { ...data, round: { ...data.round, hasAudio: true } };
      } catch {
        toast.warning('Đã lưu chỉ số nhưng chưa lưu được bản ghi âm.');
        return data;
      }
    },
    onSuccess: (data) => {
      toast.success(`Đã lưu vòng ${roundNo}.`);
      setResult(data);
      onSaved(data.round);
      void queryClient.invalidateQueries({ queryKey: ['fluency', 'sessions'] });
      void queryClient.invalidateQueries({ queryKey: ['home'] });
    },
  });

  // Trình duyệt tự dừng nhận dạng khi người nói ngừng, nên phải bật lại cho đến hết vòng
  function listen() {
    const began = Date.now();
    speech.start((segment) => {
      if (segment) setTranscript((text) => `${text} ${segment}`.trim());
      // Lỗi liên tiếp ngay khi vừa bật (mất mạng, bị chặn) thì thôi, tránh lặp vô hạn
      quickFailures.current = !segment && Date.now() - began < 1000 ? quickFailures.current + 1 : 0;
      if (runningRef.current && quickFailures.current < 3) restartTimer.current = window.setTimeout(listen, 250);
    });
  }

  async function start() {
    setTranscript('');
    setElapsed(0);
    setResult(null);
    save.reset();
    const recording = await recorder.start();
    if (!mounted.current) return;
    // Không có micro vẫn chạy đồng hồ để người học tự nói rồi nhập bản ghi
    startedAt.current = Date.now();
    runningRef.current = true;
    quickFailures.current = 0;
    setRunning(true);
    if (recording) listen();
  }

  function stop() {
    if (!runningRef.current) return;
    runningRef.current = false;
    window.clearTimeout(restartTimer.current);
    setRunning(false);
    setElapsed(Math.min(targetSec, Math.max(1, Math.round((Date.now() - startedAt.current) / 100) / 10)));
    recorder.stop();
    speech.stop();
  }

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      runningRef.current = false;
      window.clearTimeout(restartTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      const seconds = (Date.now() - startedAt.current) / 1000;
      if (seconds >= targetSec) stop();
      else setElapsed(seconds);
    }, 250);
    return () => window.clearInterval(timer);
  }, [running]);

  const liveText = running && speech.listening ? `${transcript} ${speech.text}`.trim() : transcript;

  return (
    <section className="card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-black">Vòng {roundNo}/3 · {clock(targetSec)}</h2>
        <p className="text-4xl font-black tabular-nums" role="timer" aria-label="Thời gian còn lại">
          {clock(Math.ceil(targetSec - elapsed))}
        </p>
      </div>

      {running ? (
        <button className="btn-primary w-full" onClick={stop}><Square size={18} /> Dừng</button>
      ) : (
        <button
          className={elapsed ? 'btn-ghost w-full' : 'btn-primary w-full'}
          disabled={recorder.starting || save.isPending}
          onClick={() => void start()}
        >
          <Mic size={18} /> {elapsed ? 'Nói lại vòng này' : 'Bắt đầu nói'}
        </button>
      )}

      {recorder.error && <p className="error" role="alert">{recorder.error}</p>}
      {speech.error && <p className="error" role="alert">{speech.error}</p>}
      {!speech.supported && (
        <p className="muted text-sm">
          Trình duyệt này không nhận dạng được giọng nói. Sau khi nói, hãy nghe lại và tự nhập nội dung bên dưới.
        </p>
      )}
      {recorder.url && <audio className="w-full" controls src={recorder.url} />}

      <label className="block">
        <span className="mb-1 block font-bold">Nội dung bạn đã nói (có thể sửa trước khi lưu)</span>
        <textarea
          className="input min-h-32"
          lang="en"
          maxLength={20000}
          readOnly={running}
          value={liveText}
          onChange={(event) => { setTranscript(event.target.value); setResult(null); }}
        />
      </label>

      {save.isError && <p className="error" role="alert">{save.error.message}</p>}
      {!result && (
        <button
          className="btn-primary w-full"
          disabled={running || speech.listening || !elapsed || !transcript.trim() || save.isPending}
          onClick={() => save.mutate()}
        >
          Lưu vòng và xem chỉ số
        </button>
      )}

      {result && (
        <div className="space-y-3" role="status">
          <dl className="grid grid-cols-3 gap-2 text-center">
            {[
              { label: 'Từ/phút', term: 'wpm', value: result.analysis.wpm },
              { label: 'Số từ', value: result.analysis.wordCount },
              { label: 'Từ đệm', term: 'filler', value: result.analysis.fillerCount },
            ].map(({ label, term, value }) => (
              <div key={label} className="rounded-xl bg-surface-2 p-3">
                <dt className="muted text-sm">{term ? <Term k={term}>{label}</Term> : label}</dt>
                <dd className="text-2xl font-black">{value}</dd>
              </div>
            ))}
          </dl>
          {result.analysis.fillerCount > 0 && (
            <p className="muted text-sm">
              Từ đệm (ước lượng): {Object.entries(result.analysis.fillers).map(([w, n]) => `${w} × ${n}`).join(', ')}
            </p>
          )}
          {result.xp > 0 && <p className="font-bold text-emerald-700 dark:text-emerald-400">+{result.xp} XP</p>}
          <button className="btn-primary w-full" onClick={onNext}>
            {roundNo === 3 ? 'Xem tổng kết' : 'Sang vòng tiếp theo'}
          </button>
        </div>
      )}
    </section>
  );
}

function Comparison({ rounds }: { rounds: FluencyRound[] }) {
  const rows: [string, (round: FluencyRound) => string | number, string?][] = [
    ['Thời gian nói', (r) => clock(r.durationSec)],
    ['Số từ', (r) => r.wordCount],
    ['Từ/phút', (r) => r.wpm, 'wpm'],
    ['Từ đệm', (r) => r.fillerCount, 'filler'],
  ];
  const byNo = [1, 2, 3].map((no) => rounds.find((r) => r.roundNo === no));
  const [first, , third] = byNo;

  return (
    <section className="card space-y-3">
      <h2 className="text-xl font-black">So sánh các vòng</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-center">
          <thead>
            <tr>
              <th className="text-left">Chỉ số</th>
              {[1, 2, 3].map((no) => <th key={no} className="p-2">Vòng {no}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, value, term]) => (
              <tr key={label} className="border-t border-line">
                <th scope="row" className="py-2 text-left font-semibold">{term ? <Term k={term}>{label}</Term> : label}</th>
                {byNo.map((round, i) => <td key={i} className="p-2">{round ? value(round) : '–'}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rounds.length === 3 && first && third && (
        <p className="font-bold">
          Tốc độ vòng 3 so với vòng 1: {signed(Math.round((third.wpm - first.wpm) * 10) / 10)} từ/phút
        </p>
      )}
    </section>
  );
}
