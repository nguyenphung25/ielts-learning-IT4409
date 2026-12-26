import { LogOut } from 'lucide-react';
import { NavLink } from 'react-router';
import { useAuth, useLogout } from '../../hooks/useAuth.ts';
import { ADMIN_NAV, NAV } from './nav.ts';
import Brand from './Brand.tsx';
import ThemeToggle from './ThemeToggle.tsx';

export function AccountMenu() {
  const { user } = useAuth();
  const logout = useLogout();
  return (
    <div className="space-y-3">
      {user?.role === 'admin' && <NavLink className="btn-ghost w-full" to={ADMIN_NAV.to}>
        <ADMIN_NAV.icon size={18} /> {ADMIN_NAV.label}
      </NavLink>}
      <div className="flex items-center gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-indigo-100 font-black text-indigo-800">
          {user?.name.slice(0, 1).toUpperCase()}
        </span>
        <span className="truncate font-bold">{user?.name}</span>
        <button className="btn-ghost ml-auto px-3" aria-label="Đăng xuất" title="Đăng xuất"
          onClick={() => logout.mutate()} disabled={logout.isPending}><LogOut size={18} /></button>
      </div>
      {logout.error && <p role="alert" className="error">{logout.error.message}</p>}
    </div>
  );
}

export default function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col overflow-auto border-r border-slate-200 bg-white px-5 py-7 md:flex dark:border-slate-800 dark:bg-slate-900">
      <Brand />
      <nav aria-label="Điều hướng chính" className="my-9 flex flex-1 flex-col gap-1.5">
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'}
            className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-3 font-bold ${isActive
              ? 'bg-indigo-600 text-white' : 'muted hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
            <Icon size={20} /> {label}
          </NavLink>
        ))}
      </nav>
      <ThemeToggle className="mb-3 w-full shrink-0" showLabel />
      <AccountMenu />
    </aside>
  );
}
