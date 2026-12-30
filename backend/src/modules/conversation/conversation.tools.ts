import { z } from "zod";
import type { AITool, AIToolCall } from "../../domain/ports/aiProvider.js";
import { FeedbackCategory } from "../../generated/prisma/enums.js";

const MAX_IMAGES = 3;

const replyArgs = z.object({
  text: z.string().trim().min(1).describe("What you say aloud to the learner, in English."),
  // Buộc AI bám vào câu cuối; nếu không, nó sửa lại cả các câu cũ và trả lời chậm hơn.
  checkedMessage: z
    .string()
    .optional()
    .describe("Copy only the learner's very last message. Feedback is about this text and nothing else."),
  feedback: z
    .array(
      z.object({
        category: z.enum(FeedbackCategory),
        original: z.string().describe("Exact words copied from the learner's last message."),
        corrected: z.string().describe("The corrected version of those words."),
        natural: z.string().describe("A more natural way a fluent speaker would say the whole idea."),
        explanationVi: z.string().describe("One short explanation in Vietnamese."),
        important: z.boolean(),
      }),
    )
    .describe("Real mistakes inside checkedMessage only. Empty when there are none."),
});

const imageArgs = z.object({
  subjects: z
    .array(z.string())
    .describe("1 to 3 exact titles of English Wikipedia articles, e.g. 'Eiffel Tower', 'Bánh mì'."),
});

const videoArgs = z.object({
  query: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .describe("English YouTube search query suited to the topic and the learner's level."),
});

const videoAnswerArgs = z.object({
  answer: z
    .enum(["AGREES", "REFUSES", "NO_ANSWER"])
    .describe(
      "AGREES only for a clear yes to watching the video. NO_ANSWER for anything else, such as a comment on the same subject or a new topic.",
    ),
});

const reply: AITool = {
  name: "reply",
  description: "Speak to the learner and record corrections. Required exactly once in every response.",
  args: replyArgs,
};
const showImages: AITool = {
  name: "show_images",
  description: "Find real photos and show them to the learner now.",
  args: imageArgs,
};
const proposeVideo: AITool = {
  name: "propose_video",
  description: "Offer a short video. It is only searched and shown after the learner agrees.",
  args: videoArgs,
};
const answerVideo: AITool = {
  name: "record_video_answer",
  description: "Record how the learner's last message answers your offer of a video.",
  args: videoAnswerArgs,
};

export const replyOnly = [reply];

export function toolsFor(videoPending: boolean): AITool[] {
  return videoPending
    ? [reply, showImages, answerVideo]
    : [reply, showImages, proposeVideo];
}

export interface TurnPlan {
  reply: z.infer<typeof replyArgs> | null;
  imageSubjects: string[];
  videoQuery: string | null;
  videoAnswer: "ACCEPTED" | "DECLINED" | null;
}

/** Kiểm tra mọi tham số AI đưa ra; lệnh lạ hoặc sai định dạng bị bỏ qua. */
export function readToolCalls(calls: AIToolCall[], videoPending: boolean): TurnPlan {
  const find = <S extends z.ZodType>(name: string, schema: S): z.output<S> | undefined => {
    const call = calls.find((c) => c.name === name);
    return call && schema.safeParse(call.args).data;
  };
  const answer = videoPending ? find(answerVideo.name, videoAnswerArgs)?.answer : undefined;
  return {
    reply: find(reply.name, replyArgs) ?? null,
    imageSubjects: (find(showImages.name, imageArgs)?.subjects ?? [])
      .map((subject) => subject.trim().slice(0, 100))
      .filter(Boolean)
      .slice(0, MAX_IMAGES),
    videoQuery: (!videoPending && find(proposeVideo.name, videoArgs)?.query) || null,
    videoAnswer: answer === "AGREES" ? "ACCEPTED" : answer === "REFUSES" ? "DECLINED" : null,
  };
}
