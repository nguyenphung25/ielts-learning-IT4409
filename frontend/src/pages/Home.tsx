import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Check, ChevronDown, ChevronUp, Compass, Layers, Play, Shapes, Sparkles, Target, Volume2 } from 'lucide-react';
import { Link } from 'react-router';
import { getHistory } from '../api/videos.ts';
import { Emoji3D } from '../components/ui/Emoji3D.tsx';
import ErrorBox from '../components/ui/ErrorBox.tsx';
import Spinner from '../components/ui/Spinner.tsx';
import { Term } from '../components/ui/Term.tsx';
import { fmtTime } from '../components/video/timing.ts';
import { api } from '../lib/api.ts';
import { cn } from '../lib/cn.ts';
import { speak } from '../lib/speak.ts';
import type { HomeSummary, TodayStep, TodayStepKey } from '../types/home.ts';
import type { WatchedVideo } from '../types/videos.ts';

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Chào buổi sáng';
  if (hour < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

function relativeTime(iso: string) {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Vừa xong';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} phút trước`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} ngày trước`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks} tuần trước`;
  return `${Math.floor(days / 30)} tháng trước`;
}

const POS_LABELS: Record<string, string> = {
  n: 'danh từ', noun: 'danh từ',
  v: 'động từ', verb: 'động từ',
  adj: 'tính từ', adjective: 'tính từ',
  adv: 'trạng từ', adverb: 'trạng từ',
  phrase: 'cụm từ', idiom: 'thành ngữ',
};

function XpRing({ value, goal }: { value: number; goal: number }) {
  const size = 104;
  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.min(1, Math.max(0, goal ? value / goal : 0));
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-white/20" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#ffffff"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          className="transition-[stroke-dashoffset] duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <p className="font-display text-3xl leading-none font-black tabular-nums">{value}</p>
        <p className="mt-0.5 text-xs font-semibold text-white/80">/ {goal} XP</p>
      </div>
    </div>
  );
}

function Hero({ h }: { h: HomeSummary }) {
  const todayDone = h.xpToday > 0;
  const headline = todayDone
    ? 'Tuyệt vời! Hôm nay bạn đã học rồi 🎉'
    : h.streak > 0
      ? `Giữ chuỗi ${h.streak} ngày nhé!`
      : 'Bắt đầu chuỗi học đầu tiên nào!';
  return (
    <section className="relative overflow-hidden rounded-3xl bg-hero p-6 text-white shadow-glow sm:p-8">
      <div className="relative flex flex-wrap items-center justify-between gap-6">
        <div className="min-w-0 max-w-xl">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-white/80">
            {greeting()} <Emoji3D emoji="👋" size={18} />
          </p>
          <h1 className="mt-1 font-display text-2xl leading-tight font-extrabold text-balance sm:text-3xl">{headline}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 py-1 pr-3 pl-1.5 text-sm font-bold">
              <Emoji3D emoji="🔥" size={22} className={cn('origin-bottom', todayDone ? 'animate-flicker' : 'opacity-70 grayscale')} />
              {h.streak} ngày liên tiếp
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 py-1 pr-3 pl-1.5 text-sm font-bold">
              <Emoji3D emoji="🏆" size={22} /> Kỷ lục {Math.max(h.bestStreak, h.streak)} ngày
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <XpRing value={h.xpToday} goal={h.dailyGoal} />
          <p className="flex max-w-24 items-center gap-1 text-sm leading-snug font-semibold text-white/85">
            Mục tiêu hôm nay <Term k="xp" icon className="text-white/80 hover:bg-white/20 hover:text-white dark:hover:text-white" />
          </p>
        </div>
      </div>
    </section>
  );
}

const STEP_META: Record<TodayStepKey, { emoji: string; short: string }> = {
  review: { emoji: '🗂️', short: 'Ôn thẻ' },
  watch: { emoji: '🎧', short: 'Nghe video' },
  shadow: { emoji: '🦜', short: 'Nói đuổi' },
  speak: { emoji: '🎙️', short: 'Nói lại' },
  fluency: { emoji: '⏱️', short: 'Trôi chảy' },
};

