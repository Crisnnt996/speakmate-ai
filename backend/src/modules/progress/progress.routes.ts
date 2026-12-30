import { Router } from "express";
import { activeSeconds } from "../../common/activeTime.js";
import type { PrismaClient } from "../../generated/prisma/client.js";
import { getUserId } from "../../middlewares/security.js";

export function createProgressRouter(db: PrismaClient): Router {
  const router = Router();
  router.get("/", async (_req, res) => {
    const userId = getUserId(res);
    const [sessions, attempts, mistakes, due] = await Promise.all([
      db.conversationSession.findMany({
        where: { userId, status: "COMPLETED", endedAt: { not: null } },
        orderBy: { startedAt: "desc" },
        take: 100,
        select: {
          id: true,
          title: true,
          startedAt: true,
          endedAt: true,
          messages: {
            orderBy: { turnIndex: "asc" },
            select: { role: true, createdAt: true, content: true, _count: { select: { feedbacks: true } } },
          },
        },
      }),
      db.pronunciationAttempt.findMany({
        where: { userId, overall: { not: null } },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: { overall: true, createdAt: true },
      }),
      db.feedback.groupBy({
        by: ["category"],
        where: { message: { session: { userId } } },
        _count: true,
      }),
      db.reviewItem.count({ where: { userId, dueAt: { lte: new Date() } } }),
    ]);

    const perSession = sessions.map((session) => {
      const spoken = session.messages.filter((m) => m.role === "LEARNER");
      const words = spoken.reduce((n, m) => n + m.content.split(/\s+/).length, 0);
      const errors = spoken.reduce((n, m) => n + m._count.feedbacks, 0);
      return {
        id: session.id,
        title: session.title,
        startedAt: session.startedAt,
        minutes:
          activeSeconds([
            session.startedAt,
            ...session.messages.map((m) => m.createdAt),
            session.endedAt ?? session.startedAt,
          ]) / 60,
        words,
        errorsPer100Words: words ? (errors * 100) / words : null,
      };
    });
    res.json({
      sessionCount: perSession.length,
      totalMinutes: perSession.reduce((n, s) => n + s.minutes, 0),
      totalWords: perSession.reduce((n, s) => n + s.words, 0),
      dueReviews: due,
      mistakes: mistakes.map(({ category, _count }) => ({ category, count: _count })),
      // Theo thứ tự thời gian, để vẽ xu hướng qua các buổi.
      sessions: perSession.slice(0, 10).toReversed(),
      pronunciation: attempts.toReversed(),
    });
  });
  return router;
}
