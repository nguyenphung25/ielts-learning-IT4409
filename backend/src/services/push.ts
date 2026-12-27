import dns from 'node:dns';
import https from 'node:https';
import { BlockList, type LookupFunction } from 'node:net';
import { generateVAPIDKeys, sendNotification } from 'web-push';
import { z } from 'zod';
import { config } from '../config.ts';
import { all, get, run } from '../db/index.ts';
import { HttpError } from '../lib/errors.ts';
import { localDay } from '../lib/time.ts';
import { warmup } from './review.ts';

/**
 * Thông báo đẩy (Web Push, VAPID): máy chủ định kỳ nhắc ôn tập, kể cả khi người học đã đóng tab.
 * Khoá VAPID lấy từ biến môi trường, không có thì tự sinh một lần và lưu trong bảng app_kv.
 */
export async function getVapid() {
  const env = process.env;
  if (env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY) {
    return { publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY };
  }
  const read = async () => (await get<{ value: string }>("SELECT value FROM app_kv WHERE key = 'vapid'"))?.value;
  let stored = await read();
  if (!stored) {
    await run(
      "INSERT INTO app_kv (key, value) VALUES ('vapid', ?) ON CONFLICT (key) DO NOTHING",
      JSON.stringify(generateVAPIDKeys()),
    );
    stored = (await read())!;
  }
  return JSON.parse(stored) as { publicKey: string; privateKey: string };
}

const vapidDetails = async () => ({
  // Apple từ chối subject dạng localhost; khi triển khai nên đặt VAPID_SUBJECT là email thật
  subject: process.env.VAPID_SUBJECT || 'mailto:ielts-learn@example.com',
  ...(await getVapid()),
});

/**
 * Máy chủ sẽ gửi request tới `endpoint` do trình duyệt cung cấp, nên chỉ nhận địa chỉ HTTPS công khai
 * để không ai lợi dụng gọi vào mạng nội bộ (SSRF).
 */
export function isPublicPushEndpoint(value: string) {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' || url.username || url.password) return false;
  const host = url.hostname.toLowerCase().replace(/\.+$/, '');
  // Địa chỉ IP, tên một nhãn hay tên miền nội bộ đều không phải dịch vụ push của trình duyệt
  if (host.startsWith('[') || /^[\d.]+$/.test(host) || !host.includes('.')) return false;
  return !/\.(local|localhost|internal|lan|home|corp|arpa)$/.test(host);
}

const privateNets = new BlockList();
for (const [net, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.168.0.0', 16], ['224.0.0.0', 3],
] as const) privateNets.addSubnet(net, prefix, 'ipv4');
for (const [net, prefix] of [['::', 127], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8]] as const) {
  privateNets.addSubnet(net, prefix, 'ipv6');
}

export const isPrivateAddress = (address: string) => privateNets.check(address, address.includes(':') ? 'ipv6' : 'ipv4');

// Tên miền công khai vẫn có thể trỏ về IP nội bộ → kiểm tra lại đúng lúc kết nối
const publicLookup: LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    const error = err ?? (addresses.some((a) => isPrivateAddress(a.address))
      ? new Error('Địa chỉ push trỏ vào mạng nội bộ')
      : null);
    if (error) callback(error, '', 4);
    else if (options.all) callback(null, addresses);
    else callback(null, addresses[0].address, addresses[0].family);
  });
};
const agent = new https.Agent({ lookup: publicLookup });

export const subscriptionSchema = z.object({
  endpoint: z.string().max(2000).refine(isPublicPushEndpoint, 'Địa chỉ đăng ký thông báo không hợp lệ'),
  keys: z.object({ p256dh: z.string().min(10).max(500), auth: z.string().min(4).max(200) }),
});

export type PushSubscriptionInput = z.infer<typeof subscriptionSchema>;

const MAX_DEVICES = 10;

export async function pushStatus(userId: number) {
  const row = (await get<{ n: number }>('SELECT COUNT(*) AS n FROM push_subscriptions WHERE user_id = ?', userId))!;
  return { subscriptions: row.n };
}

export async function subscribe(userId: number, input: PushSubscriptionInput, userAgent = '') {
  const sub = subscriptionSchema.parse(input);
  // Cùng một trình duyệt đổi tài khoản → thiết bị chuyển sang người đăng nhập sau
  await run(
    `INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth, user_agent) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (endpoint) DO UPDATE SET user_id = EXCLUDED.user_id, p256dh = EXCLUDED.p256dh,
       auth = EXCLUDED.auth, user_agent = EXCLUDED.user_agent`,
    userId, sub.endpoint, sub.keys.p256dh, sub.keys.auth, userAgent.slice(0, 300),
  );
  await run(
    `DELETE FROM push_subscriptions WHERE user_id = ? AND id NOT IN
       (SELECT id FROM push_subscriptions WHERE user_id = ? ORDER BY id DESC LIMIT ?)`,
    userId, userId, MAX_DEVICES,
  );
  return pushStatus(userId);
}

