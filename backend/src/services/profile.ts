import { COLLOCATIONS } from '../data/collocations.ts';
import { UPGRADES } from '../data/upgrades.ts';
import { all } from '../db/index.ts';
import { HttpError } from '../lib/errors.ts';
import { cefrOfRank, frequencyBand, ngslLemma, ngslRank } from '../lib/ngsl.ts';
import { baseForms, POS_NAME, senses, wordFamily } from '../lib/wordnet.ts';
import { makeCloze } from './practice.ts';
import { findWord, toWord } from './words.ts';

const OCCURRENCE_LIMIT = 5;

async function notebookWords(userId: number): Promise<Set<string>> {
  const rows = await all<{ word: string }>('SELECT lower(word) AS word FROM words WHERE user_id = ?', userId);
  return new Set(rows.map((row) => row.word));
}

export async function listUpgrades(userId: number) {
  const saved = await notebookWords(userId);
  return UPGRADES.map((entry) => ({
    basic: entry.basic,
    pos: entry.pos,
    upgrades: entry.upgrades.map((item) => ({ ...item, inNotebook: saved.has(item.word.toLowerCase()) })),
  }));
}

/** Câu trong phụ đề của các video người dùng đã xem có chứa từ này. */
async function occurrences(userId: number, word: string) {
  const rows = await all<{ video_id: string; title: string; sentences: string }>(
    `SELECT t.video_id, v.title, t.sentences FROM watch_history h
     JOIN transcripts t ON t.video_id = h.video_id
     JOIN videos v ON v.id = h.video_id
     WHERE h.user_id = ? AND h.hidden = 0 AND strpos(lower(t.sentences), ?) > 0
     ORDER BY h.last_watched_at DESC LIMIT 20`,
    userId,
    word,
  );
  const found: { videoId: string; title: string; time: number; text: string }[] = [];
  for (const row of rows) {
    for (const sentence of JSON.parse(row.sentences) as { start: number; text: string }[]) {
      if (makeCloze(sentence.text, word) === null) continue;
      found.push({ videoId: row.video_id, title: row.title, time: sentence.start, text: sentence.text });
      if (found.length === OCCURRENCE_LIMIT) return found;
      break;
    }
  }
  return found;
}

export async function wordProfile(userId: number, input: string) {
  const term = input.trim().toLowerCase().replace(/\s+/g, ' ');
  if (term.length > 60 || !/^[a-z][a-z' -]*$/.test(term)) throw new HttpError(400, 'Từ cần tra không hợp lệ');

  const forms = baseForms(term);
  const lemma = ngslLemma(term) ?? (forms.some((form) => form.lemma === term) ? term : (forms[0]?.lemma ?? term));
  const rank = ngslRank(term) ?? ngslRank(lemma);
  const row = (await findWord(userId, term)) ?? (await findWord(userId, lemma));
  const upgradeEntry = UPGRADES.find((entry) => entry.basic === term || entry.basic === lemma);
  if (!forms.length && rank === null && !row && !upgradeEntry) {
    throw new HttpError(404, 'Không tìm thấy dữ liệu cho từ này');
  }
  const [saved, foundOccurrences] = await Promise.all([notebookWords(userId), occurrences(userId, term)]);

  return {
    term,
    lemma,
    rank,
    band: frequencyBand(rank),
    cefr: cefrOfRank(rank),
    family: wordFamily(lemma).map((member) => ({ word: member.word, pos: POS_NAME[member.pos] })),
    senses: senses(lemma, 3).map((sense) => ({ ...sense, pos: POS_NAME[sense.pos] })),
    collocations: COLLOCATIONS
      .filter((item) => item.answer === lemma || item.partner.toLowerCase().split(/\s+/).includes(lemma))
      .map((item) => ({
        phrase: `${item.answer} ${item.partner}`,
        vi: item.vi,
        example: item.example.replace(/[{}]/g, ''),
      })),
    upgrades: upgradeEntry
      ? upgradeEntry.upgrades.map((item) => ({ ...item, inNotebook: saved.has(item.word.toLowerCase()) }))
      : [],
    /** Từ cơ bản mà từ này có thể thay thế. */
    replaces: UPGRADES
      .filter((entry) => entry.upgrades.some((item) => item.word === term || item.word === lemma))
      .map((entry) => entry.basic),
    notebook: row ? toWord(row) : null,
    occurrences: foundOccurrences,
  };
}
