import type { InfiniteData } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';

interface CursorQuery<T> {
  data: InfiniteData<{ items: T[] }> | undefined;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isError: boolean;
  fetchNextPage: () => unknown;
}

/**
 * Chia danh sách tải theo con trỏ thành các trang đánh số (1, 2, 3…).
 * Tự nạp thêm lô khi người dùng bấm sang trang mới hoặc cần biết có trang kế tiếp.
 */
export function usePagedList<T extends { id: string }>(q: CursorQuery<T>, page: number, pageSize: number) {
  const items = useMemo(() => {
    const seen = new Set<string>();
    return (q.data?.pages.flatMap((p) => p.items) ?? []).filter((v) => !seen.has(v.id) && Boolean(seen.add(v.id)));
  }, [q.data]);

  const lastBatchEmpty = (q.data?.pages.at(-1)?.items.length ?? 1) === 0;
  const more = q.hasNextPage && !lastBatchEmpty;
  // Luôn nạp đủ trang hiện tại + ít nhất 1 video của trang sau để biết còn trang tiếp
  const need = page * pageSize + 1;

  const { isFetchingNextPage, isError, fetchNextPage } = q;
  useEffect(() => {
    if (items.length < need && more && !isFetchingNextPage && !isError) fetchNextPage();
  }, [items.length, need, more, isFetchingNextPage, isError, fetchNextPage]);

  const start = (page - 1) * pageSize;
  const pageItems = items.slice(start, start + pageSize);
  const knownPages = Math.max(1, Math.ceil(items.length / pageSize));
  return {
    pageItems,
    totalLoaded: items.length,
    filling: pageItems.length < pageSize && more && !q.isError,
    knownPages,
    hasMore: more,
    outOfRange: !more && !q.isFetchingNextPage && items.length > 0 && page > knownPages,
  };
}