export async function unsubscribe(userId: number, endpoint: string) {
  await run('DELETE FROM push_subscriptions WHERE endpoint = ? AND user_id = ?', endpoint, userId);
  return pushStatus(userId);
}

export interface PushPayload {
  title: string;
  body: string;
  url: string;
  tag?: string;
}

/** Gửi tới mọi thiết bị của một người dùng; xoá đăng ký đã hết hạn (404/410). */
export async function sendToUser(userId: number, payload: PushPayload) {
  const subs = await all<{ id: number; endpoint: string; p256dh: string; auth: string }>(
    'SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ?', userId);
  let sent = 0;
  let failed = 0;
  const details = subs.length ? await vapidDetails() : undefined;
  await Promise.all(subs.map(async (s) => {
    try {
      await sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify(payload),
        { TTL: 3600, urgency: 'normal', timeout: 10_000, agent, vapidDetails: details! },
      );
      sent++;
    } catch (err) {
      failed++;
      const code = (err as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await run('DELETE FROM push_subscriptions WHERE id = ?', s.id);
      else console.warn('[push] gửi lỗi', code ?? '', (err as Error).message);
    }
  }));
  return { sent, failed };
}

export async function sendTestPush(userId: number) {
  if (!(await pushStatus(userId)).subscriptions) throw new HttpError(400, 'Chưa có thiết bị nào bật thông báo');
  const result = await sendToUser(userId, {
    title: '🔔 Đã bật nhắc nhở',
    body: 'IELTS Learn sẽ nhắc khi có thẻ cần ôn (tối đa 2 lần/ngày, 8h–22h).',
    url: '/',
    tag: 'ielts-learn-test',
  });
  if (!result.sent) throw new HttpError(502, 'Không gửi được thông báo. Hãy tắt rồi bật lại trên thiết bị này.');
  return result;
}

// ---------- Bộ hẹn giờ nhắc ôn ----------

const RULES = { fromHour: 8, toHour: 22, maxPerDay: 2, gapHours: 3, minDue: 3 };

const hourOf = (now: Date) =>
  Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: config.tz }).format(now));

export async function reminderFor(userId: number, now = new Date()): Promise<PushPayload | null> {
  const due = (await warmup(userId)).totalDue;
  if (due >= RULES.minDue) {
    return { title: `🧠 ${due} thẻ cần ôn`, body: 'Ôn nhanh vài phút để giữ chúng trong trí nhớ.', url: '/review', tag: 'ielts-learn-review' };
  }
  if (hourOf(now) >= 20) {
    const today = await get<{ new_words: number }>('SELECT new_words FROM activity WHERE user_id = ? AND day = ?', userId, localDay(now));
    if (!today?.new_words) {
      return { title: '🌙 Học vài từ mới trước khi ngủ', body: 'Giấc ngủ giúp bạn nhớ lâu hơn.', url: '/', tag: 'ielts-learn-evening' };
    }
  }
  return null;
}

export async function checkReminders(now = new Date()) {
  const hour = hourOf(now);
  if (hour < RULES.fromHour || hour >= RULES.toHour) return;
  const day = localDay(now);
  const users = await all<{ user_id: number }>('SELECT DISTINCT user_id FROM push_subscriptions');
  for (const { user_id: userId } of users) {
    try {
      const log = (await get<{ n: number; last: string | null }>(
        'SELECT COUNT(*) AS n, MAX(sent_at) AS last FROM push_log WHERE user_id = ? AND day = ?', userId, day))!;
      if (log.n >= RULES.maxPerDay) continue;
      if (log.last && now.getTime() - Date.parse(`${log.last.replace(' ', 'T')}Z`) < RULES.gapHours * 3600_000) continue;
      const payload = await reminderFor(userId, now);
      if (payload && (await sendToUser(userId, payload)).sent) {
        await run('INSERT INTO push_log (user_id, day) VALUES (?, ?)', userId, day);
      }
    } catch (err) {
      console.warn('[push] lỗi kiểm tra người dùng', userId, (err as Error).message);
    }
  }
}

let timer: NodeJS.Timeout | undefined;

/** Mặc định 15 phút/lần; PUSH_CHECK_MINUTES=0 để tắt. */
export function startPushScheduler() {
  const minutes = Number(process.env.PUSH_CHECK_MINUTES ?? 15);
  if (!(minutes > 0) || timer) return;
  // Không chạy chồng lượt, tránh gửi trùng
  let running = false;
  timer = setInterval(() => {
    if (running) return;
    running = true;
    void checkReminders()
      .catch((err) => console.warn('[push] lỗi kiểm tra nhắc ôn:', (err as Error).message))
      .finally(() => { running = false; });
  }, minutes * 60_000);
  timer.unref();
}
