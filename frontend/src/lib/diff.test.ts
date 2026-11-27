import assert from 'node:assert/strict';
import { test } from 'node:test';
import { diffWords } from './diff.ts';

test('bỏ qua hoa thường và dấu câu', () => {
  assert.equal(diffWords('Hello, world!', 'hello world').score, 1);
  assert.equal(diffWords('The constructor is public.', 'the constructor is public').score, 1);
});

test('từ thiếu không làm lệch những từ phía sau', () => {
  const result = diffWords('I like green tea', 'I like tea');
  assert.equal(result.score, 0.75);
  assert.deepEqual(result.tokens.slice(2), [{ word: 'green', state: 'missing' }, { word: 'tea', state: 'correct' }]);
});

test('từ sai lưu lại từ người học đã dùng', () => {
  const result = diffWords('I like green tea', 'I like grin tea');
  assert.deepEqual(result.tokens[2], { word: 'green', state: 'wrong', got: 'grin' });
});

test('dạng rút gọn và dấu nháy cong khớp cách viết đầy đủ', () => {
  const result = diffWords('I don’t know. We’ll see.', 'I do not know, we will see');
  assert.equal(result.score, 1);
  assert.equal(result.tokens.length, 5);
  assert.equal(diffWords('I do not know', "I don't know").score, 1);
});

test('bỏ qua từ thêm mà vẫn tìm đúng các từ gốc theo thứ tự', () => {
  const result = diffWords('I like green tea', 'well I really like green tea today');
  assert.equal(result.score, 1);
});

test('câu chỉ có dấu câu không tạo điểm NaN', () => {
  assert.deepEqual(diffWords('...', ''), { tokens: [], correct: 0, total: 0, score: 0 });
});
