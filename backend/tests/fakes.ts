import type { z } from "zod";
import type { AIProvider, AIRequest, AITool, AIToolCall } from "../src/domain/ports/aiProvider.js";
import type { ImageProvider, MediaResult, VideoProvider } from "../src/domain/ports/media.js";
import type { SpeechTokenProvider } from "../src/domain/ports/speechToken.js";

/** Nhà cung cấp AI giả: trả lần lượt các kết quả đã xếp sẵn và ghi lại yêu cầu nhận được. */
export class FakeAI implements AIProvider {
  readonly requests: { request: AIRequest; tools: string[] }[] = [];
  toolCalls: (AIToolCall[] | Error)[] = [];
  objects: unknown[] = [];

  async callTools(request: AIRequest, tools: AITool[]) {
    this.requests.push({ request, tools: tools.map((tool) => tool.name) });
    const next = this.toolCalls.shift() ?? [say("Tell me more.")];
    if (next instanceof Error) throw next;
    return next;
  }

  async generateObject<S extends z.ZodType>(request: AIRequest, schema: S) {
    this.requests.push({ request, tools: [] });
    const next = this.objects.shift();
    if (next instanceof Error) throw next;
    return schema.parse(next);
  }
}

export function say(text: string, feedback: object[] = []): AIToolCall {
  return { name: "reply", args: { text, feedback } };
}

export function media(externalId: string): MediaResult {
  return {
    externalId,
    title: externalId,
    description: "Mô tả thật",
    thumbnailUrl: "https://upload.wikimedia.org/x.jpg",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:x.jpg",
    author: "Tác giả",
    license: "CC BY 4.0",
  };
}

export const fakeImages: ImageProvider = {
  findImages: async (subjects) => subjects.map(media),
};
export const fakeVideos: VideoProvider = { findVideo: async () => media("dQw4w9WgXcQ") };
export const fakeSpeech: SpeechTokenProvider = {
  issueToken: async () => ({ token: "token-gia", region: "eastus" }),
};

export const report = {
  summaryVi: "Bạn đã kể về chuyến đi chợ.",
  strengthVi: "Bạn trả lời đủ ý.",
  objectives: [],
  vocabulary: [
    { term: "market", meaningVi: "chợ", example: "I go to the market" },
    { term: "spaceship", meaningVi: "tàu vũ trụ", example: "không có trong buổi nói" },
  ],
  naturalPhrases: [],
  listening: { passage: "A short talk.", question: "Who?", options: ["A", "B", "C"], answerIndex: 1 },
  speaking: { situationVi: "Kể về chợ quê bạn.", openingLine: "Tell me about it." },
};
