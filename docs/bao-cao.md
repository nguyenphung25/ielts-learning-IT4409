# IELTS Learn

## 1. Giới thiệu, mục tiêu và phạm vi

IELTS Learn là bài tập lớn môn Công nghệ Web IT4409. Ứng dụng giúp người học tiếp xúc với tiếng Anh trong ngữ cảnh video, ghi lại từ mới và quay lại ôn vào thời điểm phù hợp. Phạm vi của bài tập gồm tài khoản, video YouTube có phụ đề, tra và lưu từ, ôn tập FSRS, bộ từ theo chủ đề, shadowing và chép chính tả.

Phần Người 5 đã có bộ 400 mục từ chia đều thành 10 chủ đề, giao diện xem danh sách và lướt thẻ, hai bảng luyện theo câu phụ đề và API ghi XP. Bộ từ tự tạo thuộc phạm vi mở rộng.

## 2. Kiến trúc, Git và CI

_Người 1 xác nhận cấu hình triển khai và bổ sung kết quả CI sau khi có ứng dụng ghép nhóm._

Kiến trúc dự kiến dùng React, Vite, Tailwind CSS và TanStack Query cho giao diện. Trình duyệt gửi yêu cầu tới Express qua `/api`, dùng Node.js 24 và PostgreSQL (`pg` trên production, PGlite nhúng khi dev/test). Các nguồn bên ngoài gồm YouTube, từ điển và dịch. Repo tổ chức theo nhánh tính năng, duyệt qua PR rồi merge vào `main`.

## 3. Thiết kế cơ sở dữ liệu

_Người 3 bổ sung bảng sổ từ và các trường lưu ngữ cảnh._

- Một bản ghi `topics` chứa nhiều bản ghi `topic_words`. Cặp `topic_id` và `word` là duy nhất.
- Bảng `topic_seen` liên kết `users` và `topic_words`, lưu lựa chọn đã biết hoặc chưa biết của từng người.
- Nạp bộ từ bằng `ON CONFLICT DO UPDATE` trong một giao dịch PostgreSQL. ID ổn định qua các lần nạp lại, nên tiến độ gắn với từ cũ được giữ.
- Thêm từ chủ đề gọi `saveWord` của sổ từ với `source: 'topic'`. Danh sách và chi tiết đọc trạng thái đã lưu của người đang đăng nhập.

Nghĩa tiếng Việt và câu ví dụ được biên soạn cho IELTS Learn. Phiên âm Anh–Mỹ chuyển từ CMUdict và được bổ sung ở một số mục. Script `backend/scripts/build-topics.ts` có thể rút gọn 10 chủ đề từ tệp nguồn có `topics` và `lexicon` khi nhóm có tệp gốc. [CMUdict](https://github.com/cmusphinx/cmudict/blob/master/LICENSE) · [Thông báo giấy phép trong repo](../backend/data/topics-LICENSE.txt)

## 4. Video và phụ đề YouTube

_Người 2 bổ sung ảnh trang xem hoàn chỉnh và kết quả thử video thật._

Nhánh `feat/transcript` có tìm kiếm video có phụ đề, ưu tiên phụ đề tiếng Anh do người làm và dùng phụ đề tự động khi cần. Dữ liệu JSON3 được tách thành các câu có mốc bắt đầu và kết thúc rồi lưu vào PostgreSQL. Trang xem dùng mốc này để phát đoạn tương ứng với câu đang luyện.

## 5. Ôn tập FSRS và luyện tập

_Người 4 bổ sung cách tính lịch, dữ liệu từng thẻ và cách chọn câu hỏi của các chế độ luyện tập._

Luồng dự kiến lấy từ đã lưu trong sổ để ôn bằng FSRS. Khi mở `/practice?topic=<slug>`, phần luyện tập có thể gọi `getTopicWords(slug)` để lấy từ, nghĩa tiếng Việt, IPA và ví dụ.

## 6. Shadowing và chép chính tả

Shadowing phát một đoạn video để người học nghe rồi nói lại. Web Speech API chuyển giọng nói thành văn bản, còn MediaRecorder tạo bản ghi cục bộ để nghe lại. Giao diện báo lỗi khi quyền micro bị từ chối và trả micro khi người học đổi câu hoặc rời bảng.

Chép chính tả ẩn câu gốc cho đến khi người học kiểm tra, hỗ trợ phát ở tốc độ 1× hoặc 0,75× và dùng Enter để kiểm tra rồi sang câu tiếp. Khi rời câu đang nghe chậm, bảng đặt lại tốc độ về 1×.

Hai bảng dùng cùng bộ so khớp. Thuật toán chuẩn hóa chữ hoa, dấu câu và dạng rút gọn thông dụng rồi tính dãy con chung dài nhất (LCS). Với `n` từ tham chiếu và `m` từ đầu vào sau chuẩn hóa, bảng quy hoạch động mất thời gian và bộ nhớ `O(n × m)`. Điểm là tỷ lệ đơn vị đúng trong câu tham chiếu. Giao diện đánh dấu từ đúng, sai và thiếu. Shadowing dựa vào văn bản máy nhận dạng, nên điểm có thể thay đổi theo chất lượng âm thanh và nhận dạng.

## 7. Đăng nhập và triển khai

_Người 1 bổ sung luồng đăng nhập, cấu hình cookie, Docker Compose, HTTPS và URL triển khai._

Điểm tích hợp backend, sau khi ghép nền tảng và sổ từ:

```ts
// Đăng ký migration topics cùng các migration của ứng dụng trước khi khởi động API.
configureTopics({ all, get, run, tx }, saveWord);
seedTopics();
api.use(createTopicsRouter(uid));
api.use(createSpeakingRouter({ uid, addXp, XP }));
```

Gắn các router dưới `/api` sau middleware tài khoản. Đưa `backend/data/topics.json` và thông báo giấy phép vào image khi triển khai. Cấu hình frontend hai đường dẫn `/topics` và `/topics/:slug` với `Topics` và `TopicDetail` trong ứng dụng có `QueryClientProvider`.

Người 2 import hai bảng từ `frontend/src/components/practice-video`. Mỗi bảng nhận `videoId`, `sentence` và `player`. Chép chính tả nhận thêm `onNext` để trang xem chuyển câu.

## 8. Kiểm thử

Kiểm thử Node.js gồm bốn ca PostgreSQL (PGlite in-memory) về nạp lại, lưu sổ, đánh dấu và hợp đồng từ vựng, cùng sáu ca so khớp câu. Chạy tại gốc repo với Node.js 24:

```sh
node --test backend/src/services/topics.test.ts frontend/src/lib/diff.test.ts
```

Một bản dựng thử tại localhost đã dùng Express, PGlite (PostgreSQL trong bộ nhớ), React và Edge headless để kiểm tra API, lướt thẻ, thao tác bàn phím, vuốt, ô nhập chính tả, ngưỡng XP và bố cục rộng 390 px. Ca Shadowing dùng nhận dạng và đầu vào micro giả lập. Tích hợp với trang xem YouTube, tài khoản, Trang chủ và sổ từ thật cần được kiểm tra trên bản ghép của nhóm.

## 9. Hạn chế và hướng phát triển

Khả năng nhận dạng tiếng nói phụ thuộc trình duyệt và dịch vụ nhận dạng. Cần kiểm tra chất lượng âm thanh với micro thật, tại localhost và trên HTTPS với Chrome Android. Cần ghi nhận kết quả riêng trên Safari iOS. Hướng mở rộng sau khi ổn định luồng chính là bộ từ cá nhân và đối chiếu phát âm theo âm vị.
