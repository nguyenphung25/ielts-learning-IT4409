import { Check, RotateCcw, Sparkles } from 'lucide-react';
import type { Question } from '../../types/practice.ts';

interface ResultScreenProps {
  total: number;
  wrong: Question[];
  xp: number;
  onRetryWrong: () => void;
  onRestart: () => void;
}

export default function ResultScreen({ total, wrong, xp, onRetryWrong, onRestart }: ResultScreenProps) {
  const correct = total - wrong.length;
  const percentage = total ? Math.round((correct / total) * 100) : 0;

  return (
    <section className="result-card card">
      <div className={`result-medallion ${percentage === 100 ? 'result-medallion--perfect' : ''}`}>
        {percentage === 100 ? <Sparkles size={31} /> : <Check size={31} />}
      </div>
      <p className="eyebrow">KẾT QUẢ LUYỆN TẬP</p>
      <h1>{percentage === 100 ? 'Xuất sắc!' : 'Bạn đã hoàn thành!'}</h1>
      <div className="score-display"><strong>{correct}<span>/{total}</span></strong><small>câu trả lời đúng</small></div>
      <div className="score-track"><span style={{ width: `${percentage}%` }} /></div>
      <p className="xp-reward"><Sparkles size={17} /> Bạn nhận được <strong>{xp} XP</strong></p>

      {wrong.length > 0 && (
        <div className="wrong-list">
          <h2>Từ cần ôn thêm <span>{wrong.length}</span></h2>
          <ul>
            {wrong.map((question) => (
              <li key={question.key}>
                <strong>{question.word}</strong>
                <span>{question.hint}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="button-row result-actions">
        {wrong.length > 0 && (
          <button className="button button--primary" onClick={onRetryWrong}>
            <RotateCcw size={17} /> Luyện lại từ sai
          </button>
        )}
        <button className="button button--secondary" onClick={onRestart}>Về đầu</button>
      </div>
      <p className="small-note">Bài luyện tập tự chấm trên trình duyệt; đáp án nằm trong dữ liệu câu hỏi.</p>
    </section>
  );
}
