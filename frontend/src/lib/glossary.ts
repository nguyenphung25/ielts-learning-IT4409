/**
 * Giải thích các thuật ngữ khó trong app bằng tiếng Việt dễ hiểu.
 * Dùng cho thẻ giải thích (component Term) và trang /glossary.
 */
export type GlossaryCategory = 'memory' | 'listening' | 'vocab' | 'speaking' | 'level';

export interface GlossaryEntry {
  key: string;
  term: string;
  category: GlossaryCategory;
  /** Một câu ngắn hiện ngay trong thẻ giải thích */
  short: string;
  /** Giải thích đầy đủ hơn */
  long?: string;
  example?: string;
}

export const CATEGORY_LABEL: Record<GlossaryCategory, { label: string; emoji: string }> = {
  memory: { label: 'Ghi nhớ & ôn tập', emoji: '🧠' },
  listening: { label: 'Nghe & phát âm', emoji: '🎧' },
  vocab: { label: 'Từ vựng & cách dùng từ', emoji: '📚' },
  speaking: { label: 'Luyện nói', emoji: '🎙️' },
  level: { label: 'Trình độ & độ khó', emoji: '📊' },
};

const entries: GlossaryEntry[] = [
  {
    key: 'srs',
    term: 'Lặp lại ngắt quãng (SRS)',
    category: 'memory',
    short: 'Ôn lại một từ với khoảng cách tăng dần, đúng lúc bạn sắp quên nó.',
    long: 'Trí nhớ phai dần theo thời gian (đường cong quên). Nếu ôn đúng lúc sắp quên, lần sau bạn sẽ nhớ lâu hơn: 10 phút → 1 ngày → 3 ngày → 1 tuần → 1 tháng… Nhờ vậy bạn ôn ít lần hơn mà vẫn nhớ chắc.',
    example: 'Từ “decision” hôm nay ôn xong, app hẹn 3 ngày sau mới hỏi lại.',
  },
  {
    key: 'fsrs',
    term: 'FSRS',
    category: 'memory',
    short: 'Thuật toán tính ngày ôn tiếp theo cho từng thẻ, dựa trên việc bạn nhớ nó tốt đến đâu.',
    long: 'FSRS (Free Spaced Repetition Scheduler) là thuật toán lặp lại ngắt quãng thế hệ mới, cũng được Anki sử dụng. Mỗi lần bạn chấm Quên / Khó / Nhớ / Dễ, nó ước lượng độ “bền” trí nhớ của thẻ rồi hẹn lần ôn tiếp theo đúng lúc bạn sắp quên.',
  },
  {
    key: 'ratings',
    term: 'Quên / Khó / Nhớ / Dễ',
    category: 'memory',
    short: 'Bốn mức tự chấm sau khi lật thẻ — hãy chấm thật lòng để lịch ôn chính xác.',
    long: 'Quên: không nhớ ra → ôn lại ngay trong buổi. Khó: nhớ ra nhưng rất vất vả → hẹn sớm. Nhớ: nhớ được bình thường → hẹn theo lịch. Dễ: nhớ ngay lập tức → hẹn xa hơn. Thời gian dưới mỗi nút là lúc thẻ quay lại.',
  },
  {
    key: 'retrievability',
    term: 'Còn nhớ ~%',
    category: 'memory',
    short: 'Ước tính khả năng bạn còn nhớ thẻ này ngay lúc này. Càng thấp càng cần ôn gấp.',
    long: 'Con số do FSRS tính từ lịch sử ôn của thẻ. Khi nó tụt xuống dưới tỉ lệ nhớ mong muốn, thẻ “đến hạn” — app sẽ đưa thẻ đó vào phần Ôn tập hoặc hộp Khởi động.',
  },
  {
    key: 'active-recall',
    term: 'Tự nhớ lại (retrieval practice)',
    category: 'memory',
    short: 'Cố tự nhớ ra câu trả lời trước khi xem đáp án — hiệu quả hơn hẳn đọc lại.',
    long: 'Mỗi lần não phải “lục lại” một từ, đường dẫn tới từ đó được củng cố. Vì vậy app luôn che đáp án, bắt bạn nghĩ hoặc nói trước rồi mới cho xem.',
  },
  {
    key: 'streak',
    term: 'Chuỗi ngày học',
    category: 'memory',
    short: 'Số ngày liên tiếp bạn có học. Bỏ một ngày là chuỗi bắt đầu lại từ đầu.',
  },
  {
    key: 'xp',
    term: 'XP (điểm kinh nghiệm)',
    category: 'memory',
    short: 'Điểm cộng cho mỗi hoạt động học, dùng để tính cấp độ và mục tiêu mỗi ngày.',
  },
  {
    key: 'shadowing',
    term: 'Shadowing (nói đuổi)',
    category: 'listening',
    short: 'Nghe một câu của người bản xứ rồi nhại lại ngay, bắt chước cả nhịp và ngữ điệu.',
    long: 'Như “cái bóng” bám theo người nói. Shadowing luyện phát âm, nối âm, trọng âm và giúp tai quen tốc độ nói thật. App nhận giọng nói của bạn và tô màu từ đúng/sai.',
  },
  {
    key: 'dictation',
    term: 'Chép chính tả (dictation)',
    category: 'listening',
    short: 'Nghe câu và gõ lại từng chữ — rèn nghe chi tiết từng âm.',
    long: 'App so câu bạn gõ với câu gốc: chữ đúng màu xanh, sai màu đỏ, thiếu thì gạch ngang. Rất tốt để phát hiện những âm bạn hay nghe nhầm.',
  },
  {
    key: 'lcs',
    term: 'LCS diff',
    category: 'listening',
    short: 'Cách so câu bạn nói hoặc gõ với câu gốc để đánh dấu từ đúng, sai, thiếu.',
    long: 'LCS (Longest Common Subsequence) tìm dãy từ dài nhất xuất hiện đúng thứ tự ở cả hai câu, nên bỏ sót một từ không làm mọi từ phía sau bị tính sai.',
    example: 'Câu gốc “I want to go home”, bạn gõ “I want go home” → chỉ thiếu “to”.',
  },
  {
    key: 'transcript',
    term: 'Phụ đề / transcript',
    category: 'listening',
    short: 'Toàn bộ lời thoại của video, chia theo câu và có mốc thời gian.',
  },
  {
    key: 'ipa',
    term: 'IPA (phiên âm quốc tế)',
    category: 'listening',
    short: 'Bộ ký hiệu ghi cách phát âm một từ; dấu ˈ đứng trước âm tiết được nhấn.',
    example: 'decision /dɪˈsɪʒ.ən/ — nhấn vào âm “si”.',
  },
  {
    key: 'collocation',
    term: 'Collocation (cụm từ hay đi cùng)',
    category: 'vocab',
    short: 'Những từ người bản xứ hay dùng chung với nhau theo thói quen.',
    long: 'Dịch từng chữ từ tiếng Việt dễ ra cụm nghe “lạ tai”. Học theo collocation giúp nói tự nhiên hơn.',
    example: 'make a decision (không nói do a decision), heavy rain (không nói strong rain).',
  },
  {
    key: 'cloze',
    term: 'Điền chỗ trống (cloze)',
    category: 'vocab',
    short: 'Câu bị che một từ hoặc cụm, bạn phải tự điền hoặc nói ra phần bị che.',
  },
  {
    key: 'fluency432',
    term: 'Bài 4/3/2',
    category: 'speaking',
    short: 'Nói cùng một đề 3 lần với thời gian giảm dần: 4 phút → 3 phút → 2 phút.',
    long: 'Vì nội dung đã quen, lần sau bạn không phải nghĩ “nói gì” mà tập trung nói nhanh và liền mạch hơn. Đây là kỹ thuật luyện trôi chảy của Maurice (1983) và Paul Nation (1989).',
  },
  {
    key: 'wpm',
    term: 'Từ/phút (tốc độ nói)',
    category: 'speaking',
    short: 'Số từ bạn nói được trong một phút.',
    long: 'Người bản xứ nói chuyện thường khoảng 120–160 từ/phút. Trong bài 4/3/2, chỉ số này nên tăng dần qua các lượt.',
  },
  {
    key: 'long_pause',
    term: 'Ngừng dài',
    category: 'speaking',
    short: 'Những lần im lặng từ 1 giây trở lên giữa lúc nói — thường là lúc đang bí từ hoặc bí ý.',
  },
  {
    key: 'filler',
    term: 'Từ đệm',
    category: 'speaking',
    short: 'Những từ “lấp chỗ trống” khi đang nghĩ: um, uh, you know, I mean, kind of…',
    long: 'Dùng thỉnh thoảng thì tự nhiên, dùng quá nhiều thì nghe ngập ngừng. Lưu ý: nhận dạng giọng nói của trình duyệt hay bỏ sót “um/uh”, nên số đếm thường thấp hơn thực tế.',
  },
  {
    key: 'speech_recognition',
    term: 'Nhận dạng giọng nói',
    category: 'speaking',
    short: 'Trình duyệt nghe micro và chuyển lời bạn nói thành chữ để app chấm.',
    long: 'Chạy tốt nhất trên Chrome hoặc Edge và cần kết nối mạng. App chỉ kiểm tra những gì chắc chắn (có nói đúng cụm/từ hay không, nhắc lại đúng bao nhiêu % từ), không chấm điểm ngữ pháp.',
  },
  {
    key: 'cefr',
    term: 'Cấp độ CEFR (A1–C2)',
    category: 'level',
    short: 'Khung trình độ ngoại ngữ châu Âu: A1–A2 cơ bản, B1–B2 trung cấp, C1–C2 thành thạo.',
    long: 'Trong app, cấp độ của mỗi từ được ước lượng từ độ phổ biến của nó: từ càng hay gặp thì cấp càng thấp. Chỉ mang tính tham khảo.',
  },
  {
    key: 'ielts_band',
    term: 'Band IELTS',
    category: 'level',
    short: 'Thang điểm IELTS từ 0 đến 9.',
    long: 'Tương ứng gần đúng: B1 ≈ band 4–5, B2 ≈ band 5.5–6.5, C1 ≈ band 7–8, C2 ≈ band 8.5–9.',
  },
  {
    key: 'ngsl',
    term: 'NGSL',
    category: 'level',
    short: 'Danh sách khoảng 2.800 từ thông dụng nhất, chiếm khoảng 90% văn bản tiếng Anh thông thường.',
    long: 'New General Service List. Học nhóm từ này trước mang lại hiệu quả cao nhất.',
  },
];

export const GLOSSARY: Record<string, GlossaryEntry> = Object.fromEntries(entries.map((e) => [e.key, e]));
export const GLOSSARY_LIST = entries;