function Station({ step, current }: { step: TodayStep; current: boolean }) {
  return (
    <span
      className={cn(
        'relative flex size-14 shrink-0 items-center justify-center rounded-full border-2 transition-transform',
        step.done
          ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-500/15'
          : current
            ? 'border-brand-500 bg-surface shadow-[0_0_0_5px_color-mix(in_oklab,var(--color-brand-500)_18%,transparent)]'
            : 'border-line bg-surface-2',
      )}
    >
      <Emoji3D emoji={STEP_META[step.key].emoji} size={32} />
      {step.done && (
        <span className="absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full bg-emerald-500 text-white ring-2 ring-surface">
          <Check className="size-3" strokeWidth={3.5} />
        </span>
      )}
    </span>
  );
}

function TodayCard({ steps, isNewLearner }: { steps: TodayStep[]; isNewLearner: boolean }) {
  const [showPlan, setShowPlan] = useState(false);
  const finished = steps.filter((s) => s.done).length;
  const allDone = finished === steps.length && steps.length > 0;
  const next = steps.find((s) => !s.done);
  const n = steps.length;
  const lastFinished = steps.reduce((acc, s, i) => (s.done ? i : acc), -1);
  const line = n > 1 && lastFinished > 0 ? (lastFinished / (n - 1)) * 100 : 0;

  return (
    <section className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="font-display text-xl font-extrabold text-ink">Buổi học hôm nay</h2>
        <p className="text-sm font-semibold text-muted">
          {finished}/{n} bước · khoảng 40 phút
        </p>
      </div>
      <ol className="relative mt-5 grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }} aria-label="Các bước hôm nay">
        <div aria-hidden="true" className="absolute top-7 h-1 rounded-full bg-surface-3" style={{ left: `${50 / n}%`, right: `${50 / n}%` }} />
        <div
          aria-hidden="true"
          className="absolute top-7 h-1 rounded-full bg-emerald-400 transition-[width] duration-700"
          style={{ left: `${50 / n}%`, width: `calc(${line}% * ${(n - 1) / n})` }}
        />
        {steps.map((s) => {
          const isCurrent = next?.key === s.key && !allDone;
          const label = s.key === 'review' && isNewLearner ? 'Chọn chủ đề' : STEP_META[s.key].short;
          return (
            <li key={s.key} className="relative flex flex-col items-center px-0.5 text-center">
              <Link
                to={s.link}
                className="rounded-full transition-transform hover:scale-105"
                aria-label={`${s.title}${s.done ? ' (đã xong)' : ''}`}
              >
                <Station step={s} current={isCurrent} />
              </Link>
              <span className={cn('mt-2 text-xs leading-tight font-semibold', isCurrent ? 'text-ink' : 'text-muted')}>
                {label}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl bg-surface-2 p-4">
        <div className="min-w-0 flex-1 basis-56">
          <p className="text-xs font-bold tracking-wider text-brand-600 uppercase dark:text-brand-300">
            {allDone ? 'Hoàn thành' : isNewLearner ? 'Bắt đầu cho người mới' : 'Bước tiếp theo'}
          </p>
          <p className="font-extrabold text-ink">{allDone ? 'Đã xong buổi học hôm nay 🎉' : (next?.title ?? 'Tiếp tục')}</p>
          <p className="mt-0.5 text-sm leading-relaxed text-muted">
            {allDone ? 'Muốn học thêm? Thử một lượt nói trôi chảy 4/3/2 hoặc luyện tập từ vựng.' : next?.desc}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            aria-expanded={showPlan}
            onClick={() => setShowPlan((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-semibold text-muted hover:bg-surface-3 hover:text-ink"
          >
            {showPlan ? 'Ẩn kế hoạch' : 'Xem kế hoạch'}
            {showPlan ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
          </button>
          {isNewLearner && (
            <Link to="/placement" className="btn-ghost h-11 px-4 text-sm">
              Ước lượng vốn từ
            </Link>
          )}
          {next && !allDone && (
            <Link to={next.link} className="btn-primary h-11 px-6 text-sm">
              Bắt đầu
            </Link>
          )}
        </div>
      </div>

      {showPlan && (
        <ul className="mt-3 divide-y divide-line rounded-2xl border border-line bg-surface px-4" aria-label="Chi tiết kế hoạch hôm nay">
          {steps.map((s) => (
            <li key={s.key} className="flex flex-wrap items-center gap-3 py-3">
              <span className={cn(
                'flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                s.done ? 'bg-emerald-500 text-white' : 'bg-surface-2 text-muted',
              )}>
                {s.done ? <Check className="size-4" strokeWidth={3} /> : <Emoji3D emoji={STEP_META[s.key].emoji} size={18} />}
              </span>
              <div className="min-w-0 flex-1">
                <p className={cn('text-sm font-bold', s.done ? 'text-muted line-through' : 'text-ink')}>{s.title}</p>
                <p className="text-xs text-muted">{s.desc}</p>
              </div>
              {s.progress && (
                <span className={cn(
                  'rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums',
                  s.done ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-surface-2 text-muted',
                )}>
                  {s.progress}
                </span>
              )}
              {!s.done && (
                <Link to={s.link} className="text-xs font-bold text-brand-600 hover:underline dark:text-brand-300">
                  Làm ngay →
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ContinueWatching({ items }: { items: WatchedVideo[] }) {
  const [first, ...rest] = items;
  if (!first) return null;
  const progressOf = (v: WatchedVideo) => (v.durationSec > 0 ? Math.min(1, v.lastPosition / v.durationSec) : 0);
  const linkOf = (v: WatchedVideo) => `/watch/${v.id}${v.lastPosition >= 5 ? `?t=${Math.floor(v.lastPosition)}` : ''}`;

  return (
    <section>
      <div className="mb-3 flex items-end justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-extrabold text-ink">Xem tiếp</h2>
          <p className="text-xs text-muted">Video bạn đang học dở</p>
        </div>
        <Link to="/library" className="text-sm font-semibold text-brand-600 hover:underline dark:text-brand-300">
          Thư viện →
        </Link>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Link to={linkOf(first)} className="card card-hover group grid grid-cols-1 overflow-hidden p-0 sm:grid-cols-2 lg:col-span-3">
          <div className="relative aspect-video overflow-hidden bg-surface-3">
            <img src={first.thumbnail} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
            <span className="absolute inset-0 flex items-center justify-center bg-black/0 transition group-hover:bg-black/20">
              <span className="flex size-14 items-center justify-center rounded-full bg-white/90 text-brand-700 shadow-lift transition group-hover:scale-110">
                <Play className="ml-0.5 size-6 fill-current" />
              </span>
            </span>
            <div className="absolute inset-x-0 bottom-0 h-1.5 bg-black/25">
              <div className="h-full bg-orange-500" style={{ width: `${progressOf(first) * 100}%` }} />
            </div>
          </div>
          <div className="flex flex-col justify-center gap-1.5 p-5">
            <p className="line-clamp-2 font-display text-lg leading-snug font-extrabold text-ink">{first.title}</p>
            <p className="text-sm text-muted">
              Đã xem {fmtTime(first.lastPosition)}{first.durationSec ? ` / ${fmtTime(first.durationSec)}` : ''}
            </p>
            <p className="text-xs text-muted">{relativeTime(first.lastWatchedAt)}</p>
            <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-bold text-brand-600 dark:text-brand-300">
              Xem tiếp <ArrowRight className="size-4 transition group-hover:translate-x-1" />
            </span>
          </div>
        </Link>
        {rest.length > 0 && (
          <ul className="space-y-2 lg:col-span-2">
            {rest.slice(0, 3).map((v) => (
              <li key={v.id}>
                <Link to={linkOf(v)} className="group flex items-center gap-3 rounded-2xl p-2 transition hover:bg-surface-2">
                  <span className="relative aspect-video w-32 shrink-0 overflow-hidden rounded-xl bg-surface-3">
                    <img src={v.thumbnail} alt="" loading="lazy" className="h-full w-full object-cover" />
                    <span className="absolute inset-x-0 bottom-0 h-1 bg-black/25">
                      <span className="block h-full bg-orange-500" style={{ width: `${progressOf(v) * 100}%` }} />
                    </span>
                  </span>
                  <span className="min-w-0">
                    <span className="line-clamp-2 text-sm font-semibold text-ink group-hover:text-brand-600 dark:group-hover:text-brand-300">
                      {v.title}
                    </span>
                    <span className="text-xs text-muted">{relativeTime(v.lastWatchedAt)}</span>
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

const ACTIONS = [
  {
    to: '/review',
    title: 'Ôn tập thẻ',
    desc: 'Ôn lại đúng lúc sắp quên',
    icon: Layers,
    emoji: '🗂️',
    tint: 'from-brand-100 dark:from-brand-500/20',
    chip: 'bg-brand-500/12 text-brand-700 dark:text-brand-300',
  },
  {
    to: '/explore',
    title: 'Xem & nói đuổi',
    desc: 'Học qua video YouTube',
    icon: Compass,
    emoji: '🎬',
    tint: 'from-rose-100 dark:from-rose-500/20',
    chip: 'bg-rose-500/12 text-rose-700 dark:text-rose-300',
  },
  {
    to: '/practice',
    title: 'Luyện tập',
    desc: 'Trắc nghiệm, điền từ, nghe',
    icon: Target,
    emoji: '🎯',
    tint: 'from-amber-100 dark:from-amber-500/20',
    chip: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
  },
  {
    to: '/topics',
    title: 'Bộ từ chủ đề',
    desc: '26 chủ đề IELTS',
    icon: Shapes,
    emoji: '📚',
    tint: 'from-emerald-100 dark:from-emerald-500/20',
    chip: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
  },
];

function Shortcuts() {
  return (
    <section aria-label="Lối vào nhanh">
      <div className="stagger grid grid-cols-2 gap-3 lg:grid-cols-4">
        {ACTIONS.map((a) => {
          const Icon = a.icon;
          return (
            <Link key={a.to} to={a.to} className="card card-hover group relative min-h-36 overflow-hidden p-4 sm:min-h-40">
              <div aria-hidden="true" className={cn('absolute inset-0 bg-linear-to-br via-transparent to-transparent', a.tint)} />
              <Emoji3D
                emoji={a.emoji}
                size={88}
                className="absolute -right-2 -bottom-3 size-16 rotate-[-10deg] drop-shadow-[0_10px_12px_rgb(28_27_26/0.2)] transition-transform duration-300 group-hover:-rotate-2 group-hover:scale-110 sm:size-22"
              />
              <div className="relative pr-6">
                <p className={cn('mb-2 flex size-8 items-center justify-center rounded-xl', a.chip)}>
                  <Icon className="size-4.5" />
                </p>
                <p className="font-display text-[17px] leading-snug font-extrabold text-ink">{a.title}</p>
                <p className="mt-0.5 max-w-[70%] text-xs text-muted sm:max-w-44">{a.desc}</p>
              </div>
              <ArrowRight className="absolute top-4 right-4 size-4 text-muted transition group-hover:translate-x-1 group-hover:text-ink" />
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function WordOfDay({ h }: { h: HomeSummary }) {
  const w = h.wordOfTheDay;
  if (!w) return null;
  const posText = POS_LABELS[w.pos.toLowerCase()] ?? w.pos;
  return (
    <section className="card relative overflow-hidden p-5 lg:col-span-2">
      <div className="blob absolute -top-10 -right-10 size-36 text-amber-300/45" />
      <p className="relative flex items-center gap-1.5 text-xs font-bold tracking-wider text-amber-700 uppercase dark:text-amber-300">
        <Sparkles className="size-4" /> Từ của ngày
      </p>
      <div className="relative mt-2 flex flex-wrap items-center gap-2">
        <Link to={`/profile/${encodeURIComponent(w.word)}`} className="font-display text-2xl font-extrabold text-ink hover:text-brand-600 dark:hover:text-brand-300">
          {w.word}
        </Link>
        <button
          type="button"
          onClick={() => speak(w.word, '')}
          className="inline-flex size-8 items-center justify-center rounded-lg text-muted transition hover:bg-surface-2 hover:text-ink"
          aria-label={`Nghe phát âm ${w.word}`}
        >
          <Volume2 className="size-4" />
        </button>
        <span className="rounded-md bg-brand-500/15 px-1.5 py-0.5 text-[11px] font-extrabold text-brand-700 dark:text-brand-300">
          IELTS
        </span>
      </div>
      {(w.ipa || posText) && (
        <p className="relative text-sm text-muted">
          {w.ipa && <span className="font-ipa">{w.ipa}</span>}
          {w.ipa && posText && ' · '}
          {posText}
        </p>
      )}
      <p className="relative mt-2 font-semibold text-ink">{w.meaningVi}</p>
      {w.example && (
        <p className="relative mt-2 text-sm text-muted italic">
          “{w.example}”
          {w.exampleVi && <span className="mt-0.5 block not-italic">{w.exampleVi}</span>}
        </p>
      )}
    </section>
  );
}

function ProgressSummary({ h }: { h: HomeSummary }) {
  const pct = Math.min(100, h.needed > 0 ? (100 * h.current) / h.needed : 0);
  return (
    <section className="card flex flex-col p-5">
      <p className="text-xs font-bold tracking-wider text-muted uppercase">Tiến độ của bạn</p>
      <div className="mt-3 flex items-center gap-3">
        <Emoji3D emoji="⭐" size={40} />
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-extrabold text-ink">Cấp {h.level}</p>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-3">
            <div className="h-full rounded-full bg-brand transition-all duration-500" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-1 text-xs text-muted">
            {h.current}/{h.needed} <Term k="xp">XP</Term> tới cấp {h.level + 1}
          </p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-surface-2 p-3">
          <p className="font-display text-xl font-black text-ink tabular-nums">{h.vocabStats.total}</p>
          <p className="text-xs text-muted">từ trong sổ</p>
        </div>
        <div className="rounded-2xl bg-surface-2 p-3">
          <p className="font-display text-xl font-black text-ink tabular-nums">
            {h.milestonesSummary.unlocked}/{h.milestonesSummary.total}
          </p>
          <p className="text-xs text-muted">huy hiệu</p>
        </div>
      </div>
      <Link to="/progress" className="mt-3 inline-flex items-center gap-1.5 self-start rounded-xl px-2 py-1.5 font-display text-sm font-extrabold text-ink transition hover:bg-surface-2">
        <ArrowRight className="size-4" /> Xem chi tiết
      </Link>
    </section>
  );
}

export default function Home() {
  const q = useQuery({ queryKey: ['home'], queryFn: () => api.get<HomeSummary>('/home'), staleTime: 0 });
  const history = useQuery({ queryKey: ['videos', 'history'], queryFn: () => getHistory(), staleTime: 30_000 });
  if (q.isPending) return <Spinner />;
  if (q.error) return <ErrorBox error={q.error} onRetry={q.refetch} />;
  const h = q.data;

  return (
    <div className="space-y-6">
      <Hero h={h} />
      <TodayCard steps={h.todaySteps} isNewLearner={h.vocabStats.total === 0 && h.dueCount === 0} />
      <ContinueWatching items={history.data?.items ?? []} />
      <Shortcuts />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <WordOfDay h={h} />
        <ProgressSummary h={h} />
      </div>
    </div>
  );
}
