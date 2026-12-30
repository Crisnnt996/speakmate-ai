import "dotenv/config"; // Prisma 7 không tự đọc .env.
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Để trống được khi chỉ chạy "prisma generate", ví dụ ngay sau npm install.
  datasource: { url: process.env["DATABASE_URL"] ?? "" },
});
