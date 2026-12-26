import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import {
  ArrowRight, BookOpenText, CheckCircle2, Circle, Dumbbell, Layers, Mic, Play, RotateCcw, Shapes, Target, Video,
} from 'lucide-react';
import { api } from '../lib/api.ts';
import { getHistory } from '../api/videos.ts';
import { cn } from '../lib/cn.ts';
import { fmtTime } from '../components/video/timing.ts';
import { Emoji3D } from '../components/ui/Emoji3D.tsx';
import { Term } from '../components/ui/Term.tsx';
import type { WatchedVideo } from '../types/videos.ts';
import type { HomeSummary } from '../types/home.ts';
import { useAuth } from '../hooks/useAuth.ts';
import Spinner from '../components/ui/Spinner.tsx';
import ErrorBox from '../components/ui/ErrorBox.tsx';

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? 'Chào buổi sáng' : hour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
}

function GoalRing({ xp, goal }: { xp: number; goal: number }) {
  const radius = 49;
  const length = 2 * Math.PI * radius;
  const pct = goal ? Math.min(1, xp / goal) : 0;
  return (
    <div role="progressbar" aria-label="Mục tiêu XP hôm nay" aria-valuemin={0} aria-valuemax={goal}
      aria-valuenow={Math.min(xp, goal)} aria-valuetext={`${xp} trên ${goal} XP`}
      className="relative grid size-27 shrink-0 place-items-center">
      <svg viewBox="0 0 108 108" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="54" cy="54" r={radius} fill="none" strokeWidth="10" className="stroke-white/20" />
        {pct > 0 && (
          <circle cx="54" cy="54" r={radius} fill="none" strokeWidth="10" strokeLinecap="round" stroke="#ffffff"
            strokeDasharray={length} strokeDashoffset={length * (1 - pct)} className="transition-[stroke-dashoffset] duration-700" />
        )}
      </svg>
      <div className="text-center">
        <p className="font-display text-3xl font-black leading-none tabular-nums">{xp}</p>
        <p className="mt-1 text-xs font-semibold text-white/80">/ {goal} XP</p>
      </div>
    </div>
  );
}

const PILL = 'inline-flex items-center gap-1.5 rounded-full bg-white/15 py-1 pr-3 pl-1.5 text-sm font-bold';

function Hero({ data, name }: { data: HomeSummary; name?: string }) {
  const studied = data.xpToday > 0;
  return (
    <header className="relative overflow-hidden rounded-3xl bg-hero p-6 text-white shadow-glow sm:p-8">
      <div className="relative flex flex-wrap items-center justify-between gap-6">
        <div className="min-w-0 max-w-xl flex-1 basis-72">
          <p className="text-sm font-semibold wrap-anywhere text-white/80">{greeting()}{name ? `, ${name}` : ''} 👋</p>
          <h1 className="mt-1 text-2xl font-extrabold leading-tight text-balance sm:text-3xl">
            {studied ? 'Tuyệt vời! Hôm nay bạn đã học rồi' : data.streak > 0 ? `Giữ chuỗi ${data.streak} ngày nhé!` : 'Bắt đầu chuỗi học đầu tiên nào!'}
            {studied && <Emoji3D emoji="🎉" size={28} className="ml-2 align-[-0.2em]" />}
          </h1>
          <p className="mt-1.5 text-sm text-white/85">
            {data.dueCount ? `Bạn có ${data.dueCount} thẻ đến hạn ôn tập.` : 'Bạn chưa có thẻ nào đến hạn ôn tập.'}
          </p>
          <ul className="mt-4 flex flex-wrap gap-2.5">
            <li className={PILL}>
              <Emoji3D emoji="🔥" size={24} className={cn('origin-bottom', studied ? 'animate-flicker' : 'opacity-70 grayscale')} />
              {data.streak} ngày liên tiếp
            </li>
            <li className={PILL}><Emoji3D emoji="🏆" size={24} />Cấp {data.level} · {data.xpTotal} XP</li>
            <li className={PILL}><Emoji3D emoji="📚" size={24} />{data.vocabStats.total} từ đã lưu ({data.vocabStats.known} đã thuộc)</li>
          </ul>
          <p className="mt-3 text-xs font-semibold text-white/75">Còn {data.needed - data.current} XP để lên cấp {data.level + 1}</p>
        </div>
        <div className="flex items-center gap-3">
          <GoalRing xp={data.xpToday} goal={data.dailyGoal} />
          <p className="flex max-w-28 items-center gap-1 text-sm font-semibold leading-snug text-white/85">
            Mục tiêu hôm nay <Term k="xp" icon className="text-white/80 hover:bg-white/20 hover:text-white dark:hover:text-white" />
          </p>
        </div>
      </div>
    </header>
  );
}

