import { setTimeout as delay } from "node:timers/promises";
import { z } from "zod";
import { AppError } from "../../common/appError.js";
import type { AIProvider, AIReply, ConversationInput } from "../../domain/ports/aiProvider.js";

const TIMEOUT_MS = 30_000; // Tính cho cả các lần thử lại.
const RETRY_DELAYS_MS = [1_000, 2_000]; // Chỉ thử lại khi Gemini báo quá tải (503).
const MAX_OUTPUT_TOKENS = 2_048;

const replySchema = z.object({
  assistantText: z.string().trim().min(1),
  feedback: z.array(
    z.object({
      category: z.enum(["grammar", "vocabulary"]),
      original: z.string(),
      corrected: z.string(),
      explanationVi: z.string(),
    }),
  ),
});

// Gemini chỉ hỗ trợ một phần JSON Schema, nên khai báo riêng bản đơn giản cho nó.
// Kết quả trả về vẫn luôn được kiểm tra lại bằng replySchema.
const text = (description: string) => ({ type: "string", description });
const geminiReplySchema = {
  type: "object",
  properties: {
    assistantText: text("Your spoken English reply to the learner."),
    feedback: {
      type: "array",
      maxItems: 2,
      items: {
        type: "object",
        properties: {
          category: { type: "string", enum: ["grammar", "vocabulary"] },
          original: text("Exact words copied from the learner's last message."),
          corrected: text("Corrected version of those words."),
          explanationVi: text("Short explanation in Vietnamese."),
        },
        required: ["category", "original", "corrected", "explanationVi"],
      },
    },
  },
  required: ["assistantText", "feedback"],
};

const responseSchema = z.object({
  candidates: z
    .array(
      z.object({
        finishReason: z.string().optional(),
        content: z
          .object({
            parts: z
              .array(z.object({ text: z.string().optional(), thought: z.boolean().optional() }))
              .optional(),
          })
          .optional(),
      }),
    )
    .optional(),
  promptFeedback: z.object({ blockReason: z.string().optional() }).optional(),
});

const BLOCKED = new Set(["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "RECITATION"]);

export class GeminiProvider implements AIProvider {
  readonly #key: string | undefined;
  readonly #model: string | undefined;
  readonly #retryDelays: readonly number[];

  constructor(
    key: string | undefined,
    model: string | undefined,
    retryDelays: readonly number[] = RETRY_DELAYS_MS,
  ) {
    this.#key = key;
    this.#model = model;
    this.#retryDelays = retryDelays;
  }

  async generateReply(input: ConversationInput): Promise<AIReply> {
    const key = this.#key;
    if (!key || !this.#model) {
      throw new AppError(
        503,
        "AI_NOT_CONFIGURED",
        "Chưa cấu hình Gemini. Hãy điền key và model vào backend/.env.",
        false,
      );
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.#model}:generateContent`;
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    let response: Response;
    let body: unknown;
    try {
      const send = () =>
        fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: input.systemInstruction }] },
            contents: input.messages.map((message) => ({
              role: message.role === "learner" ? "user" : "model",
              parts: [{ text: message.text }],
            })),
            generationConfig: {
              maxOutputTokens: MAX_OUTPUT_TOKENS,
              responseMimeType: "application/json",
              responseJsonSchema: geminiReplySchema,
            },
          }),
          signal,
        });
      response = await send();
      for (const wait of this.#retryDelays) {
        if (response.status !== 503) break;
        await response.body?.cancel();
        await delay(wait, undefined, { signal });
        response = await send();
      }
      body = parseJson(await response.text());
    } catch (cause) {
      // Kiểm tra signal vì hết giờ trong lúc chờ thử lại sẽ báo AbortError, không phải TimeoutError.
      if (signal.aborted || (cause instanceof DOMException && cause.name === "TimeoutError")) {
        throw new AppError(504, "AI_TIMEOUT", "Gemini trả lời quá lâu. Hãy thử lại.", true);
      }
      throw new AppError(
        502,
        "AI_UNREACHABLE",
        "Không kết nối được Gemini. Hãy kiểm tra mạng.",
        true,
        cause,
      );
    }

    if (!response.ok) throw toAppError(response.status, body);
    return readReply(body);
  }
}

function toAppError(status: number, body: unknown): AppError {
  // Lý do từ Google chỉ ghi vào log của server, không gửi cho trình duyệt.
  const parsed = z.object({ error: z.object({ message: z.string() }) }).safeParse(body);
  const reason = parsed.success ? parsed.data.error.message : undefined;

  // Google trả 400 (không phải 401) khi key sai.
  if (status === 401 || status === 403 || (status === 400 && /api key/i.test(reason ?? ""))) {
    return new AppError(502, "AI_KEY_REJECTED", "Gemini từ chối key. Hãy kiểm tra lại key.", false, reason);
  }
  if (status === 404) {
    return new AppError(502, "AI_MODEL_NOT_FOUND", "Không tìm thấy model Gemini đã cấu hình.", false, reason);
  }
  if (status === 429) {
    return new AppError(429, "AI_QUOTA", "Gemini đã hết hạn mức. Hãy thử lại sau.", true, reason);
  }
  if (status === 503) {
    return new AppError(503, "AI_OVERLOADED", "Gemini đang quá tải. Hãy thử lại sau ít phút.", true, reason);
  }
  return new AppError(502, "AI_ERROR", `Gemini báo lỗi ${status}.`, status >= 500, reason);
}

function readReply(body: unknown): AIReply {
  const response = responseSchema.safeParse(body);
  const candidate = response.data?.candidates?.[0];
  if (response.data?.promptFeedback?.blockReason || BLOCKED.has(candidate?.finishReason ?? "")) {
    throw new AppError(
      422,
      "AI_BLOCKED",
      "Gemini không trả lời nội dung này. Hãy nói sang chuyện khác.",
      false,
    );
  }

  const json = (candidate?.content?.parts ?? [])
    .filter((part) => !part.thought)
    .map((part) => part.text ?? "")
    .join("");
  const reply = replySchema.safeParse(parseJson(json));
  if (!reply.success) {
    throw new AppError(
      502,
      "AI_BAD_RESPONSE",
      "Gemini trả lời không đúng định dạng. Hãy thử lại.",
      true,
      `finishReason=${candidate?.finishReason ?? "không có"}`,
    );
  }
  return reply.data;
}

function parseJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}
