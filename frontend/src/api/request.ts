export async function request<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, body === undefined ? undefined : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    const message = data?.message ?? data?.error;
    throw new Error(typeof message === 'string' ? message : 'Không thể kết nối với máy chủ. Hãy thử lại.');
  }
  return response.json() as Promise<T>;
}
