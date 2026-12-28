import cors from "cors";
import express, { type Express } from "express";
import type { Env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middlewares/errors.js";

// Tạo app nhưng không mở cổng, để test gọi trực tiếp được bằng Supertest.
export function createApp(env: Pick<Env, "FRONTEND_ORIGIN">): Express {
  const app = express();
  app.disable("x-powered-by");

  app.use(cors({ origin: env.FRONTEND_ORIGIN }));
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  // Các module (auth, topics, conversation...) sẽ được gắn tại đây, dưới /api/v1.

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
