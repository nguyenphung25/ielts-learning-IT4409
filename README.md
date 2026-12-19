# IELTS Learn — học tiếng Anh qua video YouTube

Bài tập lớn môn Công nghệ Web. Ứng dụng web học tiếng Anh theo hướng IELTS: xem video YouTube có phụ đề, bấm vào từ để tra nghĩa, lưu vào sổ từ vựng, ôn bằng flashcard lặp lại ngắt quãng (FSRS), luyện tập nhiều dạng bài, học bộ từ IELTS theo chủ đề, shadowing và chép chính tả.

- **Backend**: Node.js 24 + TypeScript + Express 5 + SQLite (`node:sqlite`)
- **Frontend**: React 19 + Vite + Tailwind CSS 4 + TanStack Query + react-router
- **Deploy**: Docker Compose

> Repo đang ở dạng **khung thư mục**. Mỗi người tạo file trong đúng thư mục của mảng mình rồi mở PR. Các file `.gitkeep` chỉ để Git giữ thư mục rỗng; có code thật rồi thì xoá đi.

---

## Cấu trúc thư mục

```
ielts-learning-draft/
├── scripts/                     # script tiện ích (chạy dev, tải model dịch…)
├── backend/
│   ├── data/
│   │   ├── seed/                # dữ liệu nạp sẵn (bộ từ chủ đề .json) — có commit
│   │   └── ngsl/                # danh sách từ NGSL (.csv)
│   └── src/
│       ├── db/                  # kết nối SQLite, schema + migration, seed
│       ├── routes/              # định nghĩa route Express (/api/...)
│       ├── services/            # xử lý nghiệp vụ, mỗi mảng một file *.service.ts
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
| 1 | Nền tảng, tài khoản, Trang chủ, deploy | `backend/src/db`, `routes`, `frontend/src/components/ui`, `layout` | `p1/...` | Người 5 |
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

# Mỗi việc một nhánh, tên dạng p<số>/<việc>
git switch -c p1/auth-api

# Commit nhỏ, mỗi commit làm một việc và chạy được
git commit -m "feat(auth): API đăng ký và đăng nhập"

# Trước khi mở PR: đưa nhánh lên trên main mới nhất
git fetch origin
git rebase origin/main
git push -u origin p1/auth-api
```

- **Không commit thẳng lên `main`**, mọi thay đổi đi qua PR.
- Message commit dạng `loại(phạm vi): mô tả tiếng Việt`. Loại thường dùng: `feat` (tính năng), `fix` (sửa lỗi), `docs`, `style`, `refactor`, `test`, `chore`.
- PR được người xem duyệt thì merge bằng **Create a merge commit** (giữ lịch sử từng người), sau đó xoá nhánh.
- Không push `node_modules/`, `.env`, file DB `*.db` (đã có trong `.gitignore`).

---

## Quy ước code

- Giao diện, chú thích trong code, commit message viết bằng **tiếng Việt**.
- Backend chạy thẳng file `.ts` bằng Node: **không** dùng `enum`, `namespace`, `constructor(private x: T)`; import nội bộ luôn ghi đuôi `.ts` (vd. `import { db } from './db/index.ts'`).
- Frontend dùng lại các lớp CSS chung (`card`, `btn-primary`, `input`…), không tự chế bóng đổ, màu nút mới.
- Lưới responsive luôn có cột gốc: `grid grid-cols-1 sm:grid-cols-2 …` để không tràn ngang trên điện thoại.

---

## Chạy mô-đun ôn tập và luyện tập

Yêu cầu: **Node.js ≥ 24** (dùng `node:sqlite`).

```bash
npm install
npm run dev
```

API: `http://localhost:4000/api`; giao diện: `http://localhost:5173`. Chế độ phát triển tạo một người học cục bộ để thử luồng ôn tập; dữ liệu SQLite mặc định nằm ở `backend/data/ielts-learning.db` (có thể đổi bằng `DB_PATH`). Môi trường production cần gắn middleware đăng nhập để điền `res.locals.userId` trước các route có dữ liệu người dùng.

Các lệnh kiểm tra:

```bash
npm test
npm run typecheck
npm run build
```

Phần giải thích và truy vấn lịch sử FSRS dùng trong báo cáo nằm ở [docs/algorithm-report.md](./docs/algorithm-report.md).
