import { AppError } from "../../common/appError.js";
import type { PrismaClient, ReviewKind } from "../../generated/prisma/client.js";
import { firstReview, nextReview } from "./schedule.js";

export interface NewReviewItem {
  kind: ReviewKind;
  prompt: string;
  answer: string;
  note: string;
}

export class ReviewService {
  readonly #db: PrismaClient;

  constructor(db: PrismaClient) {
    this.#db = db;
  }

  /** Thêm mục ôn mới. Lỗi lặp lại ở mục đã có thì đưa mục đó về đầu lịch ôn. */
  async addFromSession(
    userId: string,
    sessionId: string | null,
    items: NewReviewItem[],
  ): Promise<void> {
    const dueAt = firstReview(new Date());
    for (const item of items) {
      await this.#db.reviewItem.upsert({
        where: { userId_kind_answer: { userId, kind: item.kind, answer: item.answer } },
        create: { userId, sessionId, dueAt, ...item },
        update: { stage: 0, dueAt },
      });
    }
  }

  async list(userId: string) {
    const [items, total] = await Promise.all([
      this.#db.reviewItem.findMany({
        where: { userId },
        orderBy: { dueAt: "asc" },
        take: 100,
        select: { id: true, kind: true, prompt: true, answer: true, note: true, stage: true, dueAt: true },
      }),
      this.#db.reviewItem.count({ where: { userId } }),
    ]);
    const now = new Date();
    return {
      total,
      due: items.filter((item) => item.dueAt <= now),
      upcoming: items.filter((item) => item.dueAt > now),
    };
  }

  async answer(userId: string, id: string, remembered: boolean) {
    const item = await this.#db.reviewItem.findFirst({ where: { id, userId } });
    if (!item) throw new AppError(404, "NOT_FOUND", "Không tìm thấy mục ôn tập.", false);
    return this.#db.reviewItem.update({
      where: { id },
      data: {
        ...nextReview(item.stage, remembered, new Date()),
        attempts: { create: { remembered } },
      },
      select: { id: true, stage: true, dueAt: true },
    });
  }

  /** Vài điểm yếu gần đây ở các buổi khác, để AI tạo cơ hội luyện lại trong buổi mới. */
  async weakPoints(userId: string, currentSessionId: string): Promise<string[]> {
    const items = await this.#db.reviewItem.findMany({
      where: {
        userId,
        stage: { lte: 1 },
        kind: { not: "PRONUNCIATION" },
        OR: [{ sessionId: null }, { sessionId: { not: currentSessionId } }],
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    });
    return items.map((item) =>
      item.kind === "VOCABULARY" ? `word "${item.answer}"` : `"${item.prompt}" -> "${item.answer}"`,
    );
  }
}
