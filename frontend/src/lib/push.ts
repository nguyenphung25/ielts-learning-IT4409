import { api } from './api.ts';

export const pushSupported = () =>
  window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  // Bấm vào thông báo khi ứng dụng đang mở: sw.js gửi đường dẫn cần tới
  navigator.serviceWorker.addEventListener('message', (event) => {
    const data = event.data as { type?: string; url?: string } | null;
    if (data?.type !== 'open-url' || !data.url) return;
    const url = new URL(data.url, location.origin);
    if (url.origin === location.origin && url.href !== location.href) location.assign(url.href);
  });
  navigator.serviceWorker.register('/sw.js').catch(() => undefined);
}

function keyBytes(base64url: string) {
  const raw = atob(base64url.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function readyRegistration() {
  let timer: number | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => reject(new Error('Service worker chưa sẵn sàng. Hãy tải lại trang.')), 10_000);
  });
  try {
    return await Promise.race([navigator.serviceWorker.ready, timeout]);
  } finally {
    window.clearTimeout(timer);
  }
}

async function currentSubscription() {
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

/** Thiết bị đã bật thì gửi lại đăng ký, để máy chủ gắn nó với tài khoản đang đăng nhập. */
export async function syncPush() {
  if (!pushSupported() || Notification.permission !== 'granted') return false;
  const subscription = await currentSubscription();
  if (!subscription) return false;
  await api.post('/push/subscribe', subscription.toJSON());
  return true;
}

export async function subscribePush() {
  if ((await Notification.requestPermission()) !== 'granted') {
    throw new Error('Bạn chưa cho phép thông báo trong trình duyệt.');
  }
  const registration = await readyRegistration();
  const { publicKey } = await api.get<{ publicKey: string }>('/push/public-key');
  const key = keyBytes(publicKey);
  let subscription = await registration.pushManager.getSubscription();
  const oldKey = subscription?.options.applicationServerKey;
  // Máy chủ đổi khoá VAPID thì phải đăng ký lại
  if (subscription && oldKey && new Uint8Array(oldKey).join() !== key.join()) {
    await subscription.unsubscribe();
    subscription = null;
  }
  subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  await api.post('/push/subscribe', subscription.toJSON());
}

export async function unsubscribePush() {
  if (!pushSupported()) return;
  const subscription = await currentSubscription();
  if (!subscription) return;
  await subscription.unsubscribe();
  await api.post('/push/unsubscribe', { endpoint: subscription.endpoint });
}

export const testPush = () => api.post<{ sent: number; failed: number }>('/push/test');
