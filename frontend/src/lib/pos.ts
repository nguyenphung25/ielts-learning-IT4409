const MAP: Record<string, string> = {
  n: 'danh từ',
  noun: 'danh từ',
  v: 'động từ',
  verb: 'động từ',
  adj: 'tính từ',
  adjective: 'tính từ',
  adv: 'trạng từ',
  adverb: 'trạng từ',
  prep: 'giới từ',
  preposition: 'giới từ',
  conj: 'liên từ',
  conjunction: 'liên từ',
  pron: 'đại từ',
  pronoun: 'đại từ',
  interj: 'thán từ',
  interjection: 'thán từ',
  phrase: 'cụm từ',
  idiom: 'thành ngữ',
};

/** Chuẩn hoá nhãn từ loại sang tiếng Việt nhất quán trên toàn bộ ứng dụng. */
export function posVi(pos?: string | null): string {
  if (!pos) return '';
  const key = pos.trim().toLowerCase();
  return MAP[key] ?? pos;
}
