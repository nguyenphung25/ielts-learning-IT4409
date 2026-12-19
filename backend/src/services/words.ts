export interface WordRow {
  id: number;
  user_id: number;
  word: string;
  meaning_vi: string;
  definition: string;
  ipa: string;
  audio: string;
  sentence: string;
  known: number;
  created_at: string;
}

export function toWord(row: WordRow) {
  return {
    id: row.id,
    word: row.word,
    meaningVi: row.meaning_vi,
    definition: row.definition,
    ipa: row.ipa,
    audio: row.audio,
    sentence: row.sentence,
    known: Boolean(row.known),
  };
}
