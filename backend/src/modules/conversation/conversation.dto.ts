import type { Prisma } from "../../generated/prisma/client.js";

export const sessionInclude = {
  messages: {
    orderBy: { turnIndex: "asc" },
    include: { feedbacks: true, media: true, videoProposal: true },
  },
} satisfies Prisma.ConversationSessionInclude;

export type FullSession = Prisma.ConversationSessionGetPayload<{ include: typeof sessionInclude }>;
type FullMessage = FullSession["messages"][number];

/** Góp ý được hiện ngay hay để dành đến cuối buổi, tùy chế độ người học chọn. */
function visibleFeedback(session: FullSession, message: FullMessage) {
  if (session.status !== "ACTIVE" || session.feedbackMode === "ACCURACY") return message.feedbacks;
  if (session.feedbackMode === "BALANCED") return message.feedbacks.filter((f) => f.important);
  return [];
}

export function toMessageDto(session: FullSession, message: FullMessage) {
  const showWeakWords = session.status !== "ACTIVE" || session.feedbackMode === "ACCURACY";
  return {
    id: message.id,
    role: message.role,
    text: message.content,
    attachmentId: message.attachmentId,
    weakWords: showWeakWords ? message.weakWords : [],
    feedback: visibleFeedback(session, message).map(({ messageId: _, ...feedback }) => feedback),
    media: message.media.map(({ messageId: _, ...media }) => media),
    videoProposal: message.videoProposal && {
      id: message.videoProposal.id,
      status: message.videoProposal.status,
    },
  };
}

export function toSessionDto(session: FullSession) {
  const { userId: _, questions: __, messages, ...rest } = session;
  return { ...rest, messages: messages.map((message) => toMessageDto(session, message)) };
}
