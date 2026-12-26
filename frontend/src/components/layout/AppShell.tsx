import { Flame } from 'lucide-react';
import { Link, Outlet } from 'react-router';
import Sidebar from './Sidebar.tsx';
import BottomNav, { MobileMenu } from './BottomNav.tsx';
import Brand from './Brand.tsx';
import ThemeToggle from './ThemeToggle.tsx';
import { useHomeSummary } from './useHomeSummary.ts';

function StreakChip() {
  const home = useHomeSummary();
  if (!home) return null;
  const { streak, xpToday, dailyGoal } = home;
  const active = xpToday > 0;
  const hint = `Chuỗi ${streak} ngày học${active ? '' : ' — hôm nay chưa học'} · Hôm nay ${xpToday}/${dailyGoal} XP`;
  return (
    <Link to="/" title={hint} aria-label={hint} className="flex items-center gap-3 rounded-xl px-2 py-1.5 transition hover:bg-surface-2">
      <span className={`flex items-center gap-1 font-display text-sm font-extrabold ${active ? 'text-orange-500' : 'text-muted'}`}>
        <Flame className={`size-5 origin-bottom ${active ? 'animate-flicker fill-orange-400' : ''}`} />
        {streak}
      </span>
      <span className="hidden w-28 sm:block">
        <span className="mb-1 block text-right text-[11px] leading-none font-semibold text-muted">{xpToday}/{dailyGoal} XP</span>
        <span className="block h-1.5 overflow-hidden rounded-full bg-surface-3">
          <span className="block h-full rounded-full bg-brand" style={{ width: `${Math.min(100, (100 * xpToday) / (dailyGoal || 1))}%` }} />
        </span>
      </span>
    </Link>
  );
}

export default function AppShell() {
  return (
    <div className="min-h-dvh md:pl-64">
      <Sidebar />
      <header className="glass sticky top-0 z-10 border-b border-line">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-1 px-4 md:px-8 lg:px-10">
          <div className="md:hidden"><Brand /></div>
          <div className="flex-1" />
          <StreakChip />
          <ThemeToggle />
          <MobileMenu />
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 pt-6 pb-28 md:p-8 lg:p-10">
        <div className="animate-page"><Outlet /></div>
      </main>
      <BottomNav />
    </div>
  );
}
