import { useQuery } from '@tanstack/react-query';
import { getProgress, type Progress as ProgressData } from '../api/settings.ts';
import { cn } from '../lib/cn.ts';
import { Emoji3D } from '../components/ui/Emoji3D.tsx';
import ErrorBox from '../components/ui/ErrorBox.tsx';
import Spinner from '../components/ui/Spinner.tsx';

const shortDay = (day: string) => `${day.slice(8)}/${day.slice(5, 7)}`;

function heatColor(xp: number, goal: number) {
  if (!xp) return 'bg-surface-2';
  if (xp >= goal) return 'bg-brand-600';
  return xp >= goal / 2 ? 'bg-brand-400' : 'bg-brand-200';
}

function Heatmap({ days, goal }: { days: ProgressData['heatmap']; goal: number }) {
  // Đệm ô trống để mỗi hàng là một thứ, bắt đầu từ thứ Hai
  const offset = (new Date(`${days[0].day}T00:00:00`).getDay() + 6) % 7;
  return (
    <div className="overflow-x-auto">
      <div className="grid w-max grid-flow-col grid-rows-7 gap-1">
        {Array.from({ length: offset }, (_, i) => <span key={`pad-${i}`} className="size-4" />)}
        {days.map((d) => (
          <span key={d.day} className={cn('size-4 rounded', heatColor(d.xp, goal))}
            title={`${shortDay(d.day)}: ${d.xp} XP`} />
        ))}
      </div>
    </div>
  );
}

function XpChart({ days, goal }: { days: ProgressData['last30']; goal: number }) {
  const max = Math.max(goal, ...days.map((d) => d.xp));
  const total = days.reduce((sum, d) => sum + d.xp, 0);
  return (
    <div>
      <div className="flex h-36 items-end gap-0.5" role="img" aria-label={`XP 30 ngày qua, tổng ${total}`}>
        {days.map((d) => (
          <span key={d.day} title={`${shortDay(d.day)}: ${d.xp} XP`}
            className={cn('flex-1 rounded-t', d.xp >= goal ? 'bg-brand-600' : d.xp ? 'bg-brand-300' : 'bg-surface-2')}
            style={{ height: `${Math.max((d.xp / max) * 100, 3)}%` }} />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-muted">
        <span>{shortDay(days[0].day)}</span>
        <span>Hôm nay</span>
      </div>
    </div>
  );
}

const VOCAB = [
  ['fresh', 'Mới', 'bg-slate-400'],
  ['learning', 'Đang học', 'bg-amber-400'],
  ['reviewing', 'Đang ôn', 'bg-sky-500'],
  ['known', 'Đã thuộc', 'bg-emerald-500'],
] as const;

export default function Progress() {
  const q = useQuery({ queryKey: ['progress'], queryFn: getProgress });
  const p = q.data;

  return (
    <div className="space-y-5">
      <header className="relative overflow-hidden rounded-3xl bg-hero px-5 py-7 text-white shadow-glow sm:px-8">
        <div className="flex items-center gap-3">
          <h1 className="min-w-0 flex-1 font-display text-2xl font-black sm:text-3xl">Tiến độ</h1>
          <Emoji3D emoji="📈" size={48} />
        </div>
        {p && (
          <div className="mt-2 max-w-md">
            <p className="text-sm text-white/85">Cấp {p.level} · {p.current}/{p.needed} XP để lên cấp</p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/25">
              <div className="h-full rounded-full bg-white" style={{ width: `${(p.current / p.needed) * 100}%` }} />
            </div>
          </div>
        )}
      </header>

      {q.isLoading && <Spinner />}
      {q.error && <ErrorBox error={q.error} onRetry={() => q.refetch()} />}

      {p && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              ['🔥', p.streak, 'Chuỗi ngày hiện tại'],
              ['🏆', p.bestStreak, 'Chuỗi dài nhất'],
              ['🌱', p.xpTotal, 'Tổng XP'],
              ['📚', p.vocab.total, 'Từ đã lưu'],
              ['🧠', p.totals.reviews, 'Lượt ôn'],
              ['📺', p.totals.watchMinutes, 'Phút xem video'],
              ['🎙️', p.totals.shadow + p.totals.dictation, 'Câu shadowing & chính tả'],
              ['📝', p.totals.practice, 'Lượt luyện tập'],
            ].map(([emoji, value, label]) => (
              <div key={label} className="card flex items-center gap-3 p-4">
                <Emoji3D emoji={String(emoji)} size={32} />
                <div className="min-w-0">
                  <p className="font-display text-2xl font-black">{value}</p>
                  <p className="text-xs text-muted">{label}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="card space-y-3">
              <h2 className="font-display text-lg font-extrabold">12 tuần qua</h2>
              <Heatmap days={p.heatmap} goal={p.dailyGoal} />
            </section>
            <section className="card space-y-3">
              <h2 className="font-display text-lg font-extrabold">XP 30 ngày (mục tiêu {p.dailyGoal})</h2>
              <XpChart days={p.last30} goal={p.dailyGoal} />
            </section>
          </div>

          <section className="card space-y-3">
            <h2 className="font-display text-lg font-extrabold">Vốn từ</h2>
            <div className="flex h-4 overflow-hidden rounded-full bg-surface-2">
              {VOCAB.map(([key, label, color]) => p.vocab[key] > 0 && (
                <span key={key} className={color} title={`${label}: ${p.vocab[key]}`}
                  style={{ width: `${(p.vocab[key] / p.vocab.total) * 100}%` }} />
              ))}
            </div>
            <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
              {VOCAB.map(([key, label, color]) => (
                <li key={key} className="flex items-center gap-2">
                  <span className={cn('size-3 rounded-full', color)} />
                  {label}: <b>{p.vocab[key]}</b>
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-lg font-extrabold">Cột mốc</h2>
            <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {p.milestones.map((m) => (
                <li key={m.id} className="card flex flex-col items-center gap-1 p-4 text-center">
                  <Emoji3D emoji={m.emoji} size={44} className={m.unlocked ? undefined : 'opacity-40 grayscale'} />
                  <p className="font-display font-extrabold">{m.title}</p>
                  <p className="text-xs text-muted">{m.desc}</p>
                  <p className="text-xs font-bold">{m.unlocked ? 'Đã đạt' : `${m.progress}/${m.target}`}</p>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
