export interface Topic {
  slug: string;
  name: string;
  nameVi: string;
  icon: string;
  description: string;
  isCustom: boolean;
  wordCount: number;
  inNotebook: number;
}

export interface TopicWord {
  id: number;
  word: string;
  pos: string;
  ipa: string;
  meaningVi: string;
  example: string;
  exampleVi: string;
  inNotebook: boolean;
  seen: 'known' | 'unknown' | null;
}
