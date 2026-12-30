import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Khi phát triển, chuyển /api sang backend để trình duyệt chỉ thấy một địa chỉ.
  // Giữ nguyên Host vì backend so Host với Origin để chặn yêu cầu từ trang khác.
  server: { proxy: { '/api': { target: 'http://localhost:3000', changeOrigin: false } } },
})
