import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '../lib/api.ts';
import { unsubscribePush } from '../lib/push.ts';
import type { User } from '../types/auth.ts';

export function useAuth() {
  const q = useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      try {
        return (await api.get<{ user: User }>('/auth/me')).user;
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    staleTime: 60_000,
  });
  return { user: q.data ?? null, isLoading: q.isLoading, error: q.error, retry: q.refetch };
}

export function useLogin(kind: 'login' | 'register') {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, string | boolean>) => api.post<{ user: User }>(`/auth/${kind}`, body),
    onSuccess: (d) => {
      qc.removeQueries({ predicate: (query) => query.queryKey[0] !== 'me' });
      qc.setQueryData(['me'], d.user);
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      // Máy dùng chung không nên tiếp tục nhận nhắc nhở của tài khoản vừa thoát
      await unsubscribePush().catch(() => undefined);
      return api.post('/auth/logout');
    },
    onSuccess: () => {
      qc.removeQueries({ predicate: (query) => query.queryKey[0] !== 'me' });
      qc.setQueryData(['me'], null);
    },
  });
}