const ACTIONS = [
  {
    to: '/review', title: 'Ôn tập thẻ', desc: 'Ôn lại đúng lúc sắp quên', icon: Layers, emoji: '🗂️',
    tint: 'from-brand-100 dark:from-brand-500/20', chip: 'bg-brand-500/12 text-brand-700 dark:text-brand-300',
  },
  {
    to: '/explore', title: 'Xem & shadowing', desc: 'Học qua video YouTube', icon: Video, emoji: '🎬',
    tint: 'from-rose-100 dark:from-rose-500/20', chip: 'bg-rose-500/12 text-rose-700 dark:text-rose-300',
  },
  {
    to: '/practice', title: 'Luyện tập 5 chế độ', desc: 'Trắc nghiệm, chính tả, ghép cặp…', icon: Target, emoji: '🎯',
    tint: 'from-amber-100 dark:from-amber-500/20', chip: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
  },
  {
    to: '/topics', title: '26 bộ từ IELTS', desc: 'Từ vựng theo chủ đề', icon: Shapes, emoji: '📚',
    tint: 'from-emerald-100 dark:from-emerald-500/20', chip: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
  },
];

const MORE_ACTIONS = [
  { to: '/fluency', title: 'Nói trôi chảy 4/3/2', desc: 'Một đề, ba vòng nói nhanh dần', icon: Mic, emoji: '🎙️' },
  { to: '/glossary', title: 'Giải thích thuật ngữ', desc: 'FSRS, shadowing, CEFR…', icon: BookOpenText, emoji: '📖' },
];

