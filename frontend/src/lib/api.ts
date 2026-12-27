export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const TRANSIENT_STATUS = new Set([502, 503, 504]);

function friendlyError(status: number, serverMessage?: string) {
  if (serverMessage) return serverMessage;
  if (TRANSIENT_STATUS.has(status)) {
    return 'Máy chủ đang tạm bận hoặc vừa khởi động lại. Vui lòng thử lại sau vài giây.';
  }
  if (status >= 500) return 'Máy chủ gặp sự cố tạm thời. Vui lòng thử lại sau.';
  return `Lỗi ${status}`;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  // Tự thử lại tối đa 2 lần cho GET khi gặp 502/503/504 hoặc rớt mạng thoáng qua (vd. Railway vừa restart)
  const maxAttempts = method === 'GET' ? 3 : 1;
  let lastError: unknown;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, attempt * 700));
    try {
      const res = await fetch(`/api${path}`, {
        method,
        credentials: 'include',
        headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      if (TRANSIENT_STATUS.has(res.status) && attempt + 1 < maxAttempts) continue;
      const data = res.status === 204 ? null : await res.json().catch(() => null);
      if (!res.ok) throw new ApiError(res.status, friendlyError(res.status, data?.error), data?.code);
      return data as T;
    } catch (err) {
      if (err instanceof ApiError) throw err;
      lastError = err;
      if (attempt + 1 < maxAttempts) continue;
    }
  }
  throw lastError instanceof Error
    ? new ApiError(503, 'Không kết nối được tới máy chủ. Kiểm tra mạng và thử lại nhé.')
    : new ApiError(503, 'Không kết nối được tới máy chủ.');
}

export const api = {
  get: <T>(p: string) => request<T>('GET', p),
  post: <T>(p: string, body?: unknown) => request<T>('POST', p, body ?? {}),
  patch: <T>(p: string, body: unknown) => request<T>('PATCH', p, body),
  put: <T>(p: string, body: unknown) => request<T>('PUT', p, body),
  del: <T>(p: string) => request<T>('DELETE', p),
};

/** Ghép query string, bỏ qua giá trị rỗng */
export function qs(params: Record<string, string | number | undefined>) {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') s.set(k, String(v));
  const str = s.toString();
  return str ? `?${str}` : '';
}
