import { Router } from "express";
import type { SpeechTokenProvider } from "../../domain/ports/speechToken.js";

// TODO(G03): yêu cầu đăng nhập và giới hạn số lần gọi trước khi triển khai công khai.
export function createSpeechRouter(provider: SpeechTokenProvider): Router {
  const router = Router();
  router.post("/token", async (_req, res) => {
    const token = await provider.issueToken();
    res.set("Cache-Control", "no-store").json(token);
  });
  return router;
}
