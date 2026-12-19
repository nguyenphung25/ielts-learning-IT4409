import type { FormEvent } from 'react';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { getTopics } from '../../api/practice.ts';
import type { PracticeMode, SessionInput } from '../../types/practice.ts';

interface SetupFormProps {
  onStart: (input: SessionInput) => void;
  pending: boolean;
  error?: Error | null;
}

const modes: Array<{ value: PracticeMode; title: string; description: string; icon: string }> = [
  { value: 'choice', title: 'Trắc nghiệm nghĩa', description: 'Chọn nghĩa tiếng Việt phù hợp', icon: 'A' },
  { value: 'cloze', title: 'Điền từ vào câu', description: 'Chọn từ còn thiếu trong câu', icon: '___' },
  { value: 'listen', title: 'Nghe và gõ', description: 'Nghe phát âm rồi nhập từ', icon: '♫' },
];

export default function SetupForm({ onStart, pending, error }: SetupFormProps) {
  const [searchParams] = useSearchParams();
  const [source, setSource] = useState<'notebook' | 'topic'>(
    searchParams.get('source') === 'topic' || searchParams.has('topic') ? 'topic' : 'notebook',
  );
  const [topicSlug, setTopicSlug] = useState(searchParams.get('topic') ?? '');
  const [mode, setMode] = useState<PracticeMode>('choice');
  const [count, setCount] = useState(10);
  const topics = useQuery({ queryKey: ['topics'], queryFn: getTopics });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onStart({ source, mode, count, ...(source === 'topic' ? { topicSlug } : {}) });
  }

  return (
    <form className="setup-card card" onSubmit={submit}>
      <div className="setup-section">
        <p className="section-label">1. Chọn nguồn từ vựng</p>
        <div className="source-options">
          <label className={`source-option ${source === 'notebook' ? 'source-option--selected' : ''}`}>
            <input
              type="radio"
              name="source"
              value="notebook"
              checked={source === 'notebook'}
              onChange={() => setSource('notebook')}
            />
            <span className="source-option__icon">▤</span>
            <span><strong>Sổ từ của tôi</strong><small>Những từ bạn đã lưu</small></span>
          </label>
          <label className={`source-option ${source === 'topic' ? 'source-option--selected' : ''}`}>
            <input
              type="radio"
              name="source"
              value="topic"
              checked={source === 'topic'}
              onChange={() => setSource('topic')}
            />
            <span className="source-option__icon">✦</span>
            <span><strong>Bộ từ chủ đề</strong><small>Từ vựng IELTS theo chủ điểm</small></span>
          </label>
        </div>
      </div>

      {source === 'topic' && (
        <label className="form-field">
          <span className="section-label">Chủ đề</span>
          {topics.isPending ? (
            <span className="muted">Đang tải chủ đề…</span>
          ) : topics.isError ? (
            <span className="field-error" role="alert">{topics.error.message}</span>
          ) : (
            <select
              className="form-select"
              value={topicSlug}
              onChange={(event) => setTopicSlug(event.target.value)}
              required
            >
              <option value="">Chọn một chủ đề</option>
              {topics.data.topics.map((topic) => (
                <option key={topic.slug} value={topic.slug}>{topic.title}</option>
              ))}
            </select>
          )}
        </label>
      )}

      <div className="setup-section">
        <p className="section-label">2. Chọn dạng bài</p>
        <div className="mode-options">
          {modes.map((item) => (
            <button
              className={`mode-option ${mode === item.value ? 'mode-option--selected' : ''}`}
              type="button"
              key={item.value}
              aria-pressed={mode === item.value}
              onClick={() => setMode(item.value)}
            >
              <span className="mode-option__icon">{item.icon}</span>
              <strong>{item.title}</strong>
              <small>{item.description}</small>
            </button>
          ))}
        </div>
      </div>

      <div className="setup-footer">
        <label className="form-field form-field--count">
          <span className="section-label">Số câu</span>
          <select className="form-select" value={count} onChange={(event) => setCount(Number(event.target.value))}>
            {[5, 10, 15, 20, 30].map((value) => <option key={value} value={value}>{value} câu</option>)}
          </select>
        </label>
        <button className="button button--primary button--large" type="submit" disabled={pending || (source === 'topic' && !topicSlug)}>
          {pending ? 'Đang tạo bài…' : 'Bắt đầu luyện tập'}
          <span aria-hidden="true">→</span>
        </button>
      </div>
      {error && <div className="notice notice--error" role="alert">{error.message}</div>}
    </form>
  );
}
