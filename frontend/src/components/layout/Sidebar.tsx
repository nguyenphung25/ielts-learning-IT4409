import { LogOut } from 'lucide-react';
import { NavLink } from 'react-router';
import { useAuth, useLogout } from '../../hooks/useAuth.ts';
import { ADMIN_NAV, NAV } from './nav.ts';
import Brand from './Brand.tsx';
import { useHomeSummary } from './useHomeSummary.ts';

export function AccountMenu() {
  const { user } = useAuth();
  const logout = useLogout();
  return (
    <div className="space-y-2">
      {user?.role === 'admin' && <NavLink className="btn-ghost w-full" to={ADMIN_NAV.to}>
        <ADMIN_NAV.icon size={18} /> {ADMIN_NAV.label}
      </NavLink>}
      <div className="flex items-center gap-2.5 border-t border-line pt-3">
        <span className="icon-tile grid size-9 shrink-0 place-items-center rounded-full bg-brand font-display text-sm font-extrabold text-white">
          {user?.name.slice(0, 1).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-sm font-bold">{user?.name}</span>
          <span className="muted block truncate text-xs">{user?.email}</span>
        </span>
        <button type="button" className="grid size-10 shrink-0 place-items-center rounded-xl text-muted transition hover:bg-rose-500/10 hover:text-rose-600 disabled:opacity-50 dark:hover:text-rose-400"
          aria-label="Đăng xuất" title="Đăng xuất" onClick={() => logout.mutate()} disabled={logout.isPending}>
          <LogOut size={18} />
        </button>
      </div>
      {logout.error && <p role="alert" className="error text-sm">{logout.error.message}</p>}
    </div>
  );
}

export default function Sidebar() {
  const due = useHomeSummary()?.dueCount ?? 0;
  return (
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-line bg-surface px-3 py-5 md:flex">
      <div className="px-2"><Brand /></div>
      <nav aria-label="Điều hướng chính" className="-mx-1 mt-3 flex-1 space-y-0.5 overflow-y-auto px-1">
        {NAV.map(({ to, label, icon: Icon, group }, i) => (
          <div key={to}>
            {group && group !== NAV[i - 1]?.group && (
              <p className="px-2 pt-4 pb-1 text-[11px] font-bold tracking-widest text-muted uppercase short:pt-2.5">{group}</p>
            )}
            <NavLink to={to} end={to === '/'}
              className={({ isActive }) => `group flex items-center gap-3 rounded-xl px-2 py-1 text-[15px] font-semibold transition-colors ${isActive
                ? 'bg-brand-500/10 text-brand-700 dark:text-brand-300' : 'text-muted hover:bg-surface-2 hover:text-ink'}`}>
              {({ isActive }) => (
                <>
                  <span className={`grid size-8 shrink-0 place-items-center rounded-[10px] transition-transform duration-200 ${isActive
                    ? 'icon-tile bg-brand text-white' : 'group-hover:scale-110'}`}>
                    <Icon size={18} />
                  </span>
                  <span className={`flex-1 truncate ${isActive ? 'font-bold' : ''}`}>{label}</span>
                  {to === '/review' && due > 0 && (
                    <span className="rounded-full bg-orange-600 px-2 py-0.5 text-[11px] font-bold text-white">
                      {due > 99 ? '99+' : due}<span className="sr-only"> thẻ đến hạn</span>
                    </span>
                  )}
                </>
              )}
            </NavLink>
          </div>
        ))}
      </nav>
      <div className="mt-2"><AccountMenu /></div>
    </aside>
  );
}
