export interface TopicWord {
  word: string;
  meaningVi: string;
  ipa?: string;
  audio?: string;
  example: string;
}

export interface Topic {
  slug: string;
  title: string;
  words: TopicWord[];
}

const topics: Topic[] = [
  {
    slug: 'environment',
    title: 'Môi trường',
    words: [
      { word: 'biodiversity', meaningVi: 'đa dạng sinh học', ipa: '/ˌbaɪəʊdaɪˈvɜːsəti/', example: 'Biodiversity is essential for a healthy ecosystem.' },
      { word: 'conservation', meaningVi: 'sự bảo tồn', ipa: '/ˌkɒnsəˈveɪʃən/', example: 'Wildlife conservation requires international cooperation.' },
      { word: 'emissions', meaningVi: 'khí thải', ipa: '/ɪˈmɪʃənz/', example: 'The new policy aims to reduce carbon emissions.' },
      { word: 'habitat', meaningVi: 'môi trường sống', ipa: '/ˈhæbɪtæt/', example: 'The forest provides a natural habitat for many species.' },
      { word: 'renewable', meaningVi: 'có thể tái tạo', ipa: '/rɪˈnjuːəbl/', example: 'Solar power is a renewable source of energy.' },
      { word: 'sustainable', meaningVi: 'bền vững', ipa: '/səˈsteɪnəbl/', example: 'Cities need sustainable transport systems.' },
    ],
  },
];

export function listTopics(): Array<Pick<Topic, 'slug' | 'title'>> {
  return topics.map(({ slug, title }) => ({ slug, title }));
}

export function getTopicWords(slug: string): TopicWord[] {
  return topics.find((topic) => topic.slug === slug)?.words ?? [];
}
