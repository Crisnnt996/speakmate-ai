# SpeakMate AI

Ứng dụng web luyện giao tiếp tiếng Anh bằng giọng nói với AI.

- Đặc tả và lộ trình: [docs/SpeakMate_AI_Master_Project_Roadmap.md](docs/SpeakMate_AI_Master_Project_Roadmap.md)
- Tiến độ hiện tại: [docs/project-state.md](docs/project-state.md)

## Yêu cầu

Node.js 24.11 trở lên và Git. PostgreSQL cần từ bước PoC database.

## Cài đặt lần đầu (Windows PowerShell)

```powershell
cd backend
npm.cmd install
Copy-Item .env.example .env
cd ../frontend
npm.cmd install
```

Frontend chạy được mà không cần `.env`; chỉ tạo khi backend không ở cổng 3000.

## Chạy

Mở hai terminal, đều từ thư mục gốc của dự án.

```powershell
cd backend
npm.cmd run dev
```

```powershell
cd frontend
npm.cmd run dev
```

Mở http://localhost:5173. Trang phải báo **Đã kết nối**. Dừng bằng `Ctrl+C`.

## Kiểm tra trước khi commit

| Thư mục | Lệnh |
|---|---|
| backend | `npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run build` |
| frontend | `npm.cmd run lint`, `npm.cmd run build` |

## Lỗi thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| `npm.ps1 cannot be loaded` | Dùng `npm.cmd` thay cho `npm`. |
| `EADDRINUSE` ở cổng 3000 | Tắt backend đang chạy ở terminal khác, hoặc đổi `PORT` trong `backend/.env` và `VITE_API_BASE_URL` trong `frontend/.env`. |
| Trang báo **Không kết nối được** | Kiểm tra backend đang chạy, và `FRONTEND_ORIGIN` trùng với địa chỉ trang. |
