import { RotateCcw, Sparkles } from 'lucide-react';
import type { Question } from '../../types/practice.ts';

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
  const percentage = total ? Math.round((correct / total) * 100) : 0;

  return (
    <section className="card mx-auto max-w-2xl space-y-4 text-center">
      <Sparkles className="mx-auto text-amber-500" size={35} />
      <p className="muted text-xs font-extrabold tracking-widest">KẾT QUẢ LUYỆN TẬP</p>
      <h1 className="text-2xl font-black sm:text-3xl">{percentage === 100 ? 'Xuất sắc!' : 'Bạn đã hoàn thành!'}</h1>
      <p className="text-3xl font-black">{correct}<span className="muted text-xl">/{total} câu đúng</span></p>
      {seconds != null && <p className="muted text-sm font-bold">Thời gian ghép cặp: {seconds} giây</p>}
      <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
        <div className="h-full rounded-full bg-indigo-600" style={{ width: `${percentage}%` }} />
      </div>
      <p className="text-amber-700 dark:text-amber-300">Bạn nhận được <b>{xp} XP</b></p>

      {!!wrong.length && (
        <div className="border-t border-slate-200 pt-4 text-left dark:border-slate-700">
          <h2 className="mb-2 font-extrabold">Từ cần ôn thêm ({wrong.length})</h2>
          <ul className="max-h-48 space-y-2 overflow-auto">
            {wrong.map((question) => (
              <li key={question.key} className="flex justify-between gap-3 rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-800">
                <b>{question.word}</b><span className="muted text-right">{question.mode === 'spelling' ? question.prompt : question.hint}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-col justify-center gap-2 sm:flex-row">
        {!!wrong.length && (
          <button className="btn-primary" onClick={onRetryWrong}><RotateCcw size={16} /> Luyện lại từ sai</button>
        )}
        <button className="btn-ghost" onClick={onRestart}>Về đầu</button>
      </div>
      <p className="muted text-xs">Bài tự luyện chấm trên trình duyệt; đáp án nằm trong dữ liệu câu hỏi.</p>
    </section>
  );
}
