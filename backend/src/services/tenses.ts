import { ALL_ITEMS, ALL_PROMPTS, ITEM_BY_ID, LESSON_BY_ID, LESSON_PACKS, LESSONS, PROMPT_BY_ID } from '../data/tenses/index.ts';
import type { LessonId, ProduceItem, TenseItem, WritingPrompt } from '../data/tenses/types.ts';
import { all, get, run } from '../db/index.ts';
import { HttpError } from '../lib/errors.ts';
import { analyzeText, checkProduction, FORM_LABEL, TENSE_FORMS, tenseSpansForWords, type TenseForm, type VerbForm } from '../lib/tense.ts';
import { addXp, XP } from './activity.ts';

export type SessionMode = 'mixed' | 'recognize' | 'speak' | 'type' | 'fix';
export type ProduceMode = 'speak' | 'type' | 'fix';

// ---------- Chỉ số tiến bộ ----------

interface Attempt {
  item_id: string;
  lesson_id: string;
  kind: string;
  ok: number;
  created_at: string;
}

const recentAttempts = (userId: number) =>
  all<Attempt>('SELECT item_id, lesson_id, kind, ok, created_at FROM tense_attempts WHERE user_id = ? ORDER BY id DESC LIMIT 1500', userId);

const pct = (rows: Attempt[]) => (rows.length ? Math.round((rows.filter((r) => r.ok).length / rows.length) * 100) : null);

/** understand / use: % đúng trong 20 lượt gần nhất; mastery: % câu mà lần làm gần nhất là đúng */
function statsOf(rows: Attempt[], items: TenseItem[]) {
  const latest = new Map<string, number>();
  for (const r of rows) if (!latest.has(r.item_id)) latest.set(r.item_id, r.ok);
  const mastered = items.filter((i) => latest.get(i.id)).length;
  return {
    understand: pct(rows.filter((r) => r.kind === 'recognize').slice(0, 20)),
    use: pct(rows.filter((r) => r.kind !== 'recognize').slice(0, 20)),
    mastery: items.length ? Math.round((mastered / items.length) * 100) : 0,
    attempts: rows.length,
  };
}

const itemsOf = (lesson: LessonId) => ALL_ITEMS.filter((i) => i.lesson === lesson);
const rowsOfForm = (rows: Attempt[], form: TenseForm) => rows.filter((r) => ITEM_BY_ID.get(r.item_id)?.form === form);
const kindCount = (items: TenseItem[]) => ({
  meaning: items.filter((i) => i.kind === 'meaning').length,
  ccq: items.filter((i) => i.kind === 'ccq').length,
  listen: items.filter((i) => i.kind === 'listen').length,
  produce: items.filter((i) => i.kind === 'produce').length,
});

const promptDTO = (p: WritingPrompt) => ({ ...p, targetLabels: p.targets.map((f) => FORM_LABEL[f]) });

export async function overview(userId: number) {
  const rows = await recentAttempts(userId);
  const writings = (await get<{ n: number }>('SELECT COUNT(*) AS n FROM tense_writings WHERE user_id = ?', userId))?.n ?? 0;
  return {
    lessons: LESSONS.map((l) => ({
      id: l.id,
      order: l.order,
      title: l.title,
      emoji: l.emoji,
      idea: l.idea,
      summary: l.summary,
      forms: l.forms,
      counts: kindCount(itemsOf(l.id)),
      stats: statsOf(rows.filter((r) => r.lesson_id === l.id), itemsOf(l.id)),
    })),
    forms: TENSE_FORMS.map((form) => ({
      form,
      label: FORM_LABEL[form],
      ...statsOf(rowsOfForm(rows, form), ALL_ITEMS.filter((i) => i.form === form)),
    })),
    stats: statsOf(rows, ALL_ITEMS),
    totals: {
      writings,
      items: ALL_ITEMS.length,
      prompts: ALL_PROMPTS.length,
    },
  };
}

