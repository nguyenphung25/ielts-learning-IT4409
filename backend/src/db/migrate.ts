import { optionalModule } from '../modules.ts';
import { all, db, get, run, tx } from './index.ts';
import { MIGRATIONS } from './migrations/index.ts';

const database = { all, get, run, tx };
type SaveWord = (userId: number, input: { word: string }) => { created: boolean };
const words = await optionalModule<{ saveWord: SaveWord }>('services/words');
const topics = await optionalModule<{
  configureTopics(db: typeof database, saveWord: SaveWord): void;
  seedTopics(): void;
}>('services/topics');

export function migrate() {
  db.exec(`CREATE TABLE IF NOT EXISTS _migrations (
    id TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);
  for (const { id, sql } of MIGRATIONS) {
    tx(() => {
      if (get('SELECT 1 FROM _migrations WHERE id = ?', id)) return;
      db.exec(sql);
      run('INSERT INTO _migrations (id) VALUES (?)', id);
    });
  }
  if (topics?.configureTopics && words?.saveWord) {
    topics.configureTopics(database, words.saveWord);
    topics.seedTopics();
  }
}
