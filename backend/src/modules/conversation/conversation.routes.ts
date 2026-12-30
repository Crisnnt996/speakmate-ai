import { Router } from "express";
import { idSchema, parse } from "../../common/validate.js";
import { getUserId, limit } from "../../middlewares/security.js";
import { startSchema, turnSchema, videoAnswerSchema } from "./conversation.schemas.js";
import type { ConversationService } from "./conversation.service.js";

export function createConversationRouter(service: ConversationService): Router {
  const router = Router();
  const aiLimit = limit(20);

  router.post("/", aiLimit, async (req, res) => {
    res.status(201).json(await service.start(getUserId(res), parse(startSchema, req.body)));
  });
  router.get("/", async (_req, res) => {
    res.json(await service.list(getUserId(res)));
  });
  router.get("/:id", async (req, res) => {
    res.json(await service.get(getUserId(res), parse(idSchema, req.params.id)));
  });
  router.delete("/:id", async (req, res) => {
    await service.delete(getUserId(res), parse(idSchema, req.params.id));
    res.json({ ok: true });
  });
  router.post("/:id/messages", aiLimit, async (req, res) => {
    const input = parse(turnSchema, req.body);
    res.json(await service.sendTurn(getUserId(res), parse(idSchema, req.params["id"]), input));
  });
  router.post("/:id/video-answer", aiLimit, async (req, res) => {
    const { proposalId, accepted } = parse(videoAnswerSchema, req.body);
    const id = parse(idSchema, req.params["id"]);
    res.json(await service.answerVideo(getUserId(res), id, proposalId, accepted));
  });
  router.post("/:id/end", aiLimit, async (req, res) => {
    res.json(await service.end(getUserId(res), parse(idSchema, req.params["id"])));
  });
  router.get("/:id/report", async (req, res) => {
    res.json(await service.getReport(getUserId(res), parse(idSchema, req.params.id)));
  });
  return router;
}
