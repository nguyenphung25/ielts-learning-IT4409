import { readFileSync, writeFileSync } from 'node:fs';

interface LexiconEntry {
  word: string;
  pos?: string;
  ipa?: string;
  ipaUs?: string;
  meaningVi?: string;
  examples?: { en: string; vi?: string }[];
}

interface SourceTopic {
  slug: string;
  name: string;
  nameVi: string;
  icon: string;
  words: { word: string }[];
}

interface Topic {
  slug: string;
  name: string;
  nameVi: string;
  icon: string;
  order: number;
  words: { word: string; pos: string; ipa: string; meaningVi: string; example: string; exampleVi: string }[];
}

// 10 chủ đề biên soạn tay: giữ nguyên để không đổi ID từ và tiến độ học.
const curatedSlugs = ['education', 'environment', 'technology', 'health', 'work', 'travel', 'family', 'cities', 'food', 'media'];
const WORDS_PER_TOPIC = 40;

const input = process.argv[2];
if (!input) throw new Error('Cách dùng: node backend/scripts/build-topics.ts <topics.json gốc> [tệp đầu ra]');

const readJson = (path: string | URL) => JSON.parse(readFileSync(path, 'utf8').replace(/^﻿/, ''));
const dataFile = new URL('../data/topics.json', import.meta.url);
const current = readJson(dataFile) as { topics: Topic[] };
const source = readJson(input) as { lexicon: LexiconEntry[]; topics: SourceTopic[] };

const normalize = (word: string) => word.trim().toLowerCase();
const lexicon = new Map<string, LexiconEntry>();
for (const entry of source.lexicon) {
  const key = normalize(entry.word);
  if (key && !lexicon.has(key)) lexicon.set(key, entry);
}

function cleanIpa(entry: LexiconEntry) {
  const raw = (entry.ipaUs || entry.ipa || '')
    .replace(/^[/[]+|[/\]]+$/g, '')
    .replaceAll('(ɹ)', 'ɹ')
    .replaceAll('.', '')
    .replace(/(^| )(æɪ|eɪ)(?= )/g, '$1ə');
  return raw ? `/${raw}/` : '';
}

/** Ưu tiên câu ngắn, gọn và có chứa từ đang học. */
function pickExample(word: string, entry: LexiconEntry) {
  const stem = word.split(' ')[0].slice(0, 5);
  const score = ({ en }: { en: string }) =>
    (en.toLowerCase().includes(stem) ? 0 : 1000)
    + (/[[\]()]| - |;/.test(en) ? 500 : 0)
    + (en.split(' ').length < 4 ? 200 : 0)
    + Math.abs(en.length - 60);
  return (entry.examples ?? []).filter(({ en, vi }) => en.trim() && vi?.trim()).sort((a, b) => score(a) - score(b))[0];
}

const sentence = (text: string) => {
  const trimmed = text.trim();
  return /[.!?…'"’”]$/.test(trimmed) ? trimmed : `${trimmed}.`;
};

function buildTopic(topic: SourceTopic, order: number): Topic {
  const keys = [...new Set(topic.words.map(({ word }) => normalize(word)))];
  const words = keys.flatMap((key) => {
    const entry = lexicon.get(key);
    if (!entry?.meaningVi?.trim()) return [];
    const ipa = cleanIpa(entry);
    const example = pickExample(key, entry);
    if (!ipa || !example?.vi) return [];
    return [{
      word: key,
      pos: entry.pos ?? '',
      ipa,
      meaningVi: entry.meaningVi.trim(),
      example: sentence(example.en),
      exampleVi: sentence(example.vi),
    }];
  }).slice(0, WORDS_PER_TOPIC);

  if (!words.length) throw new Error(`Chủ đề ${topic.slug} chưa có từ có nghĩa tiếng Việt`);
  return { slug: topic.slug, name: topic.name, nameVi: topic.nameVi, icon: topic.icon, order, words };
}

const curated = curatedSlugs.map((slug) => {
  const topic = current.topics.find((item) => item.slug === slug);
  if (!topic) throw new Error(`Thiếu chủ đề ${slug} trong data/topics.json`);
  return topic;
});
const extra = source.topics
  .filter((topic) => !curatedSlugs.includes(topic.slug))
  .map((topic, index) => buildTopic(topic, curated.length + index));
const topics = [...curated, ...extra];
if (new Set(topics.map((topic) => topic.slug)).size !== topics.length) throw new Error('Slug chủ đề bị trùng');

const description = 'Bộ từ biên soạn cho IELTS Learn. 10 chủ đề đầu: IPA Anh–Mỹ chuyển từ CMUdict (https://github.com/cmusphinx/cmudict). '
  + 'Các chủ đề còn lại: IPA và ví dụ từ Wiktionary (CC BY-SA) qua Free Dictionary API, nghĩa và câu dịch có dùng Google Dịch. Xem topics-LICENSE.txt.';

// Mỗi từ một dòng để tệp gọn và dễ xem diff.
const body = topics.map((topic) => [
  '    {',
  ...(['slug', 'name', 'nameVi', 'icon', 'order'] as const).map((key) => `      ${JSON.stringify(key)}: ${JSON.stringify(topic[key])},`),
  '      "words": [',
  topic.words.map((word) => `        ${JSON.stringify(word)}`).join(',\n'),
  '      ]',
  '    }',
].join('\n')).join(',\n');

const output = process.argv[3] ?? dataFile;
writeFileSync(output, `{\n  "source": ${JSON.stringify(description)},\n  "topics": [\n${body}\n  ]\n}\n`, 'utf8');
for (const topic of topics) console.log(`${topic.slug}: ${topic.words.length} từ`);
