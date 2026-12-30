import { AppError } from "../../common/appError.js";
import { containsPhrase, normalizeSpeech } from "../../common/text.js";
import type { AIMessage, AIProvider } from "../../domain/ports/aiProvider.js";
import type { ImageProvider, MediaResult, VideoProvider } from "../../domain/ports/media.js";
import type {
  ConversationSession,
  FeedbackMode,
  Persona,
  PrismaClient,
} from "../../generated/prisma/client.js";
import type { ReviewService } from "../reviews/reviews.service.js";
import { topics } from "../topics/topics.data.js";
import {
  sessionInclude,
  toMessageDto,
  toSessionDto,
  type FullSession,
} from "./conversation.dto.js";
import { readToolCalls, replyOnly, toolsFor, type TurnPlan } from "./conversation.tools.js";
import { buildSystemInstruction, planInstruction } from "./prompt.js";
import { planSchema } from "./conversation.schemas.js";
import { ReportGenerator } from "./report.js";

const HISTORY_LIMIT = 24;
const START_MESSAGE = "(The learner has just joined. Greet them warmly and start the conversation.)";

export type StartInput = { level: string; feedbackMode: FeedbackMode } & (
  | { mode: "FREE"; persona: Persona }
  | { mode: "GUIDED"; topicId: string }
  | { mode: "CUSTOM"; request: string; attachmentId?: string | undefined }
);

export interface TurnInput {
  clientTurnId: string;
  text: string;
  attachmentId?: string | undefined;
  weakWords: string[];
}

export interface ConversationDependencies {
  db: PrismaClient;
  ai: AIProvider;
  images: ImageProvider;
  videos: VideoProvider;
  reviews: ReviewService;
}

/** Điều phối hội thoại: ghép ngữ cảnh, gọi AI, chạy công cụ AI chọn, rồi lưu kết quả đã kiểm tra. */
export class ConversationService {
  readonly #deps: ConversationDependencies;
  readonly #reports: ReportGenerator;
  // Mỗi phiên chỉ xử lý một lượt tại một thời điểm. Đủ dùng khi chạy một tiến trình backend.
  readonly #busy = new Set<string>();

  constructor(deps: ConversationDependencies) {
    this.#deps = deps;
    this.#reports = new ReportGenerator(deps.db, deps.ai, deps.reviews);
  }

