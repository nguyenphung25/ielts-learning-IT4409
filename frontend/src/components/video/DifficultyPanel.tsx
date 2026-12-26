import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { Check, ChevronDown, Gauge, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { saveWord } from '../../api/words.ts';
import { api } from '../../lib/api.ts';
import { cn } from '../../lib/cn.ts';
import type { Sentence } from '../../types/videos.ts';

interface Difficulty {
  knownCoverage: number;
  ngslCoverage: number;
  uniqueWords: number;
  level: string;
  band: string;
  label: 'easy' | 'fit' | 'hard';
  hardWords: { word: string; count: number; band: string; inNotebook: boolean }[];
}

const LABELS = {
  easy: { text: 'Dễ với bạn', tone: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' },
  fit: { text: 'Vừa sức', tone: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' },
  hard: { text: 'Còn khó', tone: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300' },
};

export default function DifficultyPanel({ videoId, sentences }: { videoId: string; sentences: Sentence[] }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const query = useQuery({
    queryKey: ['difficulty', videoId],
    queryFn: () => api.get<Difficulty>(`/videos/${videoId}/difficulty`),
    retry: false,
  });
  const save = useMutation({
    mutationFn: (word: string) => {
      const pattern = new RegExp(`\\b${word}\\b`, 'i');
      const sentence = sentences.find((item) => pattern.test(item.text));
      return saveWord({ word, videoId, videoTime: sentence?.start, sentence: sentence?.text, source: 'video' });
    },
    onSuccess: (_data, word) => {
      toast.success(`Đã thêm “${word}” vào sổ từ.`);
      void queryClient.invalidateQueries({ queryKey: ['words'] });
      void queryClient.invalidateQueries({ queryKey: ['difficulty', videoId] });
    },
    onError: (error) => toast.error(error.message),
  });

  // Phân tích chỉ là phụ trợ: lỗi thì ẩn, không che phần xem video
  const data = query.data;
  if (!data) return null;
  const label = LABELS[data.label];
  const coverage = Math.round(data.knownCoverage * 100);

  return (
    <div className="space-y-2">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        className={cn('inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-bold', label.tone)}>
        <Gauge size={16} aria-hidden="true" />
        {label.text} · {data.level} · biết ~{coverage}% từ
        <ChevronDown size={16} className={cn('transition-transform', open && 'rotate-180')} aria-hidden="true" />
      </button>
      {open && (
        <section className="card space-y-3">
          <p className="muted text-sm">
            {data.uniqueWords} từ khác nhau · {Math.round(data.ngslCoverage * 100)}% thuộc NGSL · tương đương band {data.band}.
            Nghe hiểu thoải mái cần biết khoảng 95–98% số từ.
          </p>
          {data.hardWords.length > 0 ? (
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {data.hardWords.map((item) => (
                <li key={item.word} className="flex items-center gap-2 rounded-xl bg-surface-2 p-2 text-sm">
                  <div className="min-w-0 flex-1">
                    <Link to={`/profile/${encodeURIComponent(item.word)}`} className="wrap-anywhere font-bold">{item.word}</Link>
                    <span className="muted block text-xs">{item.count} lần · {item.band}</span>
                  </div>
                  <button type="button" className="btn-ghost !px-2" disabled={item.inNotebook || save.isPending}
                    aria-label={item.inNotebook ? `${item.word} đã có trong sổ` : `Lưu từ ${item.word}`}
                    onClick={() => save.mutate(item.word)}>
                    {item.inNotebook ? <Check size={16} /> : <Plus size={16} />}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm">Không có từ khó đáng chú ý trong video này.</p>
          )}
          <Link to="/placement" className="muted block text-xs underline">Chưa đúng trình độ? Làm bài ước lượng vốn từ.</Link>
        </section>
      )}
    </div>
  );
}
