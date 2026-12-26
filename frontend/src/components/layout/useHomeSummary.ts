import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api.ts';
import type { HomeSummary } from '../../types/home.ts';

// Cùng queryKey với trang chủ: invalidate ['home'] là huy hiệu và chuỗi ngày cập nhật theo
export function useHomeSummary() {
  return useQuery({ queryKey: ['home'], queryFn: () => api.get<HomeSummary>('/home'), staleTime: 30_000 }).data;
}
