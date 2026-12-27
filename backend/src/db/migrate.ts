import { optionalModule } from '../modules.ts';
import { all, exec, get, run, tx } from './index.ts';
import { MIGRATIONS } from './migrations/index.ts';

const database = { all, get, run, tx };
type SaveWord = (userId: number, input: { word: string }) => Promise<{ created: boolean }>;
const words = await optionalModule<{ saveWord: SaveWord }>('services/words');
const topics = await optionalModule<{
  configureTopics(db: typeof database, saveWord: SaveWord): void;
  seedTopics(): Promise<void>;
}>('services/topics');

export async function migrate() {
  await exec(`CREATE TABLE IF NOT EXISTS _migrations (
    id TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL DEFAULT to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
  )`);
  for (const { id, sql } of MIGRATIONS) {
    await tx(async () => {
      if (await get('SELECT 1 FROM _migrations WHERE id = ?', id)) return;
      await exec(sql);
      await run('INSERT INTO _migrations (id) VALUES (?)', id);
    });
  }
  if (topics?.configureTopics && words?.saveWord) {
    topics.configureTopics(database, words.saveWord);
    await topics.seedTopics();
  }
}
