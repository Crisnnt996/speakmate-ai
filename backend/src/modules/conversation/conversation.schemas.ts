import { z } from "zod";
import { feedbackModeSchema, idSchema, levelSchema, personaSchema } from "../../common/validate.js";

const settings = { level: levelSchema, feedbackMode: feedbackModeSchema };

export const startSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("FREE"), persona: personaSchema, ...settings }),
  z.object({ mode: z.literal("GUIDED"), topicId: z.string().max(50), ...settings }),
  z.object({
    mode: z.literal("CUSTOM"),
    request: z.string().trim().min(10, "Hãy mô tả tình huống rõ hơn một chút").max(3_000),
    attachmentId: idSchema.optional(),
    ...settings,
  }),
]);

export const turnSchema = z.object({
  clientTurnId: idSchema,
  text: z.string().trim().min(1).max(2_000),
  attachmentId: idSchema.optional(),
  weakWords: z.array(z.string().max(50)).max(20).default([]),
});

export const videoAnswerSchema = z.object({ proposalId: idSchema, accepted: z.boolean() });

const text = z.string().trim().min(1);

/** Kế hoạch buổi luyện do AI thiết kế từ yêu cầu của người học. */
export const planSchema = z.object({
  title: text,
  persona: personaSchema,
  aiRole: text,
  scenario: text,
  objectives: z.array(text).min(2).max(4),
  vocabulary: z.array(text).min(4).max(8),
  questions: z.array(text).min(3).max(6),
});

/** Phần báo cáo do AI viết; số liệu thời gian, số lượt và lỗi do hệ thống tự tính. */
export const aiReportSchema = z.object({
  summaryVi: text,
  strengthVi: text,
  objectives: z.array(z.object({ objective: text, achieved: z.boolean(), evidence: z.string() })),
  vocabulary: z.array(z.object({ term: text, meaningVi: text, example: z.string() })),
  naturalPhrases: z.array(z.object({ original: text, better: text, noteVi: z.string() })),
  listening: z.object({
    passage: text,
    question: text,
    options: z.array(text).length(3),
    answerIndex: z.number().int().min(0).max(2),
  }),
  speaking: z.object({ situationVi: text, openingLine: text }),
});
export type AIReport = z.infer<typeof aiReportSchema>;