  async start(userId: string, input: StartInput) {
    const { db } = this.#deps;
    const plan = await this.#plan(userId, input);
    const draft = await db.conversationSession.create({
      data: {
        userId,
        mode: input.mode,
        level: input.level,
        feedbackMode: input.feedbackMode,
        ...plan,
      },
      include: sessionInclude,
    });
    try {
      if (input.mode === "CUSTOM" && input.attachmentId) {
        await db.attachment.updateMany({
          where: { id: input.attachmentId, userId },
          data: { sessionId: draft.id },
        });
      }
      const turn = await this.#askAI(draft, [], false);
      await this.#saveReply(draft, 0, turn);
    } catch (error) {
      await db.conversationSession.delete({ where: { id: draft.id } });
      throw error;
    }
    return toSessionDto(await this.#load(userId, draft.id));
  }

  async list(userId: string) {
    return this.#deps.db.conversationSession.findMany({
      where: { userId },
      orderBy: { startedAt: "desc" },
      take: 50,
      select: {
        id: true,
        title: true,
        mode: true,
        status: true,
        level: true,
        startedAt: true,
        endedAt: true,
      },
    });
  }

  async get(userId: string, sessionId: string) {
    return toSessionDto(await this.#load(userId, sessionId));
  }

  async delete(userId: string, sessionId: string): Promise<void> {
    const { count } = await this.#deps.db.conversationSession.deleteMany({
      where: { id: sessionId, userId },
    });
    if (count === 0) throw notFound();
  }

  async sendTurn(userId: string, sessionId: string, input: TurnInput) {
    return this.#exclusive(sessionId, async () => {
      const { db } = this.#deps;
      const session = await this.#loadActive(userId, sessionId);

      // Trình duyệt gửi lại lượt đã xử lý xong: trả kết quả cũ, không gọi AI lần nữa.
      const done = session.messages.findIndex((m) => m.clientTurnId === input.clientTurnId);
      if (done >= 0) return this.#turnDto(session, done, []);

      if (input.attachmentId) await this.#checkAttachment(userId, input.attachmentId);
      // Chỉ hiểu lời đáp là đồng ý xem khi AI vừa đề xuất ngay trước đó.
      const lastProposal = session.messages.at(-1)?.videoProposal;
      const pending = lastProposal?.status === "PENDING" ? lastProposal : undefined;
      const plan = await this.#askAI(session, [input], pending !== undefined);

      const turnIndex = session.messages.length;
      await db.message.create({
        data: {
          sessionId,
          role: "LEARNER",
          turnIndex,
          clientTurnId: input.clientTurnId,
          content: input.text,
          weakWords: input.weakWords,
          attachmentId: input.attachmentId ?? null,
          feedbacks: { create: groundedFeedback(plan, input.text) },
        },
      });
      const notices = await this.#saveReply(session, turnIndex + 1, plan, pending);
      return this.#turnDto(await this.#load(userId, sessionId), turnIndex, notices);
    });
  }

  /** Người học bấm nút đồng ý hoặc từ chối xem video. */
  async answerVideo(userId: string, sessionId: string, proposalId: string, accepted: boolean) {
    return this.#exclusive(sessionId, async () => {
      const session = await this.#loadActive(userId, sessionId);
      const pending = session.messages
        .map((message) => message.videoProposal)
        .find((proposal) => proposal?.id === proposalId && proposal.status === "PENDING");
      if (!pending) {
        throw new AppError(409, "PROPOSAL_CLOSED", "Đề xuất video này không còn hiệu lực.", false);
      }
      if (accepted) await this.#attachVideo(pending.query, pending.messageId);
      await this.#closeProposal(proposalId, accepted ? "ACCEPTED" : "DECLINED");
      return toSessionDto(await this.#load(userId, sessionId));
    });
  }

  /** Kết thúc phiên và tạo báo cáo. Gọi lại nhiều lần vẫn an toàn. */
  async end(userId: string, sessionId: string) {
    return this.#exclusive(sessionId, async () => {
      const session = await this.#load(userId, sessionId);
      if (session.status === "ACTIVE") {
        await this.#deps.db.conversationSession.update({
          where: { id: sessionId },
          data: { status: "COMPLETED", endedAt: new Date() },
        });
      }
      return this.#reports.getOrCreate(await this.#load(userId, sessionId));
    });
  }

  async getReport(userId: string, sessionId: string) {
    const session = await this.#load(userId, sessionId);
    const report = await this.#reports.find(session);
    if (!report) throw new AppError(404, "NO_REPORT", "Phiên này chưa có báo cáo.", false);
    return report;
  }

  async #plan(userId: string, input: StartInput) {
    if (input.mode === "FREE") {
      const aiRole = {
        TUTOR: "a patient English tutor",
        PARTNER: "a friendly conversation partner",
        INTERVIEWER: "a polite professional interviewer",
      }[input.persona];
      return { title: "Trò chuyện tự do", persona: input.persona, aiRole };
    }
    if (input.mode === "GUIDED") {
      const topic = topics.find(({ id }) => id === input.topicId);
      if (!topic) throw new AppError(400, "UNKNOWN_TOPIC", "Không có chủ đề này.", false);
      const { title, titleVi, persona, aiRole, scenario, objectives, vocabulary } = topic;
      return {
        topicId: topic.id,
        title: `${titleVi} (${title})`,
        persona,
        aiRole,
        scenario,
        objectives,
        vocabulary,
      };
    }
    const file = input.attachmentId
      ? await this.#checkAttachment(userId, input.attachmentId)
      : undefined;
    return this.#deps.ai.generateObject(
      {
        systemInstruction: planInstruction,
        messages: [
          { role: "learner", text: `CEFR level: ${input.level}\nRequest: ${input.request}`, file },
        ],
      },
      planSchema,
    );
  }

  async #askAI(
    session: FullSession,
    newTurn: TurnInput[],
    videoPending: boolean,
  ): Promise<TurnPlan & { reply: NonNullable<TurnPlan["reply"]> }> {
    const { db, ai, reviews } = this.#deps;
    const [profile, weakPoints] = await Promise.all([
      db.learnerProfile.findUniqueOrThrow({ where: { userId: session.userId } }),
      reviews.weakPoints(session.userId, session.id),
    ]);
    const request = {
      systemInstruction: buildSystemInstruction({
        session,
        learnerName: profile.name,
        goals: profile.goals,
        weakPoints,
        media: session.messages.flatMap((m) => m.media).slice(-4),
        videoPending,
      }),
      messages: await this.#history(session, newTurn),
    };

    const plan = readToolCalls(await ai.callTools(request, toolsFor(videoPending)), videoPending);
    // AI đôi khi chỉ gọi công cụ mà quên trả lời; hỏi lại một lần, chỉ cho phép trả lời.
    const reply = plan.reply ?? readToolCalls(await ai.callTools(request, replyOnly), false).reply;
    if (!reply) {
      throw new AppError(502, "AI_BAD_RESPONSE", "AI chưa trả lời được. Hãy thử lại.", true);
    }
    return { ...plan, reply };
  }

  async #history(session: FullSession, newTurn: TurnInput[]): Promise<AIMessage[]> {
    const turns = [
      ...session.messages.map((m) => ({
        role: m.role === "LEARNER" ? ("learner" as const) : ("assistant" as const),
        text: m.content,
        attachmentId: m.attachmentId,
      })),
      ...newTurn.map(({ text, attachmentId }) => ({
        role: "learner" as const,
        text,
        attachmentId: attachmentId ?? null,
      })),
    ].slice(-HISTORY_LIMIT);

    // Chỉ gửi lại ảnh gần nhất để tiết kiệm token.
    const withFile = turns.findLastIndex((turn) => turn.attachmentId);
    const attachmentId = turns[withFile]?.attachmentId;
    const file = attachmentId
      ? await this.#deps.db.attachment.findUnique({ where: { id: attachmentId } })
      : null;
    return [
      { role: "learner", text: START_MESSAGE },
      ...turns.map(({ role, text }, index) => ({
        role,
        text,
        file: index === withFile && file ? file : undefined,
      })),
    ];
  }

  async #saveReply(
    session: ConversationSession,
    turnIndex: number,
    plan: TurnPlan & { reply: { text: string } },
    pending?: { id: string; query: string },
  ): Promise<string[]> {
    const { db, images } = this.#deps;
    const notices: string[] = [];
    // Lỗi ảnh không được làm mất câu trả lời; chỉ báo cho người học biết.
    const found = plan.imageSubjects.length
      ? await images.findImages(plan.imageSubjects).catch((error: unknown) => {
          notices.push(noticeFor(error, "Chưa tải được ảnh minh họa."));
          return [];
        })
      : [];
    const shown = found.length
      ? await db.mediaItem.findMany({
          where: { message: { sessionId: session.id } },
          select: { externalId: true },
        })
      : [];
    const fresh = found.filter((image) => !shown.some((s) => s.externalId === image.externalId));
    const message = await db.message.create({
      data: {
        sessionId: session.id,
        role: "ASSISTANT",
        turnIndex,
        content: plan.reply.text,
        media: { create: fresh.map((image) => ({ kind: "IMAGE" as const, ...image })) },
        ...(plan.videoQuery && { videoProposal: { create: { query: plan.videoQuery } } }),
      },
    });
    if (pending && plan.videoAnswer) {
      if (plan.videoAnswer === "ACCEPTED") {
        try {
          await this.#attachVideo(pending.query, message.id);
        } catch (error) {
          notices.push(noticeFor(error, "Chưa tìm được video."));
          return notices; // Giữ đề xuất để người học bấm thử lại.
        }
      }
      await this.#closeProposal(pending.id, plan.videoAnswer);
    }
    return notices;
  }

  async #attachVideo(query: string, messageId: string): Promise<void> {
    const video: MediaResult | null = await this.#deps.videos.findVideo(query);
    if (!video) {
      throw new AppError(404, "NO_VIDEO", "Không tìm thấy video phù hợp.", false);
    }
    await this.#deps.db.mediaItem.create({ data: { kind: "VIDEO", messageId, ...video } });
  }

  async #closeProposal(id: string, status: "ACCEPTED" | "DECLINED"): Promise<void> {
    await this.#deps.db.videoProposal.update({ where: { id }, data: { status } });
  }

  async #checkAttachment(userId: string, id: string) {
    const file = await this.#deps.db.attachment.findFirst({ where: { id, userId } });
    if (!file) throw new AppError(400, "UNKNOWN_FILE", "Không tìm thấy tệp đính kèm.", false);
    return file;
  }

  async #load(userId: string, sessionId: string): Promise<FullSession> {
    const session = await this.#deps.db.conversationSession.findFirst({
      where: { id: sessionId, userId },
      include: sessionInclude,
    });
    if (!session) throw notFound();
    return session;
  }

  async #loadActive(userId: string, sessionId: string): Promise<FullSession> {
    const session = await this.#load(userId, sessionId);
    if (session.status !== "ACTIVE") {
      throw new AppError(409, "SESSION_ENDED", "Phiên hội thoại đã kết thúc.", false);
    }
    return session;
  }

  #turnDto(session: FullSession, index: number, notices: string[]) {
    return {
      messages: session.messages.slice(index, index + 2).map((m) => toMessageDto(session, m)),
      // Để giao diện bỏ nút của đề xuất đã được trả lời bằng lời nói.
      closedProposals: session.messages.flatMap(({ videoProposal }) =>
        videoProposal && videoProposal.status !== "PENDING"
          ? [{ id: videoProposal.id, status: videoProposal.status }]
          : [],
      ),
      notices,
    };
  }

  async #exclusive<T>(sessionId: string, action: () => Promise<T>): Promise<T> {
    if (this.#busy.has(sessionId)) {
      throw new AppError(409, "TURN_IN_PROGRESS", "Lượt trước đang được xử lý. Hãy đợi.", true);
    }
    this.#busy.add(sessionId);
    try {
      return await action();
    } finally {
      this.#busy.delete(sessionId);
    }
  }
}

/** Chỉ giữ góp ý trích đúng lời người học và thật sự có sửa. */
function groundedFeedback(plan: TurnPlan, learnerText: string) {
  return (plan.reply?.feedback ?? [])
    .filter(
      ({ original, corrected }) =>
        containsPhrase(learnerText, original) &&
        normalizeSpeech(original) !== normalizeSpeech(corrected),
    )
    .slice(0, 4)
    .map(({ explanationVi, ...item }) => ({ ...item, explanation: explanationVi }));
}

function noticeFor(error: unknown, fallback: string): string {
  if (!(error instanceof AppError)) console.error(error);
  return error instanceof AppError ? error.message : fallback;
}

function notFound(): AppError {
  return new AppError(404, "NOT_FOUND", "Không tìm thấy phiên hội thoại.", false);
}
