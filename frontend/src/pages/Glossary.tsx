import { useState } from 'react';

interface Entry {
  term: string;
  short: string;
  long?: string;
  example?: string;
}

const GROUPS: { title: string; entries: Entry[] }[] = [
  {
    title: 'Ghi nhớ và ôn tập',
    entries: [
      {
        term: 'Spaced Repetition (lặp lại ngắt quãng)',
        short: 'Ôn lại một từ với khoảng cách tăng dần, đúng lúc bạn sắp quên nó.',
        long: 'Trí nhớ phai dần theo thời gian. Ôn đúng lúc sắp quên giúp lần sau nhớ lâu hơn, nhờ đó ôn ít lần hơn mà vẫn chắc.',
        example: 'Ôn xong từ “decision” hôm nay, vài ngày sau hệ thống mới hỏi lại.',
      },
      {
        term: 'FSRS',
        short: 'Thuật toán tính ngày ôn tiếp theo cho từng thẻ dựa trên việc bạn nhớ nó tốt đến đâu.',
        long: 'FSRS (Free Spaced Repetition Scheduler) cũng được Anki sử dụng. Sau mỗi lần bạn chấm Quên / Khó / Nhớ / Dễ, thuật toán cập nhật độ ổn định và độ khó của thẻ rồi hẹn lần ôn sau. Nền tảng đặt mục tiêu nhớ được 90%.',
      },
      {
        term: 'Retrievability (khả năng nhớ lại)',
        short: 'Xác suất bạn còn nhớ được thẻ ngay lúc này. Càng thấp càng cần ôn.',
        long: 'Con số này giảm dần theo thời gian kể từ lần ôn gần nhất. FSRS hẹn lịch sao cho bạn ôn khi nó xuống gần mức mục tiêu.',
      },
      {
        term: 'Stability và Difficulty (độ ổn định và độ khó)',
        short: 'Hai chỉ số FSRS lưu cho từng thẻ để tính lịch ôn.',
        long: 'Độ ổn định là số ngày để khả năng nhớ giảm từ 100% xuống 90%: càng cao, khoảng cách ôn càng dài. Độ khó (từ 1 đến 10) cho biết thẻ khó đến mức nào với riêng bạn: càng khó, độ ổn định tăng càng chậm.',
      },
      {
        term: 'Active Recall (chủ động nhớ lại)',
        short: 'Cố tự nhớ ra đáp án trước khi xem, hiệu quả hơn nhiều so với đọc lại.',
        long: 'Mỗi lần não phải “lục lại” một từ, đường dẫn tới từ đó được củng cố. Vì vậy hãy nghĩ hoặc nói đáp án trước khi lật thẻ.',
      },
      {
        term: 'Cloze (điền chỗ trống)',
        short: 'Câu bị che một từ hoặc cụm từ, bạn phải tự điền phần còn thiếu.',
        long: 'Đây là một dạng chủ động nhớ lại có ngữ cảnh, giúp bạn nhớ cả cách dùng từ trong câu.',
        example: 'She made a ____ to study abroad. → decision',
      },
    ],
  },
  {
    title: 'Nghe và phát âm',
    entries: [
      {
        term: 'Shadowing (nói đuổi)',
        short: 'Nghe một câu rồi nhại lại ngay, bắt chước cả nhịp điệu và ngữ điệu.',
        long: 'Luyện phát âm, nối âm, trọng âm và giúp tai quen với tốc độ nói thật.',
      },
      {
        term: 'Dictation (chép chính tả)',
        short: 'Nghe câu và gõ lại từng chữ để rèn khả năng nghe chi tiết.',
        long: 'Rất hữu ích để phát hiện những âm bạn hay nghe nhầm hoặc bỏ sót, như âm cuối -s, -ed.',
      },
      {
        term: 'LCS diff (so khớp chuỗi con chung dài nhất)',
        short: 'Cách so câu bạn nói hoặc gõ với câu gốc để đánh dấu từ đúng, sai, thiếu.',
        long: 'LCS (Longest Common Subsequence) tìm dãy từ dài nhất xuất hiện theo đúng thứ tự ở cả hai câu. Nhờ vậy bỏ sót một từ không làm mọi từ phía sau bị tính sai.',
        example: 'Câu gốc “I want to go home”, bạn gõ “I want go home” → chỉ thiếu “to”.',
      },
      {
        term: 'IPA (bảng phiên âm quốc tế)',
        short: 'Bộ ký hiệu ghi cách phát âm; dấu ˈ đứng trước âm tiết được nhấn.',
        example: 'decision /dɪˈsɪʒ.ən/: nhấn vào âm tiết thứ hai.',
      },
    ],
  },
  {
    title: 'Trình độ và luyện nói',
    entries: [
      {
        term: 'NGSL',
        short: 'New General Service List: khoảng 2.800 từ thông dụng nhất tiếng Anh.',
        long: 'Nhóm từ này chiếm khoảng 90% văn bản thông thường, nên học trước sẽ mang lại hiệu quả cao nhất.',
      },
      {
        term: 'CEFR (A1–C2)',
        short: 'Khung tham chiếu châu Âu: A1–A2 cơ bản, B1–B2 trung cấp, C1–C2 thành thạo.',
        long: 'Quy đổi gần đúng với IELTS: B1 ≈ 4.0–5.0, B2 ≈ 5.5–6.5, C1 ≈ 7.0–8.0, C2 ≈ 8.5–9.0. Chỉ mang tính tham khảo.',
      },
      {
        term: 'Kỹ thuật 4/3/2 (luyện nói trôi chảy)',
        short: 'Nói cùng một đề ba lần với thời gian giảm dần: 4 phút, 3 phút, rồi 2 phút.',
        long: 'Nội dung đã quen nên ở các lượt sau bạn không phải nghĩ “nói gì” mà tập trung nói nhanh và liền mạch hơn. Kỹ thuật này do Maurice (1983) đề xuất và được Paul Nation (1989) nghiên cứu.',
      },
    ],
  },
];

// Bỏ dấu tiếng Việt để tìm được cả khi gõ không dấu
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();

export default function Glossary() {
  const [query, setQuery] = useState('');
  const needle = fold(query.trim());
  const groups = GROUPS
    .map((group) => ({
      ...group,
      entries: group.entries.filter((e) => fold(`${e.term} ${e.short} ${e.long ?? ''} ${e.example ?? ''}`).includes(needle)),
    }))
    .filter((group) => group.entries.length);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-black tracking-tight">Giải thích thuật ngữ</h1>
        <p className="muted mt-1">Những khái niệm thường gặp khi học tiếng Anh trên nền tảng.</p>
      </header>
      <input type="search" className="input" value={query} onChange={(e) => setQuery(e.target.value)}
        placeholder="Tìm thuật ngữ, ví dụ: FSRS, nói đuổi..." aria-label="Tìm thuật ngữ" />
      {!groups.length && <p role="status" className="muted">Không tìm thấy thuật ngữ phù hợp.</p>}
      {groups.map((group) => (
        <section key={group.title} className="space-y-3">
          <h2 className="text-lg font-extrabold">{group.title}</h2>
          <dl className="grid gap-3 md:grid-cols-2">
            {group.entries.map((e) => (
              <div key={e.term} className="card border-line">
                <dt className="font-extrabold text-brand-700 dark:text-brand-300">{e.term}</dt>
                <dd className="mt-1 font-bold">{e.short}</dd>
                {e.long && <dd className="muted mt-2 text-sm">{e.long}</dd>}
                {e.example && <dd className="muted mt-2 text-sm italic">Ví dụ: {e.example}</dd>}
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
