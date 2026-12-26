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
  sessionId: number;
  roundNo: 1 | 2 | 3;
  targetSec: number;
  durationSec: number;
  wordCount: number;
  wpm: number;
  fillerCount: number;
  transcript: string;
}

const SESSION_COLUMNS = 'id, topic_id AS topicId, topic_title AS topicTitle, mode, created_at AS createdAt';
const ROUND_COLUMNS = `session_id AS sessionId, round_no AS roundNo, target_sec AS targetSec, duration_sec AS durationSec,
  word_count AS wordCount, wpm, filler_count AS fillerCount, transcript`;

function toSession(row: SessionRow, rounds: RoundRow[]) {
  const [first, , third] = [1, 2, 3].map((no) => rounds.find((r) => r.roundNo === no));
  return {
    ...row,
    targets: TARGETS[row.mode],
    rounds,
    wpmDelta: rounds.length === 3 && first && third ? round1(third.wpm - first.wpm) : null,
  };
}

function ownedSession(userId: number, sessionId: number) {
  const session = get<SessionRow>(
    `SELECT ${SESSION_COLUMNS} FROM fluency_sessions WHERE id = ? AND user_id = ?`, sessionId, userId,
  );
  if (!session) throw new HttpError(404, 'Không tìm thấy phiên luyện');
  return session;
}

export function createSession(userId: number, input: { topicId?: string; customTitle?: string; mode?: FluencyMode }) {
  const customTitle = input.customTitle?.trim();
  const topic = FLUENCY_TOPICS.find((t) => t.id === input.topicId);
  if (input.topicId && !topic) throw new HttpError(400, 'Đề tài không tồn tại');
  const title = topic?.title ?? customTitle;
  if (!title) throw new HttpError(400, 'Hãy chọn hoặc nhập một đề tài');
  const { lastInsertRowid } = run(
    'INSERT INTO fluency_sessions (user_id, topic_id, topic_title, mode) VALUES (?, ?, ?, ?)',
    userId, topic?.id ?? 'custom', title, input.mode ?? 'standard',
  );
  return toSession(ownedSession(userId, Number(lastInsertRowid)), []);
}

export function saveRound(
  userId: number,
  sessionId: number,
  input: { roundNo: 1 | 2 | 3; targetSec: number; durationSec: number; transcript: string },
) {
  return tx(() => {
    const session = ownedSession(userId, sessionId);
    const { roundNo, targetSec, durationSec } = input;
    if (targetSec !== TARGETS[session.mode][roundNo - 1]) {
      throw new HttpError(400, 'Thời gian mục tiêu không khớp với vòng luyện');
    }
    const transcript = input.transcript.trim();
    const analysis = analyzeSpeech(transcript, durationSec);
    const isNew = !get('SELECT 1 FROM fluency_rounds WHERE session_id = ? AND round_no = ?', sessionId, roundNo);
    run(
      `INSERT INTO fluency_rounds
         (session_id, round_no, target_sec, duration_sec, word_count, wpm, filler_count, transcript)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (session_id, round_no) DO UPDATE SET
         duration_sec = excluded.duration_sec, word_count = excluded.word_count, wpm = excluded.wpm,
         filler_count = excluded.filler_count, transcript = excluded.transcript`,
      sessionId, roundNo, targetSec, durationSec, analysis.wordCount, analysis.wpm, analysis.fillerCount, transcript,
    );
    // Chỉ cộng XP lần lưu đầu để không thể lưu lại nhiều lần lấy điểm
    const xp = isNew ? ROUND_XP : 0;
    if (isNew) addXp(userId, xp, 'shadow', 1);
    const round = get<RoundRow>(
      `SELECT ${ROUND_COLUMNS} FROM fluency_rounds WHERE session_id = ? AND round_no = ?`, sessionId, roundNo,
    )!;
    return { round, analysis, xp };
  });
}

export function listSessions(userId: number) {
  const sessions = all<SessionRow>(
    `SELECT ${SESSION_COLUMNS} FROM fluency_sessions WHERE user_id = ? ORDER BY id DESC LIMIT 20`, userId,
  );
  if (!sessions.length) return [];
  const rounds = all<RoundRow>(
    `SELECT ${ROUND_COLUMNS} FROM fluency_rounds
     WHERE session_id IN (${sessions.map(() => '?').join(', ')}) ORDER BY round_no`,
    ...sessions.map((s) => s.id),
  );
  return sessions.map((s) => toSession(s, rounds.filter((r) => r.sessionId === s.id)));
}

export function deleteSession(userId: number, sessionId: number) {
  const { changes } = run('DELETE FROM fluency_sessions WHERE id = ? AND user_id = ?', sessionId, userId);
  if (!changes) throw new HttpError(404, 'Không tìm thấy phiên luyện');
}
