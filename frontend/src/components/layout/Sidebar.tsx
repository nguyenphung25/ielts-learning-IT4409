import { LogOut, type LucideIcon } from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router';
import { useAuth, useLogout } from '../../hooks/useAuth.ts';
import { cn } from '../../lib/cn.ts';
import { ADMIN_NAV, NAV } from './nav.ts';
import Brand from './Brand.tsx';
import { useHomeSummary } from './useHomeSummary.ts';

export function AccountMenu({ collapsed, hideAdmin }: { collapsed?: boolean; hideAdmin?: boolean }) {
  const { user } = useAuth();
  const logout = useLogout();
  return (
    <div className="space-y-2">
      {!hideAdmin && user?.role === 'admin' && <NavLink className="btn-ghost w-full" to={ADMIN_NAV.to}>
        <ADMIN_NAV.icon size={18} /> {ADMIN_NAV.label}
      </NavLink>}
      <div className={cn('flex items-center gap-2.5 border-t border-line pt-3', collapsed && 'flex-col')}>
        <span title={collapsed ? `${user?.name} — ${user?.email}` : undefined}
          className="icon-tile grid size-9 shrink-0 place-items-center rounded-full bg-brand font-display text-sm font-extrabold text-white">
          {user?.name.slice(0, 1).toUpperCase()}
        </span>
        {!collapsed && (
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-sm font-bold">{user?.name}</span>
            <span className="muted block truncate text-xs">{user?.email}</span>
          </span>
        )}
        <button type="button" className="grid size-10 shrink-0 place-items-center rounded-xl text-muted transition hover:bg-rose-500/10 hover:text-rose-600 disabled:opacity-50 dark:hover:text-rose-400"
          aria-label="Đăng xuất" title="Đăng xuất" onClick={() => logout.mutate()} disabled={logout.isPending}>
          <LogOut size={18} />
        </button>
      </div>
      {logout.error && <p role="alert" className="error text-sm">{logout.error.message}</p>}
    </div>
  );
}

interface LinkProps {
  to: string;
  label: string;
  icon: LucideIcon;
  also?: string[];
  badge?: number;
  small?: boolean;
  collapsed: boolean;
}

function SidebarLink({ to, label, icon: Icon, also = [], badge = 0, small, collapsed }: LinkProps) {
  const { pathname } = useLocation();
  const active = to === '/'
    ? pathname === '/'
    : [to, ...also].some((path) => pathname === path || pathname.startsWith(`${path}/`));
  const hint = badge ? `${badge} thẻ đến hạn` : '';
  return (
    <Link to={to} aria-current={active ? 'page' : undefined}
      title={collapsed ? (hint ? `${label} — ${hint}` : label) : undefined}
      className={cn(
        'group relative flex items-center rounded-xl font-semibold transition-colors',
        collapsed ? 'justify-center py-1 short:py-0.5' : small ? 'gap-3 px-2 py-1 text-sm' : 'gap-3 px-2 py-1 text-[15px] short:py-0.5',
        active ? 'bg-brand-500/10 text-ink' : 'text-muted hover:bg-surface-2 hover:text-ink',
      )}>
      <span className={cn(
        'grid shrink-0 place-items-center rounded-[10px] transition-transform duration-200',
        collapsed ? 'size-9' : small ? 'size-7' : 'size-8',
        active ? 'icon-tile bg-brand text-white' : 'group-hover:scale-110',
      )}>
        <Icon size={small ? 16 : 18} />
      </span>
      {collapsed ? (
        <>
          <span className="sr-only">{label}{hint && ` — ${hint}`}</span>
          {badge > 0 && <span aria-hidden="true" className="absolute top-1 right-2 size-2.5 rounded-full bg-orange-600 ring-2 ring-surface" />}
        </>
      ) : (
        <>
          <span className={cn('flex-1 truncate', active && 'font-bold')}>{label}</span>
          {badge > 0 && (
            <span className="rounded-full bg-orange-600 px-2 py-0.5 text-[11px] font-bold text-white">
              {badge > 99 ? '99+' : badge}<span className="sr-only"> thẻ đến hạn</span>
            </span>
          )}
        </>
      )}
    </Link>
  );
}

const MAIN = NAV.filter((item) => item.group !== 'Khác');
const SECONDARY = NAV.filter((item) => item.group === 'Khác');

export default function Sidebar({ collapsed }: { collapsed: boolean }) {
  const due = useHomeSummary()?.dueCount ?? 0;
  const { user } = useAuth();
  return (
    <aside id="sidebar" className={cn(
      'sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-surface py-5 lg:flex short:py-3',
      collapsed ? 'w-[72px] px-2' : 'w-64 px-3',
    )}>
      <div className={collapsed ? 'flex justify-center' : 'px-2'}><Brand compact={collapsed} /></div>
      <nav aria-label="Điều hướng chính" className="scrollbar-thin -mx-1 mt-3 flex-1 space-y-0.5 overflow-x-hidden overflow-y-auto px-1 short:mt-2">
        {MAIN.map(({ to, label, icon, group, also }, i) => (
          <div key={to}>
            {group && group !== MAIN[i - 1]?.group && (collapsed
              ? <div aria-hidden="true" className="mx-3 my-2.5 border-t border-line short:my-1.5" />
              : <p className="px-2 pt-4 pb-1 text-[11px] font-bold tracking-widest text-muted uppercase short:pt-2.5 short:pb-0.5">{group}</p>
            )}
            <SidebarLink to={to} label={label} icon={icon} also={also} collapsed={collapsed} badge={to === '/review' ? due : 0} />
          </div>
        ))}
      </nav>
      <div className="-mx-1 mt-2 space-y-0.5 border-t border-line px-1 pt-2">
        {[...SECONDARY, ...(user?.role === 'admin' ? [ADMIN_NAV] : [])].map(({ to, label, icon }) => (
          <SidebarLink key={to} to={to} label={label} icon={icon} small collapsed={collapsed} />
        ))}
      </div>
      <div className="mt-2"><AccountMenu collapsed={collapsed} hideAdmin /></div>
    </aside>
  );
}
