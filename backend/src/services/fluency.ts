import { FLUENCY_TOPICS } from '../data/fluency-topics.ts';
import { all, get, run, tx } from '../db/index.ts';
import { HttpError } from '../lib/errors.ts';
import { addXp } from './activity.ts';

export type FluencyMode = 'standard' | 'quick';

const TARGETS: Record<FluencyMode, readonly [number, number, number]> = {
  standard: [240, 180, 120],
  quick: [120, 90, 60],
};
const ROUND_XP = 5;
const FILLERS = ['um', 'uh', 'er', 'ah', 'like', 'you know', 'actually', 'basically', 'well', 'so'];

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Số từ, tốc độ nói và từ đệm. Từ đệm được đếm theo mặt chữ nên chỉ là ước lượng. */
export function analyzeSpeech(transcript: string, durationSec: number) {
  const wordCount = transcript.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
  const wpm = durationSec > 0 ? round1(wordCount / (durationSec / 60)) : 0;
  const fillers: Record<string, number> = {};
  let fillerCount = 0;
  for (const filler of FILLERS) {
    // Không tính khi là một phần của từ khác (umbrella, we'll, so-called)
    const pattern = new RegExp(`(?<![\\p{L}\\p{N}'’-])${filler.replace(' ', '\\s+')}(?![\\p{L}\\p{N}'’-])`, 'giu');
    const count = transcript.match(pattern)?.length ?? 0;
    if (!count) continue;
    fillers[filler] = count;
    fillerCount += count;
  }
  return { wordCount, wpm, fillerCount, fillers };
}

export const listTopics = () => FLUENCY_TOPICS;

interface SessionRow {
  id: number;
  topicId: string;
  topicTitle: string;
  mode: FluencyMode;
  createdAt: string;
}

interface RoundRow {
  id: number;
  sessionId: number;
  roundNo: 1 | 2 | 3;
  targetSec: number;
  durationSec: number;
  wordCount: number;
  wpm: number;
  fillerCount: number;
  transcript: string;
  hasAudio: boolean;
}

const SESSION_COLUMNS = 'id, topic_id AS "topicId", topic_title AS "topicTitle", mode, created_at AS "createdAt"';
const ROUND_COLUMNS = `id, session_id AS "sessionId", round_no AS "roundNo", target_sec AS "targetSec", duration_sec AS "durationSec",
  word_count AS "wordCount", wpm, filler_count AS "fillerCount", transcript, (audio_data IS NOT NULL) AS "hasAudio"`;

const ALLOWED_AUDIO_TYPES = new Set([
  'audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav',
]);

async function ownedRound(userId: number, roundId: number) {
  const round = await get(
    `SELECT 1 FROM fluency_rounds r JOIN fluency_sessions s ON s.id = r.session_id
     WHERE r.id = ? AND s.user_id = ?`, roundId, userId,
  );
  if (!round) throw new HttpError(404, 'Không tìm thấy vòng luyện');
}

export async function saveAudio(userId: number, roundId: number, contentType: string, data: Buffer) {
  await ownedRound(userId, roundId);
  const type = contentType.split(';')[0].trim().toLowerCase();
  if (!ALLOWED_AUDIO_TYPES.has(type)) throw new HttpError(415, 'Định dạng ghi âm không được hỗ trợ');
  if (!data.length) throw new HttpError(400, 'Bản ghi âm trống');
  await run('UPDATE fluency_rounds SET audio_data = ?, audio_type = ? WHERE id = ?', data, type, roundId);
}

export async function findAudio(userId: number, roundId: number) {
  const row = await get<{ audioData: Buffer | Uint8Array | null; audioType: string | null }>(
    `SELECT r.audio_data AS "audioData", r.audio_type AS "audioType"
     FROM fluency_rounds r JOIN fluency_sessions s ON s.id = r.session_id
     WHERE r.id = ? AND s.user_id = ?`, roundId, userId,
  );
  if (!row) throw new HttpError(404, 'Không tìm thấy vòng luyện');
  if (!row.audioData || !row.audioType) throw new HttpError(404, 'Vòng này chưa có bản ghi âm');
  return { data: Buffer.from(row.audioData), type: row.audioType };
}