export async function lessonDetail(userId: number, lessonId: string) {
  const pack = LESSON_PACKS.find((p) => p.lesson.id === lessonId);
  if (!pack) throw new HttpError(404, 'Không tìm thấy bài học');
  const rows = (await recentAttempts(userId)).filter((r) => r.lesson_id === lessonId);
  return {
    lesson: pack.lesson,
    items: pack.items,
    prompts: pack.prompts.map(promptDTO),
    formLabels: Object.fromEntries(pack.lesson.forms.map((f) => [f, FORM_LABEL[f]])),
    counts: kindCount(pack.items),
    stats: statsOf(rows, pack.items),
  };
}

// ---------- Lượt luyện ----------

export type SessionItem = TenseItem & { formLabel: string; task: 'recognize' | ProduceMode; wrongSentence?: string };

/** Chọn ngẫu nhiên có trọng số, không lặp. */
function weightedPick<T>(pool: T[], weight: (x: T) => number, n: number): T[] {
  const left = pool.map((x) => ({ x, w: Math.max(0.05, weight(x)) }));
  const out: T[] = [];
  while (out.length < n && left.length) {
    let r = Math.random() * left.reduce((s, e) => s + e.w, 0);
    let i = 0;
    for (; i < left.length - 1; i++) {
      r -= left[i].w;
      if (r <= 0) break;
    }
    out.push(left[i].x);
    left.splice(i, 1);
  }
  return out;
}

export async function createSession(userId: number, input: { lesson?: LessonId; mode?: SessionMode; count?: number; speak?: boolean } = {}) {
  const mode = input.mode ?? 'mixed';
  const n = input.count ?? 10;
  const rows = await recentAttempts(userId);
  const dayAgo = Date.now() - 24 * 3600_000;
  // CSDL trả chuỗi giờ UTC dạng YYYY-MM-DD HH:MM:SS không kèm múi giờ
  const recent = new Set(rows.filter((r) => Date.parse(`${r.created_at.replace(' ', 'T')}Z`) > dayAgo).map((r) => r.item_id));
  const seen = new Set(rows.map((r) => r.item_id));
  // Thì càng yếu (tỉ lệ đúng thấp) càng được hỏi nhiều; câu vừa làm trong 24 giờ được hỏi ít lại
  const weakness = new Map<string, number>(
    TENSE_FORMS.map((f) => {
      const st = statsOf(rowsOfForm(rows, f), []);
      const acc = st.use ?? st.understand;
      return [f, acc == null ? 0.6 : 1 - acc / 100];
    }),
  );
  const weight = (it: TenseItem) => 1 + (weakness.get(it.form) ?? 0.5) * 2 + (seen.has(it.id) ? 0 : 0.6) - (recent.has(it.id) ? 0.85 : 0);

  const base = input.lesson ? itemsOf(input.lesson) : ALL_ITEMS;
  const recognizePool = base.filter((i) => i.kind !== 'produce');
  const producePool = base.filter((i): i is ProduceItem => i.kind === 'produce');
  const asTask = (it: TenseItem, task: SessionItem['task']): SessionItem => ({
    ...it,
    formLabel: FORM_LABEL[it.form],
    task,
    ...(task === 'fix' && it.kind === 'produce' ? { wrongSentence: it.wrong[Math.floor(Math.random() * it.wrong.length)] } : {}),
  });

  let items: SessionItem[];
  if (mode === 'recognize') {
    items = weightedPick(recognizePool, weight, n).map((i) => asTask(i, 'recognize'));
  } else if (mode !== 'mixed') {
    items = weightedPick(producePool, weight, n).map((i) => asTask(i, mode));
  } else {
    // Trộn thì: ~40% nhận ra, ~10% sửa câu sai, còn lại tự nói/gõ, xen kẽ các thì khác nhau
    const nRec = Math.round(n * 0.4);
    const nFix = Math.max(1, Math.round(n * 0.1));
    const produce = weightedPick(producePool, weight, n - nRec);
    items = [
      ...weightedPick(recognizePool, weight, nRec).map((i) => asTask(i, 'recognize')),
      ...produce.slice(0, nFix).map((i) => asTask(i, 'fix')),
      ...produce.slice(nFix).map((i) => asTask(i, input.speak ? 'speak' : 'type')),
    ];
    items.sort(() => Math.random() - 0.5);
    for (let i = 1; i < items.length; i++) {
      if (items[i].form !== items[i - 1].form) continue;
      const j = items.findIndex((x, k) => k > i && x.form !== items[i - 1].form);
      if (j > 0) [items[i], items[j]] = [items[j], items[i]];
    }
  }
  return { mode, lesson: input.lesson ?? null, items };
}

