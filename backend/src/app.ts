import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import express, { Router, type Express } from "express";
import type { AIProvider } from "./domain/ports/aiProvider.js";
import type { ImageProvider, VideoProvider } from "./domain/ports/media.js";
import type { SpeechTokenProvider } from "./domain/ports/speechToken.js";
import type { PrismaClient } from "./generated/prisma/client.js";
import { errorHandler, notFoundHandler } from "./middlewares/errors.js";
import { requireAuth, requireSameOrigin } from "./middlewares/security.js";
import { createAttachmentsRouter } from "./modules/attachments/attachments.routes.js";
import { createAuthRouter } from "./modules/auth/auth.routes.js";
import { AuthService } from "./modules/auth/auth.service.js";
import { createConversationRouter } from "./modules/conversation/conversation.routes.js";
import { ConversationService } from "./modules/conversation/conversation.service.js";
import { createProgressRouter } from "./modules/progress/progress.routes.js";
import { createPronunciationRouter } from "./modules/pronunciation/pronunciation.routes.js";
import { createReviewsRouter } from "./modules/reviews/reviews.routes.js";
import { ReviewService } from "./modules/reviews/reviews.service.js";
import { createSpeechRouter } from "./modules/speech/speech.routes.js";
import { topics } from "./modules/topics/topics.data.js";

export interface AppDependencies {
  db: PrismaClient;
  ai: AIProvider;
  images: ImageProvider;
  videos: VideoProvider;
  speechTokens: SpeechTokenProvider;
}

const frontendDir = fileURLToPath(new URL("../../frontend/dist", import.meta.url));

// Tạo app nhưng không mở cổng, để test gọi trực tiếp được bằng Supertest.
export function createApp(deps: AppDependencies): Express {
  const { db } = deps;
  const auth = new AuthService(db);
  const reviews = new ReviewService(db);
  const conversations = new ConversationService({ ...deps, reviews });

  const privateApi = Router()
    .use(requireAuth(auth))
    .use("/attachments", createAttachmentsRouter(db))
    .use("/sessions", createConversationRouter(conversations))
    .use("/speech", createSpeechRouter(deps.speechTokens))
    .use("/pronunciation", createPronunciationRouter(db, reviews))
    .use("/reviews", createReviewsRouter(reviews))
    .use("/progress", createProgressRouter(db));

  const app = express();
  app.disable("x-powered-by");
  app.use("/api", requireSameOrigin);
  app.use("/api", (req, res, next) =>
    // Tệp đính kèm được đọc dạng nhị phân trong route riêng.
    req.path === "/v1/attachments" ? next() : express.json({ limit: "1mb" })(req, res, next),
  );
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });
  app.get("/api/v1/topics", (_req, res) => {
    res.json(topics);
  });
  app.use("/api/v1", createAuthRouter(auth));
  app.use("/api/v1", privateApi);
  app.use("/api", notFoundHandler);

  // Khi frontend đã build, backend phục vụ luôn giao diện: chỉ cần một địa chỉ để chạy.
  if (existsSync(frontendDir)) {
    app.use(express.static(frontendDir));
    app.get("/{*path}", (_req, res) => res.sendFile("index.html", { root: frontendDir }));
  }
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
