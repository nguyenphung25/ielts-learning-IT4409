import { readFileSync, writeFileSync } from 'node:fs';

interface LexiconEntry {
  word: string;
  pos?: string;
  ipa?: string;
  meaningVi?: string;
  examples?: { en: string; vi?: string }[];
  definitions?: { example?: string }[];
}

interface SourceTopic {
  slug: string;
  name: string;
  nameVi: string;
  icon: string;
  words: { word: string }[];
}

const slugs = ['education', 'environment', 'technology', 'health', 'work', 'travel', 'family', 'cities', 'food', 'media'];
const input = process.argv[2];
if (!input) throw new Error('Cách dùng: node backend/scripts/build-topics.ts <topics.json gốc> [tệp đầu ra]');

const source = JSON.parse(readFileSync(input, 'utf8').replace(/^\uFEFF/, '')) as {
  source?: string;
  lexicon: LexiconEntry[];
  topics: SourceTopic[];
};

const normalize = (word: string) => word.trim().toLowerCase();
const lexicon = new Map<string, LexiconEntry>();
for (const entry of source.lexicon) {
  const key = normalize(entry.word);
  if (key && entry.meaningVi?.trim() && !lexicon.has(key)) lexicon.set(key, entry);
}

const topics = slugs.map((slug, order) => {
  const topic = source.topics.find((item) => item.slug === slug);
  if (!topic) throw new Error(`Thiếu chủ đề ${slug} trong tệp gốc`);

  const keys = [...new Set(topic.words.map(({ word }) => normalize(word)))];
  const words = keys.flatMap((key) => {
    const entry = lexicon.get(key);
    if (!entry?.meaningVi) return [];
    const example = entry.examples?.find(({ en }) => en.trim());
    return [{
      word: key,
      pos: entry.pos ?? '',
      ipa: entry.ipa ?? '',
      meaningVi: entry.meaningVi.trim(),
      example: example?.en ?? entry.definitions?.find((definition) => definition.example)?.example ?? '',
      exampleVi: example?.vi ?? '',
    }];
  }).slice(0, 40);

  if (!words.length) throw new Error(`Chủ đề ${slug} chưa có từ có nghĩa tiếng Việt`);
  return { slug, name: topic.name, nameVi: topic.nameVi, icon: topic.icon, order, words };
});

const output = process.argv[3] ?? new URL('../data/topics.json', import.meta.url);
const dataset = { source: source.source ?? 'Wiktionary (CC BY-SA), Google Dịch', topics };
writeFileSync(output, JSON.stringify(dataset, null, 2) + '\n', 'utf8');
for (const topic of topics) console.log(`${topic.slug}: ${topic.words.length} từ`);
