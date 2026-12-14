import { config } from '../config.ts';

/** Ngày hiện tại theo múi giờ VN, dạng 'YYYY-MM-DD' (locale sv-SE in đúng định dạng này) */
export function localDay(d = new Date()): string {
  return d.toLocaleDateString('sv-SE', { timeZone: config.tz });
}

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
