import { RotateCcw, Volume2 } from 'lucide-react';
import { cn } from '../../lib/cn.ts';
import { speak } from '../../lib/speak.ts';
import type { Question } from '../../types/practice.ts';
import { Celebration } from '../ui/Celebration.tsx';

interface Props {
  total: number;
  wrong: Question[];
  xp: number;
  seconds?: number | null;
  onRetryWrong: () => void;
  onRestart: () => void;
}

export default function ResultScreen({ total, wrong, xp, seconds, onRetryWrong, onRestart }: Props) {
  const correct = total - wrong.length;
  const accuracy = total ? Math.round((correct / total) * 100) : 0;
  const stats = [
    { label: 'câu đúng', value: `${correct}/${total}`, tone: 'bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300' },
    { label: 'chính xác', value: `${accuracy}%`, tone: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' },
    { label: 'XP nhận được', value: `+${xp}`, tone: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300' },
  ];

  return (
    <section className="card mx-auto max-w-2xl space-y-5 text-center">
      <Celebration
        emoji={accuracy >= 80 ? '🏆' : '✨'}
        title={accuracy === 100 ? 'Xuất sắc!' : accuracy >= 80 ? 'Làm tốt lắm!' : 'Bạn đã hoàn thành!'}
        description={
          seconds != null
            ? `Ghép xong trong ${seconds} giây.`
            : wrong.length ? 'Luyện lại những từ sai để nhớ lâu hơn.' : 'Bạn đã trả lời đúng tất cả.'
        }
        className="!py-0"
      />
      <div className="stagger grid grid-cols-3 gap-2 sm:gap-3">
        {stats.map((item) => (
          <div key={item.label} className={cn('rounded-2xl p-3', item.tone)}>
            <p className="font-display text-2xl font-black">{item.value}</p>
            <p className="muted text-xs font-semibold">{item.label}</p>
          </div>
        ))}
      </div>

      {!!wrong.length && (
        <div className="border-t border-line pt-4 text-left">
          <h2 className="mb-2 font-extrabold">Từ cần ôn thêm ({wrong.length})</h2>
          <ul className="max-h-60 space-y-2 overflow-auto">
            {wrong.map((question) => (
              <li key={question.key} className="flex items-center gap-3 rounded-xl bg-surface-2 p-3 text-sm">
                <button className="btn-ghost !px-3" type="button" aria-label={`Nghe từ ${question.word}`} onClick={() => speak(question.word, question.audio)}>
                  <Volume2 size={16} />
                </button>
                <b className="wrap-anywhere">{question.word}</b>
                <span className="muted ml-auto text-right">{question.mode === 'spelling' ? question.prompt : question.hint}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-col justify-center gap-2 sm:flex-row">
        {!!wrong.length && (
          <button className="btn-primary" type="button" onClick={onRetryWrong}><RotateCcw size={16} /> Luyện lại từ sai</button>
        )}
        <button className="btn-ghost" type="button" onClick={onRestart}>Về đầu</button>
      </div>
      <p className="muted text-xs">Bài tự luyện chấm trên trình duyệt; đáp án nằm trong dữ liệu câu hỏi.</p>
    </section>
  );
}
