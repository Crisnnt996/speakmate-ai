import { activeSeconds } from "../../common/activeTime.js";
import { containsPhrase } from "../../common/text.js";
import type { AIProvider } from "../../domain/ports/aiProvider.js";
import type { PrismaClient } from "../../generated/prisma/client.js";
import type { NewReviewItem, ReviewService } from "../reviews/reviews.service.js";
import type { FullSession } from "./conversation.dto.js";
import { aiReportSchema, type AIReport } from "./conversation.schemas.js";
import { reportInstruction } from "./prompt.js";

/** Báo cáo cuối buổi: số liệu lấy từ dữ liệu thật, phần nhận xét do AI viết từ bản ghi hội thoại. */
export class ReportGenerator {
  readonly #db: PrismaClient;
  readonly #ai: AIProvider;
  readonly #reviews: ReviewService;

  constructor(db: PrismaClient, ai: AIProvider, reviews: ReviewService) {
    this.#db = db;
    this.#ai = ai;
    this.#reviews = reviews;
  }

  async find(session: FullSession) {
    const saved = await this.#db.sessionReport.findUnique({ where: { sessionId: session.id } });
    return saved && this.#toDto(session, saved.content as AIReport | null);
  }

  async getOrCreate(session: FullSession) {
    const saved = await this.find(session);
    if (saved) return saved;

    // Người học chưa nói gì thì không nhờ AI, vì không có gì để nhận xét.
    const spoke = session.messages.some((m) => m.role === "LEARNER");
    const content = spoke ? await this.#write(session) : null;
    await this.#db.sessionReport.create({
      data: { sessionId: session.id, content: content ?? {} },
    });
    await this.#reviews.addFromSession(session.userId, session.id, reviewItems(session, content));
    return this.#toDto(session, content);
  }

  async #write(session: FullSession): Promise<AIReport> {
    const transcript = session.messages
      .map((m) => `${m.role === "LEARNER" ? "Learner" : "Partner"}: ${m.content}`)
      .join("\n");
    const report = await this.#ai.generateObject(
      {
        systemInstruction: reportInstruction,
        messages: [
          {
            role: "learner",
            text: `Level: ${session.level}\nObjectives: ${session.objectives.join("; ") || "none"}\n\nTranscript:\n${transcript}`,
          },
        ],
      },
      aiReportSchema,
    );

    // Loại bỏ mọi nội dung AI nêu ra mà không có trong buổi nói thật.
    const learnerText = session.messages
      .filter((m) => m.role === "LEARNER")
      .map((m) => m.content)
      .join("\n");
    return {
      ...report,
      objectives: report.objectives
        .filter(({ objective }) => session.objectives.includes(objective))
        .map((o) => ({ ...o, achieved: o.achieved && containsPhrase(learnerText, o.evidence) })),
      vocabulary: report.vocabulary.filter((v) => containsPhrase(transcript, v.term)).slice(0, 8),
      naturalPhrases: report.naturalPhrases
        .filter((p) => containsPhrase(learnerText, p.original))
        .slice(0, 4),
    };
  }

  #toDto(session: FullSession, content: AIReport | null) {
    const learnerMessages = session.messages.filter((m) => m.role === "LEARNER");
    const corrections = learnerMessages.flatMap((m) =>
      m.feedbacks.map(({ messageId: _, ...feedback }) => feedback),
    );
    const weakWords = uniqueWeakWords(session);
    const written = content && "summaryVi" in content ? content : null;
    return {
      sessionId: session.id,
      title: session.title,
      startedAt: session.startedAt,
      durationSeconds: Math.round(
        activeSeconds([
          session.startedAt,
          ...session.messages.map((m) => m.createdAt),
          session.endedAt ?? new Date(),
        ]),
      ),
      learnerTurns: learnerMessages.length,
      learnerWords: learnerMessages.reduce((n, m) => n + m.content.split(/\s+/).length, 0),
      practicePoints: corrections.length + weakWords.length,
      corrections,
      weakWords,
      written,
    };
  }
}

function uniqueWeakWords(session: FullSession): string[] {
  return [...new Set(session.messages.flatMap((m) => m.weakWords))].slice(0, 12);
}

function sentenceWith(text: string, phrase: string): string {
  const sentences = text.split(/(?<=[.?!])\s+/);
  return sentences.find((sentence) => containsPhrase(sentence, phrase)) ?? text;
}

function reviewItems(session: FullSession, content: AIReport | null): NewReviewItem[] {
  return [
    // Ôn cả câu thay vì một từ rời, để người học nhớ được ngữ cảnh.
    ...session.messages.flatMap((m) =>
      m.feedbacks.map((f) => ({
        kind: f.category,
        prompt: sentenceWith(m.content, f.original),
        answer: f.natural,
        note: `${f.original} → ${f.corrected}. ${f.explanation}`,
      })),
    ),
    ...(content?.vocabulary ?? []).map((v) => ({
      kind: "VOCABULARY" as const,
      prompt: v.meaningVi,
      answer: v.term,
      note: v.example,
    })),
    ...(content?.naturalPhrases ?? []).map((p) => ({
      kind: "EXPRESSION" as const,
      prompt: p.original,
      answer: p.better,
      note: p.noteVi,
    })),
    ...uniqueWeakWords(session).map((word) => ({
      kind: "PRONUNCIATION" as const,
      prompt: word,
      answer: word,
      note: "Azure chấm từ này thấp trong buổi nói. Hãy nghe mẫu rồi đọc lại.",
    })),
  ];
}
