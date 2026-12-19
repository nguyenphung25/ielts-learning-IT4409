# Thuật toán ôn tập và sinh câu hỏi

## Lặp lại ngắt quãng và FSRS

Lặp lại ngắt quãng đưa một nội dung trở lại vào thời điểm người học sắp quên, thay vì lặp lại đều đặn trong một buổi. Ý tưởng này phù hợp với đường cong quên: khả năng nhớ thường giảm theo thời gian nếu không được gợi nhớ. Mỗi lần chủ động nhớ lại giúp củng cố dấu vết trí nhớ và cung cấp dữ liệu để chọn lần ôn tiếp theo.

Ứng dụng dùng `ts-fsrs` với `request_retention = 0.9`, giới hạn khoảng ôn tối đa 36.500 ngày và bật học ngắn hạn. Bộ lập lịch lưu các trường FSRS trên từng từ:

- **Difficulty (D)**: độ khó ước lượng, trong khoảng 1–10.
- **Stability (S)**: độ bền ước lượng của ký ức; S lớn hơn thường cho khoảng cách ôn dài hơn.
- **Retrievability (R)**: xác suất ước lượng người học nhớ được từ tại thời điểm hiện tại. R giảm khi thời gian kể từ lần ôn trước tăng lên.

`request_retention` là mức độ nhớ mục tiêu để lập lịch, không phải cam kết rằng mỗi người luôn có chính xác 90% khả năng nhớ. Sau mỗi lần chọn **Quên / Khó / Nhớ / Dễ**, FSRS dùng trạng thái thẻ, lịch sử và mức đánh giá để cập nhật D, S, số lần ôn/lapse và ngày đến hạn. Thẻ mới hoặc bị quên có thể được đặt lại sau vài phút trước khi chuyển sang khoảng dài hơn.

Khác lịch cố định kiểu “1, 3, 7, 30 ngày”, FSRS điều chỉnh lịch theo trạng thái và phản hồi của từng thẻ. SM-2 cũng điều chỉnh khoảng cách nhưng chủ yếu dựa vào hệ số dễ; FSRS dùng mô hình xác suất và các tham số được tối ưu từ dữ liệu ôn tập. Thư viện có bộ tham số mặc định; ứng dụng này chưa cá nhân hóa/tối ưu tham số riêng từ lịch sử của từng tài khoản.

`enable_fuzz` thêm độ lệch nhỏ vào lịch hẹn để tránh hàng loạt thẻ có cùng hạn bị dồn vào một ngày. Ứng dụng giới hạn thẻ mới ở 10 mỗi ngày để phiên ôn không tăng đột ngột; mốc ngày được tính theo `Asia/Ho_Chi_Minh`. Thời điểm hẹn trong cơ sở dữ liệu luôn được lưu theo ISO UTC.

## Dữ liệu lịch sử để đưa vào báo cáo

Mỗi lần chấm một thẻ được ghi trong `review_logs`, gồm đánh giá, trạng thái trước khi ôn, D/S và khoảng hẹn mới. Truy vấn sau lấy năm lần ôn gần nhất của một từ thuộc tài khoản đang đăng nhập; `khoảng từ lần trước` được tính từ hai mốc `reviewed_at`, còn `scheduled_days` là khoảng cách FSRS đã hẹn ở lần tương ứng.

