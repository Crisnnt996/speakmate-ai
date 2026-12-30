import { Router } from "express";
import type { SpeechTokenProvider } from "../../domain/ports/speechToken.js";
import { limit } from "../../middlewares/security.js";

export function createSpeechRouter(provider: SpeechTokenProvider): Router {
  const router = Router();
  router.post("/token", limit(30), async (_req, res) => {
    const token = await provider.issueToken();
    res.set("Cache-Control", "no-store").json(token);
  });
  return router;
}
