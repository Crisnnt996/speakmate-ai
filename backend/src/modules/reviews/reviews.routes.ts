import { Router } from "express";
import { z } from "zod";
import { idSchema, parse } from "../../common/validate.js";
import { getUserId } from "../../middlewares/security.js";
import type { ReviewService } from "./reviews.service.js";

const answerSchema = z.object({ remembered: z.boolean() });

export function createReviewsRouter(service: ReviewService): Router {
  const router = Router();
  router.get("/", async (_req, res) => {
    res.json(await service.list(getUserId(res)));
  });
  router.post("/:id/answer", async (req, res) => {
    const { remembered } = parse(answerSchema, req.body);
    res.json(await service.answer(getUserId(res), parse(idSchema, req.params.id), remembered));
  });
  return router;
}
