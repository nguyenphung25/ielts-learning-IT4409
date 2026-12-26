export type TenseForm =
  | 'present-simple' | 'present-continuous' | 'past-simple' | 'past-continuous' | 'present-perfect'
  | 'present-perfect-continuous' | 'past-perfect' | 'future-will' | 'future-going-to';
export type VerbForm = TenseForm | 'past-perfect-continuous' | 'future-continuous' | 'future-perfect' | 'modal';
export type LessonId = 'present-simple' | 'continuous' | 'past-simple' | 'present-perfect' | 'future' | 'past-perfect';
export type SessionMode = 'mixed' | 'recognize' | 'speak' | 'type' | 'fix';
export type ProduceMode = 'speak' | 'type' | 'fix';

export interface TenseStats {
  understand: number | null;
  use: number | null;
  mastery: number;
  attempts: number;
}

export type TimelineMark =
  | { type: 'point'; at: number; label?: string; tone?: 'main' | 'other' }
  | { type: 'span'; from: number; to: number; label?: string; tone?: 'main' | 'other'; open?: 'left' | 'right' | 'both' }
  | { type: 'repeat'; from: number; to: number; label?: string }
  | { type: 'progress'; from: number; to: number; label?: string; tone?: 'main' | 'other' }
  | { type: 'link'; from: number; to: number; label?: string }
  | { type: 'ref'; at: number; label: string };

export interface TimelineSpec {
  now?: number;
  marks: TimelineMark[];
  caption?: string;
}

interface Example { en: string; vi: string }

export interface Lesson {
  id: LessonId;
  order: number;
  title: string;
  emoji: string;
  idea: string;
  summary: string;
  forms: TenseForm[];
  uses: { title: string; explain: string; timeline: TimelineSpec; examples: Example[]; form: TenseForm }[];
  shapes: { form: TenseForm; affirmative: string; negative: string; question: string }[];
  ccq: { sentence: string; question: string; answer: boolean; explain: string }[];
  contrasts: {
    a: Example & { form: TenseForm };
    b: Example & { form: TenseForm };
    question: string;
    answerA: string;
    answerB: string;
    explain: string;
  }[];
  vietnamese: { marker: string; english: string; note: string }[];
  traps: { wrong: string; right: string; why: string }[];
  signals: { words: string[]; note: string };
  chunks: Example[];
  pronunciation?: { title: string; items: { text: string; note: string }[] };
}

export interface LessonSummary extends Pick<Lesson, 'id' | 'order' | 'title' | 'emoji' | 'idea' | 'summary' | 'forms'> {
  counts: { meaning: number; ccq: number; listen: number; produce: number };
  stats: TenseStats;
}

export interface TensesOverview {
  lessons: LessonSummary[];
  forms: (TenseStats & { form: TenseForm; label: string })[];
  stats: TenseStats;
  totals: { writings: number; items: number; prompts: number };
}

export interface TensePrompt {
  id: string;
  lesson: LessonId | 'mixed';
  title: string;
  prompt: string;
  guide: string[];
  targets: TenseForm[];
  minSentences: number;
  model: string;
  ielts?: 'speaking' | 'task1' | 'task2';
}

export interface LessonDetail {
  lesson: Lesson;
  prompts: TensePrompt[];
  counts: LessonSummary['counts'];
  stats: TenseStats;
}

interface BaseItem {
  id: string;
  lesson: LessonId;
  form: TenseForm;
  level: 'A2' | 'B1' | 'B2';
  formLabel: string;
  task: 'recognize' | ProduceMode;
  explain: string;
}

export type RecognizeItem = BaseItem & (
  | { kind: 'meaning'; sentence: string; question?: string; options: string[]; answer: number }
  | { kind: 'ccq'; sentence: string; question: string; answer: boolean }
  | { kind: 'listen'; options: { text: string; form: TenseForm; meaning: string }[] }
);

export type ProduceItem = BaseItem & {
  kind: 'produce';
  cueType: 'translate' | 'situation';
  cue: string;
  answers: string[];
  wrongSentence?: string;
};

export type SessionItem = RecognizeItem | ProduceItem;

export interface CheckResult {
  correct: boolean;
  reason: 'ok' | 'wrong-form' | 'no-verb' | 'issue' | 'unchanged';
  used: VerbForm | null;
  usedLabel: string | null;
  usedText: string | null;
  paraphrase: boolean;
  acceptLabels: string[];
  issues: { type: string; text: string; hint: string; explain?: string; fix?: string }[];
  hint?: string;
  answer?: string;
  answers?: string[];
  explain?: string;
  xp: number;
}

export interface TenseAnalysis {
  sentences: {
    text: string;
    offset: number;
    verbs: { text: string; form: VerbForm; label: string; lemma: string; parts: [number, number][] }[];
    issues: { type: string; start: number; end: number; text: string; hint: string; explain: string; fix?: string }[];
  }[];
  counts: { form: VerbForm; label: string; count: number }[];
  issueCount: number;
}

export interface WritingResult {
  analysis: TenseAnalysis;
  targets: { form: TenseForm; label: string; used: boolean }[];
  sentenceCount: number;
  minSentences: number;
  enough: boolean;
  xp: number;
  model: string;
}

export interface TenseWriting {
  id: number;
  promptId: string;
  title: string;
  text: string;
  issueCount: number;
  createdAt: string;
}

/** { chỉ số câu: { chỉ số từ: thì } } */
export type VideoTenses = Record<number, Record<number, VerbForm>>;