```sql
WITH history AS (
  SELECT
    w.word,
    r.rating,
    r.reviewed_at,
    r.scheduled_days,
    r.stability,
    r.difficulty,
    ROW_NUMBER() OVER (
      PARTITION BY r.word_id ORDER BY r.reviewed_at DESC
    ) AS review_rank,
    LAG(r.reviewed_at) OVER (
      PARTITION BY r.word_id ORDER BY r.reviewed_at
    ) AS previous_review
  FROM review_logs AS r
  JOIN words AS w ON w.id = r.word_id
  WHERE r.user_id = ?
    AND r.word_id = (
      SELECT word_id
      FROM review_logs
      WHERE user_id = ?
      GROUP BY word_id
      HAVING COUNT(*) >= 5
      ORDER BY MAX(reviewed_at) DESC
      LIMIT 1
    )
)
SELECT
  word,
  rating,
  reviewed_at,
  ROUND((julianday(reviewed_at) - julianday(previous_review)), 2) AS days_since_previous,
  scheduled_days,
  ROUND(stability, 2) AS stability,
  ROUND(difficulty, 2) AS difficulty
FROM history
WHERE review_rank <= 5
ORDER BY reviewed_at;
```

Chạy truy vấn trên bản SQLite có dữ liệu ôn tập để lấy ví dụ thật cho buổi bảo vệ. Cột `days_since_previous` sẽ là `NULL` ở lần ghi đầu tiên của một từ; hãy chọn từ có ít nhất năm log để bảng minh họa có đủ lịch sử. Không dùng lịch FSRS minh họa giả làm dữ liệu thực nghiệm.

Ví dụ kiểm chứng thuật toán dưới đây được tạo bằng chính service `grade()` và đọc lại từ bảng `review_logs` trên SQLite in-memory (một từ, lần lượt chấm Nhớ, Nhớ, Nhớ, Quên, Nhớ). Đây là dữ liệu chạy thử, không phải lịch sử của người dùng thật; khi bảo vệ có thể thay bằng kết quả truy vấn trên DB của nhóm.

| Lần | Đánh giá | Thời gian từ lần trước | `state_before` | `scheduled_days` | Stability | Difficulty |
|---:|---|---:|---:|---:|---:|---:|
| 1 | Nhớ | — | 0 (Mới) | 0 | 2,31 | 2,12 |
| 2 | Nhớ | 10 phút | 1 (Đang học) | 2 | 2,31 | 2,11 |
| 3 | Nhớ | 2 ngày | 2 (Ôn) | 13 | 10,97 | 2,10 |
| 4 | Quên | 13 ngày | 2 (Ôn) | 0 | 1,57 | 7,39 |
| 5 | Nhớ | 10 phút | 3 (Học lại) | 2 | 1,60 | 7,38 |

Các khoảng cách dài hơn sau những lần nhớ đúng minh họa lịch ôn thích nghi; chọn Quên làm độ bền giảm và thẻ quay lại bước học ngắn hạn. Kết quả cụ thể có thể chênh lệch nhẹ vì `enable_fuzz` được bật.

## Sinh câu hỏi luyện tập

- **Trộn**: Fisher–Yates chọn ngẫu nhiên một vị trí trong phần chưa trộn ở mỗi lượt, có độ phức tạp O(n). Cách `sort(() => Math.random() - 0.5)` không tạo phân bố hoán vị đều.
- **Trắc nghiệm nghĩa**: đáp án đúng cùng ba nghĩa nhiễu khác nhau; loại trùng không phân biệt hoa thường. Nếu không đủ bốn nghĩa phân biệt, API trả lỗi rõ ràng thay vì tạo lựa chọn lặp.
- **Điền từ**: chỉ tạo câu khi từ mục tiêu xuất hiện độc lập trong câu ví dụ; ranh giới từ và chữ hoa/thường được xử lý trước khi thay bằng `____`.
- **Nghe và gõ**: trình duyệt phát audio của từ nếu có, nếu không dùng Web Speech API; người học nhập đáp án, so sánh sau khi bỏ khoảng trắng đầu/cuối và không phân biệt hoa/thường.

Đây là chức năng tự luyện: đáp án được gửi trong payload câu hỏi để phản hồi ngay, nên người dùng có thể xem đáp án qua DevTools. Không dùng thiết kế này cho bài thi có tính điểm hoặc môi trường cần chống gian lận; các trường hợp đó phải lưu phiên và chấm câu trả lời ở máy chủ.
