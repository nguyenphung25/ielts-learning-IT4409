import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanText, parseSrtOrVtt, segmentSentences, sentencesFromTimedChunks, wordsFromJson3 } from './transcript-parse.ts';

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

test('srt: bỏ số thứ tự và thẻ, ghép câu bị ngắt qua hai cue', () => {
  const s = parseSrtOrVtt(
    '\uFEFF1\r\n00:00:01,000 --> 00:00:03,000\r\n<i>Hello there, my</i>\r\n\r\n2\r\n00:00:03,000 --> 00:00:05,000\r\nfriend. Tom &amp; I are here.\r\n',
  );
  assert.deepEqual(s.map((x) => x.text), ['Hello there, my friend.', 'Tom & I are here.']);
  assert.equal(s[0].i, 0);
  assert.equal(s[0].start, 1);
  assert.equal(s[1].end, 5);
  assert.deepEqual(s[1].words.map((w) => w.w), ['Tom', '&', 'I', 'are', 'here.']);
});

test('vtt: mốc không có giờ, bỏ header, NOTE và cài đặt vị trí', () => {
  const s = parseSrtOrVtt('WEBVTT\n\nNOTE ghi chú\n\nintro\n00:02.500 --> 00:04.000 align:start\n<v Ann>Good morning.\n');
  assert.deepEqual(s.map((x) => [x.start, x.end, x.text]), [[2.5, 4, 'Good morning.']]);
});

test('srt thiếu dòng trống giữa các cue; nội dung rác trả mảng rỗng', () => {
  const s = parseSrtOrVtt('1\n00:00:01,000 --> 00:00:02,000\nOne.\n2\n00:00:02,000 --> 00:00:03,000\nTwo.');
  assert.deepEqual(s.map((x) => x.text), ['One.', 'Two.']);
  assert.deepEqual(parseSrtOrVtt('không phải phụ đề'), []);
});

test('sentencesFromTimedChunks: chuyển đoạn ms từ Supadata, giải mã thực thể HTML và tách câu', () => {
  const s = sentencesFromTimedChunks([
    { text: 'It&#39;s hard\nto wake up.', offset: 1500, duration: 2500 },
    { text: 'Tom &amp; Jerry.', offset: 4200, duration: 1800 },
  ]);
  assert.deepEqual(s.map((x) => x.text), ["It's hard to wake up.", 'Tom & Jerry.']);
  assert.equal(s[0].start, 1.5);
  assert.equal(s[1].end, 6);
});
