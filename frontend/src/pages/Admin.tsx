import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api.ts';
import type { User } from '../types/auth.ts';
import { useAuth } from '../hooks/useAuth.ts';
import ErrorBox from '../components/ui/ErrorBox.tsx';
import Spinner from '../components/ui/Spinner.tsx';

interface Account extends User { word_count: number; created_at: string }
interface Settings { allowRegistration: boolean }

export default function Admin() {
  const { user } = useAuth();
  const client = useQueryClient();
  const users = useQuery({ queryKey: ['users'], queryFn: () => api.get<Account[]>('/admin/users') });
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => api.get<Settings>('/admin/settings') });
  const changeRole = useMutation({
    mutationFn: (account: User) => api.patch(`/admin/users/${account.id}`, {
      role: account.role === 'admin' ? 'user' : 'admin',
    }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['users'] }),
  });
  const registration = useMutation({
    mutationFn: (allowRegistration: boolean) => api.put<Settings>('/admin/settings', { allowRegistration }),
    onSuccess: (data) => client.setQueryData(['settings'], data),
  });

  if (users.error) return <ErrorBox error={users.error} onRetry={users.refetch} />;
  if (settings.error) return <ErrorBox error={settings.error} onRetry={settings.refetch} />;
  if (!users.data || !settings.data) return <Spinner />;
  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-black">Quản trị</h1>
      <label className="card flex items-center justify-between gap-4 font-bold">
        Cho phép đăng ký
        <input type="checkbox" role="switch" checked={settings.data.allowRegistration}
          className="size-6 accent-brand-600" disabled={registration.isPending}
          onChange={(event) => registration.mutate(event.target.checked)} />
      </label>
      {registration.error && <ErrorBox error={registration.error} />}
      <h2 className="text-xl font-extrabold">Tài khoản ({users.data.length})</h2>
      {changeRole.error && <ErrorBox error={changeRole.error} />}
      <ul className="space-y-3">
        {users.data.map((account) => (
          <li key={account.id} className="card border-line grid items-center gap-3 lg:grid-cols-[1fr_auto_auto]">
            <div className="min-w-0 wrap-anywhere">
              <p className="font-extrabold">{account.name}{user?.id === account.id && ' (bạn)'}</p>
              <p className="muted text-sm">{account.email}</p>
            </div>
            <p className="text-sm">{account.role === 'admin' ? 'Quản trị viên' : 'Học viên'} · {account.word_count} từ</p>
            {user?.id !== account.id && (
              <button className="btn-ghost text-sm" disabled={changeRole.isPending}
                onClick={() => changeRole.mutate(account)}>
                {account.role === 'admin' ? 'Gỡ quyền quản trị' : 'Cấp quyền quản trị'}
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
