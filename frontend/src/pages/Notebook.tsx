import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { listWords } from '../api/words.ts';
import Spinner from '../components/ui/Spinner.tsx';
import ErrorBox from '../components/ui/ErrorBox.tsx';

/** Đợi người dùng ngừng gõ 300ms mới gọi API để giảm tải. */
function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export default function Notebook() {
  const [text, setText] = useState('');
  const q = useDebounced(text);

  const list = useQuery({
    queryKey: ['words', q],
    queryFn: () => listWords({ q }),
    placeholderData: (prev) => prev,
  });

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <input
          className="input"
          placeholder="Tìm từ hoặc nghĩa"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>
      {list.isLoading && <Spinner />}
      {list.error && <ErrorBox error={list.error} onRetry={list.refetch} />}
    </div>
  );
}
