# IELTS Learn — học tiếng Anh qua video YouTube

Bài tập lớn môn Công nghệ Web. Ứng dụng web học tiếng Anh theo hướng IELTS: xem video YouTube có phụ đề, bấm vào từ để tra nghĩa, lưu vào sổ từ vựng, ôn bằng flashcard lặp lại ngắt quãng (FSRS), luyện tập nhiều dạng bài, học bộ từ IELTS theo chủ đề, shadowing và chép chính tả.

- **Backend**: Node.js 24 + TypeScript + Express 5 + PostgreSQL (`pg`, kèm PGlite nhúng cho dev/test không cần cài DB)
- **Frontend**: React 19 + Vite + Tailwind CSS 4 + TanStack Query + react-router
- **Deploy**: Docker Compose

Tham khảo thiết kế tính năng của [IELTS Learn](https://github.com/hoango277/ielts-learning-platform).

---

## Cấu trúc thư mục

```
ielts-learning-IT4409/
├── scripts/                     # script tiện ích (chạy dev, tải model dịch…)
├── backend/
│   ├── data/
│   │   ├── seed/                # dữ liệu nạp sẵn (bộ từ chủ đề .json) — có commit
│   │   └── ngsl/                # danh sách từ NGSL (.csv)
│   └── src/
│       ├── db/                  # kết nối PostgreSQL/PGlite, schema + migration, seed
│       ├── routes/              # định nghĩa route Express (/api/...)
│       ├── services/            # xử lý nghiệp vụ, mỗi mảng một dịch vụ
│       │   └── translate/       # các nguồn dịch (Google, MyMemory…)
│       ├── lib/                 # hàm tiện ích dùng chung (http, text, time, ipa…)
│       ├── crawler/             # script crawl bộ từ chủ đề
│       └── data/                # dữ liệu tĩnh viết bằng TS
│           └── tenses/          # bài học thì động từ
└── frontend/
    ├── public/                  # file tĩnh: favicon, manifest, service worker
    │   ├── icons/               # icon PWA
    │   └── emoji3d/             # ảnh emoji 3D
    └── src/
        ├── pages/               # mỗi trang một file; trang lớn có thư mục riêng
        │   ├── watch/           # trang xem video (phụ đề, transcript, shadowing, chính tả)
        │   ├── practice/        # luyện tập
        │   ├── tenses/          # thì động từ
        │   ├── speaking/        # luyện nói
        │   └── fluency/         # luyện trôi chảy
        ├── components/          # component dùng lại, chia theo nhóm
        │   ├── ui/              # nút, modal, phân trang… (bộ chung của cả nhóm)
        │   ├── layout/          # khung app, thanh điều hướng
        │   ├── video/  word/  phrase/  topics/  practice/
        │   ├── tenses/  warmup/  settings/  charts/  three/
        ├── hooks/               # custom hook (useAuth, useYouTubePlayer…)
        ├── lib/                 # gọi API, kiểu dữ liệu, tiện ích
        └── store/               # state toàn cục (zustand)
```

---

## Phân công

| Người | Mảng | Thư mục chính | Nhánh Git | Xem PR của |
|---|---|---|---|---|
| 1 | Nền tảng, tài khoản, Trang chủ, deploy | `backend/src/db`, `routes`, `frontend/src/components/ui`, `layout` | `lamthietrinh/...` | Người 5 |
| 2 | Video YouTube, trang xem | `frontend/src/pages/watch`, `components/video` | `p2/...` | Người 1 |
| 3 | Tra từ, dịch, sổ từ vựng | `services/translate`, `components/word` | `p3/...` | Người 2 |
| 4 | Ôn tập FSRS, luyện tập | `pages/practice`, `components/practice` | `p4/...` | Người 3 |
| 5 | Bộ từ chủ đề, shadowing, chính tả, slide | `backend/data/seed`, `crawler`, `components/topics` | `p5/...` | Người 4 |

---

## Quy trình Git

```bash
# Sáng: lấy code mới nhất
git switch main
git pull origin main
npm install

# Mỗi việc một nhánh, dùng tiền tố của từng thành viên
git switch -c lamthietrinh/auth

# Commit nhỏ, mỗi commit làm một việc và chạy được
git commit -m "feat(auth): API đăng ký và đăng nhập"

# Trước khi mở PR: đưa nhánh lên trên main mới nhất
git fetch origin
git rebase origin/main
git push -u origin lamthietrinh/auth
```

- **Không commit thẳng lên `main`**, mọi thay đổi đi qua PR.
- Message commit dạng `loại(phạm vi): mô tả tiếng Việt`. Loại thường dùng: `feat` (tính năng), `fix` (sửa lỗi), `docs`, `style`, `refactor`, `test`, `chore`.
- PR được người xem duyệt thì merge bằng **Create a merge commit** (giữ lịch sử từng người), sau đó xoá nhánh.
- Không push `node_modules/`, `.env`, thư mục dữ liệu cục bộ (`*.db`, `backend/data/pgdata/`) (đã có trong `.gitignore`).

---

## Quy ước code

- Giao diện, chú thích trong code, commit message viết bằng **tiếng Việt**.
- Backend chạy thẳng file `.ts` bằng Node: **không** dùng `enum`, `namespace`, `constructor(private x: T)`; import nội bộ luôn ghi đuôi `.ts` (vd. `import { db } from './db/index.ts'`).
- Frontend dùng lại các lớp CSS chung (`card`, `btn-primary`, `input`…), không tự chế bóng đổ, màu nút mới.
- Lưới responsive luôn có cột gốc: `grid grid-cols-1 sm:grid-cols-2 …` để không tràn ngang trên điện thoại.

---

## Chạy dự án

Dùng Node.js 24 và chạy từ thư mục gốc.

```bash
npm ci
npm run dev
```

Giao diện ở http://localhost:5173. Vite chuyển các yêu cầu `/api` đến Express ở cổng 4000. Kiểm tra kết nối tại http://localhost:4000/api/health.

Khi phát triển cục bộ mà không đặt `DATABASE_URL`, backend tự động dùng **PGlite** (động cơ PostgreSQL nhúng chuẩn 100%) lưu tại `backend/data/pgdata` (đổi được qua `PGLITE_DIR`, hoặc `:memory:` khi chạy test). Ở môi trường production/Docker, đặt biến `DATABASE_URL` trỏ tới máy chủ PostgreSQL. Mỗi migration có mã riêng và chỉ chạy một lần. Khi thay đổi cấu trúc bảng đã phát hành, hãy thêm migration mới.

```bash
npm run typecheck
npm test
npm run build
npm start
```

Sau khi build, Express phục vụ cả giao diện và API trên cổng 4000.

## Hợp đồng tích hợp

| Mảng | Bảng | API dưới `/api` |
|---|---|---|
| Nền tảng | users, sessions, activity, settings | health, auth, home, admin |
| Video | videos, transcripts, watch_history | videos |
| Sổ từ | words, dictionary_cache, translation_cache | lookup, translate, words |
| Ôn tập | review_logs | review, practice |
| Chủ đề và luyện nói | topics, topic_words | topics, shadowing, dictation |

- Dùng `frontend/src/lib/api.ts` để gửi JSON cùng cookie `sid`. Khi có lỗi, API trả mã HTTP tương ứng và trường `error` bằng tiếng Việt.
- Mỗi mảng xuất danh sách migration cùng tên tệp trong `backend/src/db/migrations/`. Thứ tự chạy là core, videos, words, review, topics.
- Dùng `uid(res)` sau khi xác thực. Gọi `addXp(userId, amount, field?, count?)` trong `services/activity.ts` và làm mới truy vấn `['home']` sau khi ghi điểm.

## Chạy bằng Docker Compose

```bash
docker compose up -d --build
docker compose logs -f app
```

Mở http://localhost:4000 và đăng ký tài khoản quản trị đầu tiên trước khi cho người khác truy cập. Các tài khoản tiếp theo là học viên. Quản trị viên có thể tắt đăng ký trong mục **Quản trị**.

Compose chỉ mở cổng trên máy chủ cục bộ. Đặt reverse proxy HTTPS trước cổng này khi triển khai lên tên miền để trình duyệt gửi cookie `Secure` và cho phép dùng micro. Có thể đặt biến `PORT` để đổi cổng phía máy chủ.

PostgreSQL chạy trong dịch vụ `postgres` (`postgres:17-alpine`) với dữ liệu (bao gồm cả bản ghi âm Fluency `BYTEA`) lưu bền vững trong volume `pg-data`. Container `app` kết nối qua `DATABASE_URL` và không cần persistent volume riêng. Dùng `docker compose down` để dừng dịch vụ và giữ dữ liệu, hoặc `pg_dump` / `psql` để sao lưu và khôi phục.

## Thuật toán ôn tập

Mô tả FSRS, truy vấn lấy lịch sử `review_logs` và cách sinh câu hỏi cho phần báo cáo nằm trong [docs/algorithm-report.md](./docs/algorithm-report.md).
