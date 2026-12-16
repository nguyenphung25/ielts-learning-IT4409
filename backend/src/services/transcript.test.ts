import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanText, segmentSentences, wordsFromJson3 } from './transcript-parse.ts';

const w = (text: string, start: number, step = 0.3) =>
  text.split(' ').map((x, k) => ({ w: x, s: start + k * step, e: start + (k + 1) * step }));

test('có dấu câu: cắt ở dấu chấm, không cắt ở "Mr."', () => {
  const s = segmentSentences(w('Hello Mr. Smith. How are you? Fine.', 0));
  assert.deepEqual(s.map((x) => x.text), ['Hello Mr. Smith.', 'How are you?', 'Fine.']);
});

test('không dấu câu: cắt khi im lặng lâu', () => {
  const s = segmentSentences([...w('so today we talk', 0), ...w('about climate change', 5)]);
  assert.equal(s.length, 2);
  assert.equal(s[1].start, 5);
  assert.equal(s[0].text, 'So today we talk');
});

test('không dấu câu: câu quá 18 từ thì cắt', () => {
  const s = segmentSentences(w(Array(40).fill('word').join(' '), 0, 0.2));
  assert.ok(s.every((x) => x.text.split(' ').length <= 18));
});

test('không dấu câu: câu dài thì cắt ở chỗ ngắt nghỉ lâu nhất, chỉ viết hoa câu đầu', () => {
  const s = segmentSentences([...w('one two three four five six seven eight nine ten eleven twelve', 0), ...w('a b c d e f g h', 3.8)]);
  assert.deepEqual(s.map((x) => x.text), ['One two three four five six seven eight nine ten eleven twelve', 'a b c d e f g h']);
});

test('bỏ [Music] và (applause)', () => {
  assert.equal(cleanText('[Music] hello (applause) world'), 'hello world');
});

test('json3 phụ đề thường: chia thời gian cho từng từ', () => {
  const words = wordsFromJson3({
    events: [
      { tStartMs: 1000, dDurationMs: 2000, segs: [{ utf8: 'Hello world.' }] },
      { tStartMs: 3000, dDurationMs: 1000, segs: [{ utf8: '\n' }] },
      { tStartMs: 4000 },
    ],
  });
  assert.deepEqual(words.map((x) => x.w), ['Hello', 'world.']);
  assert.equal(words[0].s, 1);
  assert.equal(words[1].e, 3);
});

test('json3 phụ đề tự động: dùng mốc riêng của từng từ', () => {
  const words = wordsFromJson3({
    events: [{ tStartMs: 2000, dDurationMs: 3000, segs: [{ utf8: 'so' }, { utf8: ' today', tOffsetMs: 400 }, { utf8: ' we', tOffsetMs: 900 }] }],
  });
  assert.deepEqual(words.map((x) => [x.w, x.s]), [['so', 2], ['today', 2.4], ['we', 2.9]]);
  assert.equal(words[2].e, 5);
});
