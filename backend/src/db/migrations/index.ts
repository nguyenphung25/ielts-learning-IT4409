import { existsSync } from 'node:fs';
import { core } from './core.ts';

export interface Migration {
  id: string;
  sql: string;
}

// Mỗi nhánh bổ sung tệp riêng. Chạy theo thứ tự phụ thuộc của khóa ngoại.
export const MIGRATIONS: Migration[] = [...core];
for (const name of ['videos', 'words', 'review', 'topics']) {
  const file = new URL(`./${name}.ts`, import.meta.url);
  if (existsSync(file)) {
    const migrations = await import(file.href);
    MIGRATIONS.push(...migrations[name]);
  }
}
