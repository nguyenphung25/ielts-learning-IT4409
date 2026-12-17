import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { ArrowUpRight, Compass, Flame, Layers, RotateCcw, Trophy, Zap } from 'lucide-react';
import { api } from '../lib/api.ts';
import type { HomeSummary } from '../types/home.ts';
import { useAuth } from '../hooks/useAuth.ts';
import Spinner from '../components/ui/Spinner.tsx';
import ErrorBox from '../components/ui/ErrorBox.tsx';

function WeekChart({ days }: { days: HomeSummary['last7'] }) {
  const max = Math.max(1, ...days.map((d) => d.xp));
  const sum = days.reduce((total, day) => total + day.xp, 0);
  return (
    <section className="card sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold">7 ngày qua</h2>
        <span className="font-bold text-indigo-700 dark:text-indigo-300">{sum} XP</span>
      </div>
      <ol className="mt-6 grid grid-cols-7 gap-2 sm:gap-4">
        {days.map(({ day, xp }, i) => (
          <li key={day} className="flex flex-col items-center gap-2 text-xs font-bold sm:text-sm">
            <span className="tabular-nums">{xp}<span className="sr-only"> XP</span></span>
            <div className="flex h-28 w-full max-w-12 items-end overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
              <div className="w-full rounded-lg bg-indigo-500" style={{ height: `${100 * xp / max}%` }} />
            </div>
            <time dateTime={day} className={i === 6 ? 'text-indigo-700 dark:text-indigo-300' : 'muted'}>
              {i === 6 ? 'Nay' : day.slice(5).split('-').reverse().join('/')}
            </time>
          </li>
        ))}
      </ol>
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
      <header>
        <h1 className="text-3xl font-black tracking-tight wrap-anywhere">Chào {user?.name}!</h1>
        <p className="muted mt-1">{h.dueCount ? `Bạn có ${h.dueCount} thẻ đến hạn ôn tập.` : 'Bạn chưa có thẻ nào đến hạn ôn tập.'}</p>
      </header>
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5" aria-label="Tiến độ học">
        <div className="col-span-2 rounded-2xl bg-indigo-600 p-5 text-white">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-xl font-black"><Trophy size={22} />Cấp {h.level}</h2>
            <span className="text-sm font-bold">Tổng {h.xpTotal} XP</span>
          </div>
          <div className="mt-5 h-2 overflow-hidden rounded-full bg-indigo-400">
            <div className="h-full rounded-full bg-amber-300" style={{ width: `${100 * h.current / h.needed}%` }} />
          </div>
          <p className="mt-2 text-sm">Còn {h.needed - h.current} XP để lên cấp {h.level + 1}</p>
        </div>
        <div className="card">
          <Flame className="text-orange-500" />
          <p className="mt-2 text-2xl font-black">{h.streak} ngày</p>
          <p className="muted text-sm">Chuỗi ngày học</p>
        </div>
        <div className="card">
          <Zap className="text-amber-500" />
          <p className="mt-2 text-2xl font-black">{h.xpToday} XP</p>
          <p className="muted text-sm">Hôm nay</p>
        </div>
      </section>
      <WeekChart days={h.last7} />
      <nav aria-label="Học nhanh" className="grid gap-3 sm:grid-cols-3">
        {[
          { to: '/review', label: `Ôn tập (${h.dueCount})`, icon: RotateCcw },
          { to: '/explore', label: 'Xem video', icon: Compass },
          { to: '/topics', label: 'Bộ từ chủ đề', icon: Layers },
        ].map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} className="card flex items-center gap-3 font-extrabold hover:border-indigo-400">
            <Icon className="shrink-0 text-indigo-500" size={22} />{label}
            <ArrowUpRight className="ml-auto shrink-0 text-slate-400" size={18} />
          </Link>
        ))}
      </nav>
    </div>
  );
}