function toSession(row: SessionRow, rounds: RoundRow[]) {
  const [first, , third] = [1, 2, 3].map((no) => rounds.find((r) => r.roundNo === no));
  return {
    ...row,
    targets: TARGETS[row.mode],
    rounds: rounds.map((r) => ({ ...r, hasAudio: Boolean(r.hasAudio) })),
    wpmDelta: rounds.length === 3 && first && third ? round1(third.wpm - first.wpm) : null,
  };
}

async function ownedSession(userId: number, sessionId: number) {
  const session = await get<SessionRow>(
    `SELECT ${SESSION_COLUMNS} FROM fluency_sessions WHERE id = ? AND user_id = ?`, sessionId, userId,
  );
  if (!session) throw new HttpError(404, 'Không tìm thấy phiên luyện');
  return session;
}

export async function createSession(userId: number, input: { topicId?: string; customTitle?: string; mode?: FluencyMode }) {
  const customTitle = input.customTitle?.trim();
  const topic = FLUENCY_TOPICS.find((t) => t.id === input.topicId);
  if (input.topicId && !topic) throw new HttpError(400, 'Đề tài không tồn tại');
  const title = topic?.title ?? customTitle;
  if (!title) throw new HttpError(400, 'Hãy chọn hoặc nhập một đề tài');
  const session = (await get<SessionRow>(
    `INSERT INTO fluency_sessions (user_id, topic_id, topic_title, mode) VALUES (?, ?, ?, ?)
     RETURNING ${SESSION_COLUMNS}`,
    userId, topic?.id ?? 'custom', title, input.mode ?? 'standard',
  ))!;
  return toSession(session, []);
}

export async function saveRound(
  userId: number,
  sessionId: number,
  input: { roundNo: 1 | 2 | 3; targetSec: number; durationSec: number; transcript: string },
) {
  return tx(async () => {
    const session = await ownedSession(userId, sessionId);
    const { roundNo, targetSec, durationSec } = input;
    if (targetSec !== TARGETS[session.mode][roundNo - 1]) {
      throw new HttpError(400, 'Thời gian mục tiêu không khớp với vòng luyện');
    }
    const transcript = input.transcript.trim();
    const analysis = analyzeSpeech(transcript, durationSec);
    const isNew = !(await get('SELECT 1 FROM fluency_rounds WHERE session_id = ? AND round_no = ?', sessionId, roundNo));
    const round = (await get<RoundRow>(
      `INSERT INTO fluency_rounds
         (session_id, round_no, target_sec, duration_sec, word_count, wpm, filler_count, transcript)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (session_id, round_no) DO UPDATE SET
         duration_sec = excluded.duration_sec, word_count = excluded.word_count, wpm = excluded.wpm,
         filler_count = excluded.filler_count, transcript = excluded.transcript,
         audio_data = NULL, audio_type = NULL
       RETURNING ${ROUND_COLUMNS}`,
      sessionId, roundNo, targetSec, durationSec, analysis.wordCount, analysis.wpm, analysis.fillerCount, transcript,
    ))!;
    // Chỉ cộng XP lần lưu đầu để không thể lưu lại nhiều lần lấy điểm
    const xp = isNew ? ROUND_XP : 0;
    if (isNew) await addXp(userId, xp, 'shadow', 1);
    return { round: { ...round, hasAudio: Boolean(round.hasAudio) }, analysis, xp };
  });
}

export async function listSessions(userId: number) {
  const sessions = await all<SessionRow>(
    `SELECT ${SESSION_COLUMNS} FROM fluency_sessions WHERE user_id = ? ORDER BY id DESC LIMIT 20`, userId,
  );
  if (!sessions.length) return [];
  const rounds = await all<RoundRow>(
    `SELECT ${ROUND_COLUMNS} FROM fluency_rounds
     WHERE session_id IN (${sessions.map(() => '?').join(', ')}) ORDER BY round_no`,
    ...sessions.map((s) => s.id),
  );
  return sessions.map((s) => toSession(s, rounds.filter((r) => r.sessionId === s.id)));
}

export async function deleteSession(userId: number, sessionId: number) {
  await ownedSession(userId, sessionId);
  await run('DELETE FROM fluency_sessions WHERE id = ? AND user_id = ?', sessionId, userId);
}