// ---------- Ghi lượt ----------

async function logAttempt(userId: number, item: TenseItem, kind: 'recognize' | ProduceMode, ok: boolean, answer: string) {
  await run(
    'INSERT INTO tense_attempts (user_id, item_id, lesson_id, kind, ok, user_answer) VALUES (?, ?, ?, ?, ?, ?)',
    userId, item.id, item.lesson, kind, ok ? 1 : 0, answer.slice(0, 400),
  );
}

export async function recordRecognition(userId: number, input: { itemId: string; lessonId?: string; ok: boolean; answer?: string }) {
  const item = ITEM_BY_ID.get(input.itemId);
  if (!item || item.kind === 'produce') throw new HttpError(404, 'Không tìm thấy câu luyện');
  await logAttempt(userId, item, 'recognize', input.ok, input.answer ?? '');
  const xp = input.ok ? XP.tenseRecognize : 0;
  await addXp(userId, xp, 'practice');
  return { xp };
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}' ]/gu, '').replace(/\s+/g, ' ').trim();

/** Chấm câu nói / gõ. Sai lần đầu: chỉ trả gợi ý (không lộ đáp án). Chỉ lần trả lời đầu được tính vào chỉ số. */
export async function checkAnswer(userId: number, input: { itemId: string; lessonId?: string; answer: string; mode?: ProduceMode; attempt?: number }) {
  const item = ITEM_BY_ID.get(input.itemId);
  if (!item || item.kind !== 'produce') throw new HttpError(404, 'Không tìm thấy câu luyện');
  const mode = input.mode ?? 'type';
  const attempt = input.attempt ?? 1;
  const r = checkProduction({ verb: item.verb, accept: item.accept }, input.answer);
  // Bài sửa câu: gõ lại y nguyên câu sai thì không tính là đã sửa
  const unchanged = mode === 'fix' && item.wrong.some((w) => norm(w) === norm(input.answer));
  const correct = r.correct && !unchanged;
  const reveal = correct || attempt >= 2;
  const xp = correct ? (attempt === 1 ? XP.tenseUse : XP.tenseRetry) : 0;
  if (attempt === 1) await logAttempt(userId, item, mode, correct, input.answer);
  if (attempt === 1 || xp) await addXp(userId, xp, attempt === 1 ? 'practice' : undefined);
  return {
    correct,
    reason: unchanged ? ('unchanged' as const) : r.reason,
    used: r.used,
    usedLabel: r.used ? FORM_LABEL[r.used] : null,
    usedText: r.usedText,
    paraphrase: r.paraphrase,
    acceptLabels: item.accept.map((f) => FORM_LABEL[f]),
    issues: r.issues.map((i) => ({ type: i.type, text: i.text, hint: i.hint, explain: reveal ? i.explain : undefined, fix: reveal ? i.fix : undefined })),
    hint: reveal ? undefined : item.hint,
    answer: reveal ? item.answers[0] : undefined,
    answers: reveal ? item.answers : undefined,
    explain: reveal ? item.explain : undefined,
    xp,
  };
}

// ---------- Viết đoạn / soát thì ----------

export function analyze(text: string) {
  const a = analyzeText(text);
  return {
    sentences: a.sentences.map((s) => ({ ...s, verbs: s.verbs.map((v) => ({ ...v, label: FORM_LABEL[v.form] })) })),
    counts: (Object.entries(a.counts) as [VerbForm, number][])
      .map(([form, count]) => ({ form, label: FORM_LABEL[form], count }))
      .sort((x, y) => y.count - x.count),
    issueCount: a.issueCount,
  };
}

