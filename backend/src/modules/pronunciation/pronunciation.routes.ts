import { Router } from "express";
import { z } from "zod";
import { parse } from "../../common/validate.js";
import type { PrismaClient } from "../../generated/prisma/client.js";
import { getUserId } from "../../middlewares/security.js";
import type { ReviewService } from "../reviews/reviews.service.js";

const score = z.number().min(0).max(100).nullable();
const attemptSchema = z.object({
  referenceText: z.string().trim().min(1).max(300),
  overall: score,
  accuracy: score,
  fluency: score,
  prosody: score,
  weakWords: z.array(z.string().max(50)).max(20),
});

/** Lưu kết quả Azure đã chấm ở trình duyệt. Bản ghi âm không được gửi lên hay lưu lại. */
export function createPronunciationRouter(db: PrismaClient, reviews: ReviewService): Router {
  const router = Router();
  router.post("/attempts", async (req, res) => {
    const userId = getUserId(res);
    const attempt = parse(attemptSchema, req.body);
    await db.pronunciationAttempt.create({ data: { userId, ...attempt } });
    await reviews.addFromSession(
      userId,
      null,
      attempt.weakWords.map((word) => ({
        kind: "PRONUNCIATION",
        prompt: word,
        answer: word,
        note: `Từ bài luyện: ${attempt.referenceText}`,
      })),
    );
    res.status(201).json({ ok: true });
  });
  return router;
}