function Shortcuts({ dueCount }: { dueCount: number }) {
  return (
    <nav aria-label="Học nhanh" className="space-y-3">
      <div className="stagger grid grid-cols-2 gap-3 lg:grid-cols-4">
        {ACTIONS.map(({ to, title, desc, icon: Icon, emoji, tint, chip }) => (
          <Link key={to} to={to} className="card card-hover group relative min-h-36 overflow-hidden p-4 sm:min-h-40">
            <div aria-hidden="true" className={`absolute inset-0 bg-linear-to-br via-transparent to-transparent ${tint}`} />
            <Emoji3D emoji={emoji} size={80}
              className="absolute -right-2 -bottom-3 size-16 rotate-[-10deg] drop-shadow-[0_10px_12px_rgb(28_27_26/0.2)] transition-transform duration-300 group-hover:-rotate-2 group-hover:scale-110 sm:size-20" />
            <div className="relative">
              <p className="mb-2 flex items-center gap-2">
                <span className={`flex size-8 items-center justify-center rounded-xl ${chip}`}><Icon size={18} aria-hidden="true" /></span>
                {to === '/review' && dueCount > 0 && (
                  <span className="rounded-full bg-orange-600 px-2 py-0.5 text-xs font-bold text-white tabular-nums">
                    {dueCount}<span className="sr-only"> thẻ đến hạn</span>
                  </span>
                )}
              </p>
              <p className="pr-4 font-display text-[17px] font-extrabold leading-snug text-ink">{title}</p>
              <p className="mt-0.5 max-w-[70%] text-xs text-muted sm:max-w-40">{desc}</p>
            </div>
            <ArrowRight aria-hidden="true" className="absolute top-4 right-4 size-4 text-muted transition group-hover:translate-x-1 group-hover:text-ink" />
          </Link>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {MORE_ACTIONS.map(({ to, title, desc, icon: Icon, emoji }) => (
          <Link key={to} to={to} className="card card-hover group flex items-center gap-3 p-4">
            <Emoji3D emoji={emoji} size={44} className="transition-transform duration-300 group-hover:scale-110" />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 font-display font-extrabold text-ink">
                <Icon size={16} aria-hidden="true" className="shrink-0 text-brand-600 dark:text-brand-300" />{title}
              </span>
              <span className="block text-xs text-muted">{desc}</span>
            </span>
            <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-muted transition group-hover:translate-x-1" />
          </Link>
        ))}
      </div>
    </nav>
  );
}

const STEPS = {
  review: { title: 'Ôn thẻ FSRS', hint: 'Ôn hết thẻ đến hạn hoặc ít nhất 5 lượt', to: '/review', action: 'Ôn tập', icon: RotateCcw },
  video: { title: 'Xem video và luyện nghe nói', hint: 'Xem 2 phút, hoặc làm 1 câu shadowing / chính tả', to: '/explore', action: 'Xem video', icon: Mic },
  practice: { title: 'Luyện tập hoặc học từ mới', hint: 'Làm 1 bài luyện tập hoặc lưu 3 từ mới', to: '/practice', action: 'Luyện tập', icon: Dumbbell },
};

function TodayPlan({ plan }: { plan: HomeSummary['plan'] }) {
  const completed = plan.filter((step) => step.done).length;
  const allDone = completed === plan.length;
  return (
    <section className="card p-5 sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-extrabold">
          <Emoji3D emoji="✨" size={24} />Lộ trình học hôm nay
        </h2>
        <span className="font-bold text-brand-600 dark:text-brand-300">{completed}/{plan.length} bước</span>
      </div>
      <div aria-hidden="true" className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-brand shine transition-[width]" style={{ width: `${plan.length ? 100 * completed / plan.length : 0}%` }} />
      </div>
      {allDone && <p className="muted mt-2 text-sm">Bạn đã hoàn thành lộ trình hôm nay. Tuyệt vời!</p>}
      <ol className="mt-4 space-y-3">
        {plan.map(({ id, done }) => {
          const { title, hint, to, action, icon: Icon } = STEPS[id];
          return (
            <li key={id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface-2/60 p-3">
              {done
                ? <CheckCircle2 className="shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                : <Circle className="shrink-0 text-muted" aria-hidden="true" />}
              <div className="min-w-0 flex-1 basis-48">
                <p className="font-extrabold">{title}</p>
                <p className="muted text-sm">{hint}</p>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${done
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                : 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200'}`}>
                {done ? 'Đã xong' : 'Chưa xong'}
              </span>
              <Link to={to} className={done ? 'btn-ghost' : 'btn-primary'}><Icon size={18} />{action}</Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const RELATIVE = new Intl.RelativeTimeFormat('vi', { numeric: 'auto' });

function relativeTime(iso: string) {
  const minutes = Math.round((new Date(iso).getTime() - Date.now()) / 60_000);
  if (Math.abs(minutes) < 60) return RELATIVE.format(minutes, 'minute');
  const hours = Math.round(minutes / 60);
  return Math.abs(hours) < 24 ? RELATIVE.format(hours, 'hour') : RELATIVE.format(Math.round(hours / 24), 'day');
}

const resumeLink = (v: WatchedVideo) => `/watch/${v.id}${v.lastPosition >= 5 ? `?t=${Math.floor(v.lastPosition)}` : ''}`;
const watchedPct = (v: WatchedVideo) => (v.durationSec ? Math.min(100, (100 * v.lastPosition) / v.durationSec) : 0);
const videoTitle = (v: WatchedVideo) => v.title || 'Video chưa có tiêu đề';

function ContinueWatching() {
  const history = useQuery({ queryKey: ['videos', 'history'], queryFn: getHistory });
  const [first, ...rest] = history.data?.items ?? [];
  if (!first) return null;
  const others = rest.slice(0, 3);
  return (
    <section aria-label="Xem tiếp" className="space-y-3">
      <div className="flex items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold">Xem tiếp</h2>
          <p className="muted text-sm">Video bạn đang học dở</p>
        </div>
        <Link to="/explore" className="text-sm font-bold text-brand-600 hover:underline dark:text-brand-300">Khám phá →</Link>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Link to={resumeLink(first)}
          className={cn('card card-hover group grid grid-cols-1 overflow-hidden p-0 sm:grid-cols-2', others.length ? 'lg:col-span-3' : 'lg:col-span-5')}>
          <div className="relative aspect-video overflow-hidden bg-surface-3 sm:aspect-auto sm:min-h-48">
            <img src={first.thumbnail} alt="" loading="lazy"
              className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105" />
            <span aria-hidden="true" className="absolute inset-0 grid place-items-center transition group-hover:bg-black/20">
              <span className="grid size-14 place-items-center rounded-full bg-white/90 text-brand-700 shadow-lift transition group-hover:scale-110">
                <Play className="ml-0.5 size-6 fill-current" />
              </span>
            </span>
            <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1.5 bg-black/25">
              <div className="h-full bg-orange-500" style={{ width: `${watchedPct(first)}%` }} />
            </div>
          </div>
          <div className="flex min-w-0 flex-col justify-center gap-1.5 p-5">
            <p className="line-clamp-2 font-display text-lg font-extrabold leading-snug text-ink">{videoTitle(first)}</p>
            <p className="muted text-sm tabular-nums">
              Đã xem {fmtTime(first.lastPosition)}{first.durationSec ? ` / ${fmtTime(first.durationSec)}` : ''}
            </p>
            <p className="muted text-xs">{relativeTime(first.lastWatchedAt)}</p>
            <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-bold text-brand-600 dark:text-brand-300">
              Xem tiếp <ArrowRight aria-hidden="true" className="size-4 transition group-hover:translate-x-1" />
            </span>
          </div>
        </Link>
        {others.length > 0 && (
          <ul className="space-y-2 lg:col-span-2">
            {others.map((v) => (
              <li key={v.id}>
                <Link to={resumeLink(v)} className="group flex items-center gap-3 rounded-2xl p-2 transition hover:bg-surface-2">
                  <span className="relative aspect-video w-32 shrink-0 overflow-hidden rounded-xl bg-surface-3">
                    <img src={v.thumbnail} alt="" loading="lazy" className="size-full object-cover" />
                    <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 bg-black/25">
                      <span className="block h-full bg-orange-500" style={{ width: `${watchedPct(v)}%` }} />
                    </span>
                  </span>
                  <span className="min-w-0">
                    <span className="line-clamp-2 text-sm font-bold text-ink group-hover:text-brand-600 dark:group-hover:text-brand-300">{videoTitle(v)}</span>
                    <span className="muted text-xs">{relativeTime(v.lastWatchedAt)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function XpChart({ data }: { data: HomeSummary }) {
  const [range, setRange] = useState<7 | 14>(7);
  const days = range === 7 ? data.last7 : data.last14;
  const max = Math.max(1, ...days.map((d) => d.xp));
  const sum = days.reduce((total, day) => total + day.xp, 0);
  const stats = data.todayStats;
  const chips = [
    { label: 'Lượt ôn', value: stats.reviews },
    { label: 'Từ mới', value: stats.newWords },
    { label: 'Phút xem', value: Math.floor(stats.watchSeconds / 60) },
    { label: 'Shadowing', value: stats.shadow },
    { label: 'Chính tả', value: stats.dictation },
  ];
  // Chế độ 14 ngày trên màn hình hẹp: ẩn bớt nhãn để không chồng chữ
  const crowded = range === 14;
  return (
    <section className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold">{range} ngày qua</h2>
        <div className="flex items-center gap-3">
          <span className="font-bold text-brand-600 dark:text-brand-300">{sum} XP</span>
          <div role="group" aria-label="Khoảng thời gian" className="flex gap-1">
            {([7, 14] as const).map((n) => (
              <button key={n} type="button" aria-pressed={range === n} onClick={() => setRange(n)}
                className={`${range === n ? 'btn-primary' : 'btn-ghost'} px-3 text-sm`}>{n} ngày</button>
            ))}
          </div>
        </div>
      </div>
      <ol className={`mt-6 grid ${crowded ? 'grid-cols-14 gap-1 sm:gap-2' : 'grid-cols-7 gap-2 sm:gap-4'}`}>
        {days.map(({ day, xp }, i) => {
          const isToday = i === days.length - 1;
          const hideDate = crowded && (days.length - 1 - i) % 3 !== 0;
          return (
            <li key={day} className="flex min-w-0 flex-col items-center gap-2 text-xs font-bold sm:text-sm">
              <span className={`tabular-nums ${isToday ? 'text-brand-600 dark:text-brand-300' : ''} ${crowded ? 'max-sm:sr-only' : ''}`}>{xp}<span className="sr-only"> XP</span></span>
              <div title={`${xp} XP`} className="flex h-28 w-full max-w-12 items-end overflow-hidden rounded-xl bg-surface-2">
                <div className="w-full rounded-xl bg-brand transition-[height]" style={{ height: `${100 * xp / max}%` }} />
              </div>
              <time dateTime={day}
                className={`whitespace-nowrap ${isToday ? 'text-brand-600 dark:text-brand-300' : 'muted'} ${hideDate ? 'max-lg:invisible' : ''}`}>
                {isToday ? 'Nay' : day.slice(5).split('-').reverse().join('/')}
              </time>
            </li>
          );
        })}
      </ol>
      <h3 className="mt-5 text-sm font-extrabold">Hôm nay bạn đã luyện</h3>
      <ul className="mt-2 flex flex-wrap gap-2">
        {chips.map(({ label, value }) => (
          <li key={label} className="rounded-full bg-surface-2 px-3 py-1.5 text-sm font-bold">
            <span className="muted">{label}</span> <span className="tabular-nums">{value}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function Home() {
  const { user } = useAuth();
  const q = useQuery({ queryKey: ['home'], queryFn: () => api.get<HomeSummary>('/home'), staleTime: 0 });
  if (q.isPending) return <Spinner />;
  if (q.error) return <ErrorBox error={q.error} onRetry={q.refetch} />;
  const h = q.data;

  return (
    <div className="space-y-6">
      <Hero data={h} name={user?.name} />
      <TodayPlan plan={h.plan} />
      <ContinueWatching />
      <Shortcuts dueCount={h.dueCount} />
      <XpChart data={h} />
    </div>
  );
}
