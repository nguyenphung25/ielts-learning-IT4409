import { useState, type FormEvent, type ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '../../lib/api.ts';
import ErrorBox from '../ui/ErrorBox.tsx';

export interface ServerSettings {
  allowRegistration: boolean;
  translateProvider: 'auto' | 'google' | 'hymt';
  hymtBaseUrl: string;
  hymtModel: string;
  hymtApiKey: string;
  hasApiKey: boolean;
  hymtPromptStyle: 'hymt2' | 'hymt15';
  hymtConfigured: boolean;
}

interface Health { ok: boolean; message: string; latencyMs?: number; sample?: string }

const PRESETS = [
  { label: 'Docker Compose', hymtBaseUrl: 'http://hymt:8080/v1', hymtModel: 'hy-mt', hymtPromptStyle: 'hymt15' },
  { label: 'Ollama', hymtBaseUrl: 'http://localhost:11434/v1', hymtModel: 'hf.co/tencent/HY-MT1.5-1.8B-GGUF:Q8_0', hymtPromptStyle: 'hymt15' },
  { label: 'llama.cpp', hymtBaseUrl: 'http://localhost:8080/v1', hymtModel: 'hy-mt', hymtPromptStyle: 'hymt15' },
  { label: 'vLLM', hymtBaseUrl: 'http://localhost:8000/v1', hymtModel: 'tencent/Hy-MT2-7B', hymtPromptStyle: 'hymt2' },
] as const;

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-bold">{label}</span>
      {children}
    </label>
  );
}

export default function TranslationCard({ settings }: { settings: ServerSettings }) {
  const [form, setForm] = useState({
    translateProvider: settings.translateProvider,
    hymtBaseUrl: settings.hymtBaseUrl,
    hymtModel: settings.hymtModel,
    hymtPromptStyle: settings.hymtPromptStyle,
  });
  const [apiKey, setApiKey] = useState('');
  const client = useQueryClient();
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  // Ô khoá để trống nghĩa là giữ khoá đang lưu
  const body = () => ({ ...form, ...(apiKey.trim() ? { hymtApiKey: apiKey.trim() } : {}) });

  const save = useMutation({
    mutationFn: (patch: object) => api.put<ServerSettings>('/admin/settings', patch),
    onSuccess: (data) => {
      setApiKey('');
      client.setQueryData(['admin-settings'], data);
      toast.success('Đã lưu cấu hình dịch.');
    },
    onError: (e) => toast.error(e.message),
  });
  const test = useMutation({ mutationFn: () => api.post<Health>('/translate/hymt/test', body()) });

  function submit(e: FormEvent) {
    e.preventDefault();
    save.mutate(body());
  }

  return (
    <form className="card space-y-3" onSubmit={submit}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg font-extrabold">Dịch & Mô hình AI (Hy-MT)</h2>
        <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-sm font-bold text-muted">
          {settings.hymtConfigured ? 'Đã cấu hình Hy-MT' : 'Chưa cấu hình Hy-MT'}
        </span>
      </div>
      <Field label="Nguồn dịch">
        <select className="input" value={form.translateProvider}
          onChange={(e) => set({ translateProvider: e.target.value as ServerSettings['translateProvider'] })}>
          <option value="auto">Tự động (Hy-MT nếu có, nếu không thì Google)</option>
          <option value="google">Google Dịch</option>
          <option value="hymt">Hy-MT (dự phòng bằng Google khi lỗi)</option>
        </select>
      </Field>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="muted">Mẫu nhanh:</span>
        {PRESETS.map(({ label, ...preset }) => (
          <button key={label} type="button" className="btn-ghost text-sm" onClick={() => set(preset)}>{label}</button>
        ))}
      </div>
      <Field label="Base URL">
        <input className="input" type="url" placeholder="http://localhost:11434/v1" value={form.hymtBaseUrl}
          onChange={(e) => set({ hymtBaseUrl: e.target.value })} />
      </Field>
      <Field label="Model">
        <input className="input" value={form.hymtModel} onChange={(e) => set({ hymtModel: e.target.value })} />
      </Field>
      <Field label="API Key (không bắt buộc)">
        <input className="input" type="password" autoComplete="off" value={apiKey}
          placeholder={settings.hasApiKey ? `${settings.hymtApiKey} (để trống để giữ nguyên)` : ''}
          onChange={(e) => setApiKey(e.target.value)} />
      </Field>
      {settings.hasApiKey && (
        <p className="muted text-sm">
          Đổi Base URL mà không nhập khoá mới thì khoá cũ bị xoá.{' '}
          <button type="button" className="font-bold underline" disabled={save.isPending}
            onClick={() => save.mutate({ hymtApiKey: '' })}>Xoá khoá</button>
        </p>
      )}
      <Field label="Mẫu prompt">
        <select className="input" value={form.hymtPromptStyle}
          onChange={(e) => set({ hymtPromptStyle: e.target.value as ServerSettings['hymtPromptStyle'] })}>
          <option value="hymt2">Hy-MT2</option>
          <option value="hymt15">HY-MT1.5</option>
        </select>
      </Field>
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" disabled={save.isPending}>Lưu cấu hình</button>
        <button type="button" className="btn-ghost" disabled={test.isPending} onClick={() => test.mutate()}>
          {test.isPending ? 'Đang kiểm tra…' : 'Kiểm tra kết nối Hy-MT'}
        </button>
      </div>
      {test.error && <ErrorBox error={test.error} />}
      {test.data && (
        <div role="status" className="rounded-2xl bg-surface-2 p-3 text-sm wrap-anywhere">
          <p className="font-bold">
            {test.data.ok ? '✅' : '❌'} {test.data.message}
            {test.data.latencyMs !== undefined && ` (${test.data.latencyMs} ms)`}
          </p>
          {test.data.sample && <p>Practice makes perfect. → {test.data.sample}</p>}
        </div>
      )}
    </form>
  );
}
