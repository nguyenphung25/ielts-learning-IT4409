import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { LogOut, ShieldAlert, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../lib/api.ts';
import type { User } from '../types/auth.ts';
import { useAuth, useLogout } from '../hooks/useAuth.ts';
import { Emoji3D } from '../components/ui/Emoji3D.tsx';
import ErrorBox from '../components/ui/ErrorBox.tsx';
import Modal from '../components/ui/Modal.tsx';
import Spinner from '../components/ui/Spinner.tsx';
import TenseReports from '../components/admin/TenseReports.tsx';
import TranslationCard, { type ServerSettings } from '../components/admin/TranslationCard.tsx';

interface Account extends User { word_count: number; created_at: string }

export default function Admin() {
  const { user } = useAuth();
  const logout = useLogout();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'admin';
  const client = useQueryClient();
  const users = useQuery({ queryKey: ['users'], queryFn: () => api.get<Account[]>('/admin/users'), enabled: isAdmin });
  const settings = useQuery({ queryKey: ['admin-settings'], queryFn: () => api.get<ServerSettings>('/admin/settings'), enabled: isAdmin });
  const changeRole = useMutation({
    mutationFn: (account: User) => api.patch(`/admin/users/${account.id}`, {
      role: account.role === 'admin' ? 'user' : 'admin',
    }),
    onSuccess: (_data, account) => {
      toast.success(account.role === 'admin' ? `Đã gỡ quyền quản trị của ${account.name}.` : `Đã cấp quyền quản trị cho ${account.name}.`);
      return client.invalidateQueries({ queryKey: ['users'] });
    },
  });
  const [deleting, setDeleting] = useState<Account | null>(null);
  const remove = useMutation({
    mutationFn: (account: Account) => api.del(`/admin/users/${account.id}`),
    onSuccess: (_data, account) => {
      toast.success(`Đã xoá tài khoản ${account.email}.`);
      setDeleting(null);
      return client.invalidateQueries({ queryKey: ['users'] });
    },
  });
  const closeDelete = () => {
    if (remove.isPending) return;
    setDeleting(null);
    remove.reset();
  };
  const registration = useMutation({
    mutationFn: (allowRegistration: boolean) => api.put<ServerSettings>('/admin/settings', { allowRegistration }),
    onSuccess: (data) => {
      toast.success(data.allowRegistration ? 'Đã mở đăng ký tài khoản.' : 'Đã tắt đăng ký tài khoản.');
      client.setQueryData(['admin-settings'], data);
    },
  });

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <div className="card space-y-4 p-6 text-center sm:p-8">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
            <ShieldAlert className="size-7" />
          </div>
          <h1 className="font-display text-2xl font-black text-ink">Chỉ dành cho quản trị viên</h1>
          <p className="text-sm leading-relaxed text-muted">
            Tài khoản <b>{user?.email}</b> đang ở quyền học viên nên không thể truy cập trang Quản trị (<code>/admin</code>).
          </p>
          <div className="flex flex-wrap justify-center gap-2.5 pt-2">
            <Link to="/" className="btn-ghost">Về Trang chủ</Link>
            <button
              type="button"
              className="btn-primary"
              disabled={logout.isPending}
              onClick={() => logout.mutate(undefined, { onSuccess: () => navigate('/login?next=%2Fadmin', { replace: true }) })}
            >
              <LogOut className="size-4" /> Đăng nhập tài khoản Admin
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (users.error) return <ErrorBox error={users.error} onRetry={users.refetch} />;
  if (settings.error) return <ErrorBox error={settings.error} onRetry={settings.refetch} />;
  if (!users.data || !settings.data) return <Spinner />;
  return (
    <div className="space-y-5">
      <header className="flex items-center gap-3">
        <Emoji3D emoji="🛡️" size={56} />
        <div>
          <h1 className="text-3xl font-black">Quản trị</h1>
          <p className="muted text-sm">Đăng ký, quyền tài khoản, nguồn dịch và báo lỗi.</p>
        </div>
      </header>
      <label className="card flex items-center justify-between gap-4 font-bold">
        Cho phép đăng ký
        <input type="checkbox" role="switch" checked={settings.data.allowRegistration}
          className="size-6 accent-brand-600" disabled={registration.isPending}
          onChange={(event) => registration.mutate(event.target.checked)} />
      </label>
      {registration.error && <ErrorBox error={registration.error} />}
      <TranslationCard settings={settings.data} />
      <h2 className="text-xl font-extrabold">Tài khoản ({users.data.length})</h2>
      {changeRole.error && <ErrorBox error={changeRole.error} />}
      <ul className="space-y-3">
        {users.data.map((account) => (
          <li key={account.id} className="card card-hover grid items-center gap-3 p-4 lg:grid-cols-[1fr_auto_auto]">
            <div className="min-w-0 wrap-anywhere">
              <p className="font-extrabold">{account.name}{user?.id === account.id && ' (bạn)'}</p>
              <p className="muted text-sm">{account.email}</p>
            </div>
            <p className="flex items-center gap-2 text-sm">
              <span className={account.role === 'admin'
                ? 'rounded-full bg-brand-100 px-2.5 py-0.5 font-bold text-brand-800 dark:bg-brand-500/15 dark:text-brand-300'
                : 'rounded-full bg-surface-2 px-2.5 py-0.5 font-bold text-muted'}>
                {account.role === 'admin' ? 'Quản trị viên' : 'Học viên'}
              </span>
              <span className="muted">{account.word_count} từ</span>
            </p>
            {user?.id !== account.id && (
              <div className="flex flex-wrap gap-2">
                <button className="btn-ghost text-sm" disabled={changeRole.isPending}
                  onClick={() => changeRole.mutate(account)}>
                  {account.role === 'admin' ? 'Gỡ quyền quản trị' : 'Cấp quyền quản trị'}
                </button>
                <button className="btn-ghost text-sm text-rose-600 dark:text-rose-300"
                  aria-label={`Xoá tài khoản ${account.email}`} onClick={() => setDeleting(account)}>
                  <Trash2 size={16} /> Xoá
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <Modal open={deleting !== null} onClose={closeDelete} title="Xoá tài khoản?">
        {deleting && (
          <div className="space-y-4">
            <div className="rounded-xl bg-surface-2 p-3 wrap-anywhere">
              <p className="font-extrabold">{deleting.name}</p>
              <p className="muted text-sm">{deleting.email} · {deleting.word_count} từ</p>
            </div>
            <p className="text-sm leading-relaxed">
              Toàn bộ sổ từ, lịch ôn, XP và tiến độ học của tài khoản này sẽ bị xoá vĩnh viễn, <b>không thể khôi phục</b>.
            </p>
            {remove.error && <ErrorBox error={remove.error} />}
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className="btn-ghost" disabled={remove.isPending} onClick={closeDelete}>Huỷ</button>
              <button type="button" className="btn-ghost bg-rose-600 text-white hover:bg-rose-700"
                disabled={remove.isPending} onClick={() => remove.mutate(deleting)}>
                <Trash2 size={16} /> {remove.isPending ? 'Đang xoá…' : 'Xoá vĩnh viễn'}
              </button>
            </div>
          </div>
        )}
      </Modal>
      <TenseReports />
    </div>
  );
}
