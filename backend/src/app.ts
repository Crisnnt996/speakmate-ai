import cors from "cors";
import express, { type Express } from "express";
import type { Env } from "./config/env.js";
import type { AIProvider } from "./domain/ports/aiProvider.js";
import type { SpeechTokenProvider } from "./domain/ports/speechToken.js";
import { errorHandler, notFoundHandler } from "./middlewares/errors.js";
import { createConversationRouter } from "./modules/conversation/conversation.routes.js";
import { createSpeechRouter } from "./modules/speech/speech.routes.js";

export interface AppDependencies {
  speechTokenProvider: SpeechTokenProvider;
  aiProvider: AIProvider;
}

// Tạo app nhưng không mở cổng, để test gọi trực tiếp được bằng Supertest.
export function createApp(env: Pick<Env, "FRONTEND_ORIGIN">, deps: AppDependencies): Express {
  const app = express();
  app.disable("x-powered-by");

  app.use(cors({ origin: env.FRONTEND_ORIGIN }));
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });
  app.use("/api/v1/speech", createSpeechRouter(deps.speechTokenProvider));
  app.use("/api/v1/conversation", createConversationRouter(deps.aiProvider));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
