import "dotenv/config"; // Phải đứng đầu để nạp .env trước khi đọc cấu hình.
import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";

const env = loadEnv();

createApp(env).listen(env.PORT, (error) => {
  if (error) throw error; // Ví dụ: cổng đang bị chương trình khác dùng.
  console.log(`Backend: http://localhost:${env.PORT}/api/health`);
});