export const listPrompts = () => ALL_PROMPTS.map(promptDTO);

export async function submitWriting(userId: number, input: { promptId: string; text: string }) {
  const prompt = PROMPT_BY_ID.get(input.promptId);
  if (!prompt) throw new HttpError(404, 'Không tìm thấy đề viết');
  const analysis = analyze(input.text);
  const used = new Set(analysis.sentences.flatMap((s) => s.verbs.map((v) => v.form)));
  const targets = prompt.targets.map((form) => ({ form, label: FORM_LABEL[form], used: used.has(form) }));
  const sentenceCount = analysis.sentences.length;
  const enough = sentenceCount >= prompt.minSentences;
  await run(
    'INSERT INTO tense_writings (user_id, prompt_id, text, analysis_json) VALUES (?, ?, ?, ?)',
    userId, prompt.id, input.text, JSON.stringify(analysis),
  );
  const xp = enough ? XP.tenseWriting : 0;
  await addXp(userId, xp, 'practice');
  return { analysis, targets, sentenceCount, minSentences: prompt.minSentences, enough, xp, model: prompt.model };
}

export async function listWritings(userId: number) {
  const rows = await all<{ id: number; prompt_id: string; text: string; analysis_json: string; created_at: string }>(
    'SELECT id, prompt_id, text, analysis_json, created_at FROM tense_writings WHERE user_id = ? ORDER BY id DESC LIMIT 10',
    userId,
  );
  return rows.map((r) => ({
    id: r.id,
    promptId: r.prompt_id,
    title: PROMPT_BY_ID.get(r.prompt_id)?.title ?? r.prompt_id,
    text: r.text,
    issueCount: (JSON.parse(r.analysis_json) as { issueCount: number }).issueCount,
    createdAt: r.created_at,
  }));
}

// ---------- Kính thì: thì của từng câu phụ đề ----------

/** { chỉ số câu: { chỉ số từ (theo text.split(' ')): thì } } */
export async function videoTenses(videoId: string): Promise<Record<number, Record<number, VerbForm>>> {
  const row = await get<{ sentences: string }>('SELECT sentences FROM transcripts WHERE video_id = ?', videoId);
  if (!row) throw new HttpError(404, 'Video này chưa có phụ đề');
  const sentences = JSON.parse(row.sentences) as { text: string }[];
  const out: Record<number, Record<number, VerbForm>> = {};
  for (let i = 0; i < sentences.length; i++) {
    for (const span of tenseSpansForWords(sentences[i].text.split(' '))) {
      for (let w = span.from; w <= span.to; w++) (out[i] ??= {})[w] = span.form;
    }
    // Nhường vòng lặp sự kiện: phân tích video dài không làm máy chủ đứng với người khác
    if (i % 40 === 39) await new Promise((resolve) => setImmediate(resolve));
  }
  return out;
}

// ---------- Báo lỗi nội dung / chấm sai ----------

export async function reportError(userId: number, input: { itemId: string; lessonId?: string; note: string }) {
  const lessonId = ITEM_BY_ID.get(input.itemId)?.lesson ?? (LESSON_BY_ID.has(input.lessonId as LessonId) ? input.lessonId! : '');
  await run('INSERT INTO tense_reports (user_id, item_id, lesson_id, note) VALUES (?, ?, ?, ?)', userId, input.itemId, lessonId, input.note);
  return { ok: true };
}

export async function listReports() {
  const rows = await all<{ id: number; item_id: string; lesson_id: string; note: string; created_at: string; user_name: string }>(
    `SELECT r.id, r.item_id, r.lesson_id, r.note, r.created_at, u.name AS user_name
       FROM tense_reports r JOIN users u ON u.id = r.user_id ORDER BY r.id DESC LIMIT 100`,
  );
  return rows.map((r) => ({ id: r.id, itemId: r.item_id, lessonId: r.lesson_id, note: r.note, userName: r.user_name, createdAt: r.created_at }));
}
