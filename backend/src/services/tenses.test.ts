import assert from 'node:assert/strict';
import test from 'node:test';

process.env.DB_PATH = ':memory:';
const { migrate } = await import('../db/migrate.ts');
const { run, get } = await import('../db/index.ts');
const service = await import('./tenses.ts');
const { analyzeSentence, findIssues, tenseSpansForWords } = await import('../lib/tense.ts');
const { ALL_ITEMS, LESSON_PACKS } = await import('../data/tenses/index.ts');
const { validatePack } = await import('../data/tenses/validate.ts');
migrate();

const createUser = () =>
  Number(run('INSERT INTO users (email,name,password_hash) VALUES (?,?,?)', `${crypto.randomUUID()}@test.local`, 'Test', 'x').lastInsertRowid);

const produce = ALL_ITEMS.find((i) => i.kind === 'produce')!;
const recognize = ALL_ITEMS.find((i) => i.kind !== 'produce')!;
if (produce.kind !== 'produce') throw new Error('thiếu câu luyện');

test('nhận diện thì và lỗi hay gặp', () => {
  assert.equal(analyzeSentence('I have lived here since 2019.')[0].form, 'present-perfect');
  assert.equal(findIssues('I go to school yesterday.')[0].type, 'past-marker-present');
  assert.equal(findIssues("I didn't went to the party.")[0].type, 'did-past');
  const spans = tenseSpansForWords('Have you ever been to Japan and what did you see there'.split(' '));
  assert.deepEqual(spans.map((s) => [s.from, s.to, s.form]), [
    [0, 0, 'present-perfect'], [3, 3, 'present-perfect'], [8, 8, 'past-simple'], [10, 10, 'past-simple'],
  ]);
});

test('cả 6 gói bài học hợp lệ và id không trùng', () => {
  assert.equal(LESSON_PACKS.length, 6);
  for (const pack of LESSON_PACKS) assert.deepEqual(validatePack(pack), [], pack.lesson.id);
  assert.equal(new Set(ALL_ITEMS.map((i) => i.id)).size, ALL_ITEMS.length);
});

test('phiên luyện theo chế độ và bài', () => {
  const user = createUser();
  assert.ok(service.createSession(user, { mode: 'recognize', count: 6 }).items.every((i) => i.kind !== 'produce'));
  const fix = service.createSession(user, { mode: 'fix', lesson: 'past-simple', count: 6 });
  assert.ok(fix.items.every((i) => i.lesson === 'past-simple' && i.wrongSentence));
  assert.equal(service.createSession(user, { count: 10 }).items.length, 10);
});

test('nhận ra và tự viết: ghi lượt, XP, chỉ số, cô lập người dùng', () => {
  const user = createUser();
  const other = createUser();
  assert.ok(service.recordRecognition(user, { itemId: recognize.id, ok: true }).xp > 0);

  const first = service.checkAnswer(user, { itemId: produce.id, answer: produce.wrong[0] });
  assert.equal(first.correct, false);
  assert.equal(first.answer, undefined);
  assert.ok(first.hint);
  const retry = service.checkAnswer(user, { itemId: produce.id, answer: produce.answers[0], attempt: 2 });
  assert.equal(retry.correct, true);
  assert.equal(retry.answer, produce.answers[0]);
  const unchanged = service.checkAnswer(other, { itemId: produce.id, answer: produce.wrong[0], mode: 'fix' });
  assert.equal(unchanged.reason, 'unchanged');

  const mine = service.overview(user).stats;
  assert.equal(mine.attempts, 2);
  assert.equal(mine.understand, 100);
  assert.equal(mine.use, 0);
  assert.equal(service.overview(other).stats.attempts, 1);
  assert.equal(service.lessonDetail(createUser(), produce.lesson).stats.attempts, 0);
  assert.ok(get<{ xp: number }>('SELECT SUM(xp) AS xp FROM activity WHERE user_id = ?', user)!.xp > 0);
  assert.throws(() => service.checkAnswer(user, { itemId: 'khong-co', answer: 'x' }), { status: 404 });
  assert.throws(() => service.lessonDetail(user, 'khong-co'), { status: 404 });
});

test('soát bài viết và lịch sử theo người dùng', () => {
  const user = createUser();
  const prompt = service.listPrompts()[0];
  const result = service.submitWriting(user, { promptId: prompt.id, text: prompt.model });
  assert.equal(result.enough, true);
  assert.ok(result.xp > 0 && result.analysis.counts.length > 0);
  assert.ok(service.analyze("I didn't went home.").issueCount > 0);
  assert.equal(service.listWritings(user).length, 1);
  assert.equal(service.listWritings(createUser()).length, 0);
});

test('Kính thì đọc phụ đề đã lưu; báo lỗi', async () => {
  run('INSERT INTO videos (id) VALUES (?)', 'abcdefghijk');
  run(
    'INSERT INTO transcripts (video_id, lang, kind, sentences) VALUES (?,?,?,?)',
    'abcdefghijk', 'en', 'manual', JSON.stringify([{ text: 'Hello there.' }, { text: 'She has been working all day.' }]),
  );
  const map = await service.videoTenses('abcdefghijk');
  assert.equal(map[0], undefined);
  assert.equal(map[1][1], 'present-perfect-continuous');
  await assert.rejects(service.videoTenses('zzzzzzzzzzz'), { status: 404 });

  service.reportError(createUser(), { itemId: produce.id, note: 'Chấm sai' });
  assert.equal(service.listReports()[0].lessonId, produce.lesson);
});
