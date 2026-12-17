import { existsSync } from 'node:fs';

// Các đường dẫn chỉ do máy chủ khai báo. Nếu mô-đun đã có, mọi lỗi khi nạp đều phải được báo.
export async function optionalModule<T>(path: string): Promise<T | undefined> {
  const file = new URL(`./${path}.ts`, import.meta.url);
  if (existsSync(file)) return import(file.href);
}
