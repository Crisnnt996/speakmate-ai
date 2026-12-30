import "dotenv/config"; // Phải đứng đầu để nạp .env trước khi đọc cấu hình.
import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";
import { GeminiProvider } from "./providers/llm/gemini.provider.js";
import { AzureSpeechTokenProvider } from "./providers/speech/azureSpeechToken.provider.js";

const env = loadEnv();
const app = createApp(env, {
  speechTokenProvider: new AzureSpeechTokenProvider(env.AZURE_SPEECH_KEY, env.AZURE_SPEECH_REGION),
  aiProvider: new GeminiProvider(env.GEMINI_API_KEY, env.GEMINI_MODEL),
});

// Chỉ nhận kết nối từ chính máy này, vì API chưa có đăng nhập.
app.listen(env.PORT, "localhost", (error) => {
  if (error) throw error; // Ví dụ: cổng đang bị chương trình khác dùng.
  console.log(`Backend: http://localhost:${env.PORT}/api/health`);
});
