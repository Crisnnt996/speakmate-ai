# SpeakMate AI

Ứng dụng web luyện giao tiếp tiếng Anh bằng giọng nói, dành cho người Việt.

- **Trò chuyện bằng giọng nói** với AI: tự do, theo 8 chủ đề, hoặc theo tình huống và tài liệu của bạn.
- **Ba cách sửa lỗi:** ưu tiên trôi chảy, cân bằng, ưu tiên chính xác.
- **Hình ảnh và video thật** từ Wikipedia và YouTube, có ghi nguồn. Bạn cũng có thể gửi ảnh của mình để mô tả.
- **Luyện phát âm:** IPA, khẩu hình, cặp âm dễ nhầm, trọng âm, ngữ điệu, chấm đến từng âm.
- **Báo cáo cuối buổi và ôn tập giãn cách** từ chính những gì bạn đã nói.
- **Nhân vật AI** cử động miệng theo lời nói, có giọng Mỹ, Anh, Úc.

| Tài liệu | Nội dung |
|---|---|
| [Kiến trúc](docs/kien-truc.md) | Thiết kế, API, dữ liệu, so sánh công nghệ, chi phí, bảo mật |
| [Cơ sở khoa học](docs/co-so-khoa-hoc.md) | Nguyên lý, bằng chứng và giới hạn của từng tính năng |
| [Đánh giá](docs/danh-gia.md) | Kịch bản kiểm thử, kết quả, thang điểm 100 |

**Công nghệ:** React 19, Vite, TypeScript, Express 5, Prisma 7, PostgreSQL 18, Azure Speech, Gemini, Wikipedia API, YouTube Data API.

## Cài đặt (Windows PowerShell)

Cần có Node.js 24.11 trở lên, Git và PostgreSQL 18.

**1. Cài thư viện**, từ thư mục gốc của dự án:

```powershell
npm.cmd --prefix backend install
npm.cmd --prefix frontend install
Copy-Item backend/.env.example backend/.env
```

**2. Tạo cơ sở dữ liệu.** Lệnh đầu hỏi mật khẩu mới cho tài khoản `speakmate` (chỉ nên dùng chữ và số), sau đó hỏi mật khẩu của `postgres`.

```powershell
& "C:\Program Files\PostgreSQL\18\bin\createuser.exe" -h localhost -U postgres --createdb --pwprompt speakmate
& "C:\Program Files\PostgreSQL\18\bin\createdb.exe" -h localhost -U postgres --owner speakmate --encoding UTF8 --template template0 speakmate
```

**3. Điền `backend/.env`** theo hướng dẫn trong tệp: `DATABASE_URL`, key Azure Speech, Gemini và YouTube. Thiếu key nào thì chỉ tính năng đó báo chưa cấu hình.

**4. Tạo bảng:**

```powershell
npm.cmd --prefix backend run db:deploy
```

## Chạy

Cách nhanh nhất: bấm đúp tệp `chay-speakmate.cmd`. Trang web tự mở sau khi chuẩn bị xong. Giữ cửa sổ đen mở trong lúc dùng, đóng cửa sổ để dừng.

Hoặc chạy từng lệnh:

```powershell
npm.cmd --prefix frontend run build
npm.cmd --prefix backend run build
npm.cmd --prefix backend start
```

Mở http://localhost:3000, tạo tài khoản và cho phép dùng micro. Nên dùng Chrome hoặc Edge và đeo tai nghe để micro không thu lại giọng của AI.

**Khi phát triển**, chạy hai lệnh sau ở hai cửa sổ rồi mở http://localhost:5173:

```powershell
npm.cmd --prefix backend run dev
```

```powershell
npm.cmd --prefix frontend run dev
```

## Kiểm tra

| Thư mục | Lệnh |
|---|---|
| backend | `npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run build` |
| frontend | `npm.cmd run lint`, `npm.cmd test`, `npm.cmd run build` |

Kiểm thử API dùng cơ sở dữ liệu trong `DATABASE_URL`, tạo người dùng `@example.test` và tự xóa sau khi chạy. Kiểm thử không gọi dịch vụ AI thật.

## Lỗi thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| `npm.ps1 cannot be loaded` | Dùng `npm.cmd` thay cho `npm` |
| `EADDRINUSE` ở cổng 3000 | Tắt cửa sổ đang chạy SpeakMate, hoặc đổi `PORT` trong `backend/.env` |
| `Cấu hình .env không hợp lệ` | Sửa dòng được nêu tên trong thông báo |
| Trình duyệt chặn micro | Bấm biểu tượng cạnh thanh địa chỉ, chọn cho phép |
| Azure đang bận hoặc hết hạn mức | Gói F0 chỉ cho một luồng nghe cùng lúc. Đóng tab SpeakMate khác, đợi một phút |
