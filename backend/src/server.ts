import "dotenv/config"; // Phải đứng đầu để nạp .env trước khi đọc cấu hình.
import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";
import { createPrismaClient } from "./database/client.js";
import { GeminiProvider } from "./providers/llm/gemini.provider.js";
import { WikimediaImageProvider } from "./providers/media/wikimediaImage.provider.js";
import { YouTubeVideoProvider } from "./providers/media/youtubeVideo.provider.js";
import { AzureSpeechTokenProvider } from "./providers/speech/azureSpeechToken.provider.js";

const env = loadEnv();
const app = createApp({
  db: createPrismaClient(env.DATABASE_URL),
  ai: new GeminiProvider(env.GEMINI_API_KEY, env.GEMINI_MODELS),
  images: new WikimediaImageProvider(),
  videos: new YouTubeVideoProvider(env.YOUTUBE_API_KEY),
  speechTokens: new AzureSpeechTokenProvider(env.AZURE_SPEECH_KEY, env.AZURE_SPEECH_REGION),
});

app.listen(env.PORT, "localhost", (error) => {
  if (error) throw error; // Ví dụ: cổng đang bị chương trình khác dùng.
  console.log(`SpeakMate AI: http://localhost:${env.PORT}`);
});
