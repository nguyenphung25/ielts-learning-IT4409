/** Thẻ đề IELTS Speaking Part 2 cho bài luyện 4/3/2 */
export interface FluencyTopic {
  id: string;
  title: string;
  titleVi: string;
  category: 'people' | 'places' | 'objects' | 'events' | 'experiences';
  prompt: string;
  bullets: string[];
  usefulPhrases: string[];
}

const card = (
  id: string, category: FluencyTopic['category'], title: string, titleVi: string,
  bullets: string[], usefulPhrases: string[],
): FluencyTopic => ({ id, category, title, titleVi, prompt: `${title}. You should say:`, bullets, usefulPhrases });

export const FLUENCY_TOPICS: FluencyTopic[] = [
  card('person-influence', 'people', 'Describe a person who has influenced you', 'Một người có ảnh hưởng đến bạn',
    ['who this person is', 'how you know them', 'what they did', 'and explain why their influence matters to you'],
    ['The person who comes to mind is…', 'What I admire most about them is…', 'Thanks to them, I…']),
  card('person-teacher', 'people', 'Describe a teacher you remember well', 'Một giáo viên bạn nhớ rõ',
    ['who the teacher was', 'what subject they taught', 'what their lessons were like', 'and explain why you still remember them'],
    ['Back when I was in high school…', 'What set them apart was…', 'I can still remember the time when…']),
  card('place-relax', 'places', 'Describe a place where you like to relax', 'Một nơi bạn thích đến thư giãn',
    ['where it is', 'how often you go there', 'what you do there', 'and explain why it helps you relax'],
    ['It is tucked away in…', 'Whenever I feel stressed out, I…', 'It helps me take my mind off…']),
  card('place-visit', 'places', 'Describe a place you would like to visit', 'Một nơi bạn muốn đến thăm',
    ['where it is', 'how you learned about it', 'what you would do there', 'and explain why you want to go'],
    ['It has been on my bucket list for…', 'I first came across it when…', 'If I ever get the chance, I would…']),
  card('object-tech', 'objects', 'Describe a piece of technology you use every day', 'Một thiết bị công nghệ bạn dùng hằng ngày',
    ['what it is', 'how long you have had it', 'what you use it for', 'and explain how life would be without it'],
    ['I could hardly live without…', 'It comes in handy when…', 'The best thing about it is…']),
  card('object-book', 'objects', 'Describe a book or film that taught you something', 'Một cuốn sách hoặc bộ phim dạy bạn điều gì đó',
    ['what it was', 'when you read or watched it', 'what it was about', 'and explain what you learned from it'],
    ['The story revolves around…', 'What struck me most was…', 'It made me realise that…']),
  card('object-gift', 'objects', 'Describe a gift that was special to you', 'Một món quà đặc biệt với bạn',
    ['what the gift was', 'who gave it to you', 'when you received it', 'and explain why it was special'],
    ['It was given to me on the occasion of…', 'It means a lot to me because…', 'Every time I look at it, I…']),
  card('event-celebration', 'events', 'Describe a celebration you enjoyed', 'Một dịp ăn mừng bạn thích',
    ['what was celebrated', 'where it took place', 'who was there', 'and explain why you enjoyed it'],
    ['We got together to celebrate…', 'The atmosphere was…', 'The highlight of the day was…']),
  card('event-news', 'events', 'Describe a piece of news that surprised you', 'Một tin tức khiến bạn bất ngờ',
    ['what the news was', 'how you heard it', 'how people reacted', 'and explain why it surprised you'],
    ['Out of the blue, I heard that…', 'At first I could not believe…', 'It turned out that…']),
  card('exp-skill', 'experiences', 'Describe a skill that took you a long time to learn', 'Một kỹ năng bạn mất nhiều thời gian để học',
    ['what the skill is', 'when you started learning it', 'why it took so long', 'and explain how you feel about it now'],
    ['I took up… when I was…', 'It was far from easy because…', 'Little by little, I got the hang of it.']),
  card('exp-help', 'experiences', 'Describe a time you helped someone', 'Một lần bạn giúp đỡ ai đó',
    ['who you helped', 'what the problem was', 'how you helped', 'and explain how you felt afterwards'],
    ['I happened to notice that…', 'So I offered to…', 'Looking back, I feel…']),
  card('exp-challenge', 'experiences', 'Describe a challenge you are proud of overcoming', 'Một thử thách bạn tự hào đã vượt qua',
    ['what the challenge was', 'why it was difficult', 'how you dealt with it', 'and explain why you are proud of it'],
    ['The toughest part was…', 'Instead of giving up, I…', 'It taught me the importance of…']),
];
