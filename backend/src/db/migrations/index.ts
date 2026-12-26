import { optionalModule } from '../../modules.ts';
import { core } from './core.ts';

export interface Migration {
  id: string;
  sql: string;
}

// Mỗi nhánh bổ sung tệp riêng. Chạy theo thứ tự phụ thuộc của khóa ngoại.
export const MIGRATIONS: Migration[] = [...core];
for (const name of ['videos', 'words', 'review', 'topics', 'fluency', 'placement', 'tenses', 'speaking', 'push']) {
  const migrations = await optionalModule<Record<string, Migration[]>>(`db/migrations/${name}`);
  if (migrations) MIGRATIONS.push(...migrations[name]);
}
