import { setTimeout as delay } from "node:timers/promises";
import { z } from "zod";
import { AppError } from "../../common/appError.js";
import type { AIProvider, AIRequest, AITool, AIToolCall } from "../../domain/ports/aiProvider.js";

const TIMEOUT_MS = 30_000; // Tính cho cả các lần thử lại.
const RETRY_DELAYS_MS = [1_000, 2_000]; // Chỉ thử lại khi Gemini báo quá tải (503).
const MAX_OUTPUT_TOKENS = 4_096;
const BLOCKED = new Set(["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "RECITATION"]);

const partSchema = z.object({
  text: z.string().optional(),
  thought: z.boolean().optional(),
  functionCall: z.object({ name: z.string(), args: z.unknown().optional() }).optional(),
});
type Part = z.infer<typeof partSchema>;

const responseSchema = z.object({
  candidates: z
    .array(
      z.object({
        finishReason: z.string().optional(),
        content: z.object({ parts: z.array(partSchema).optional() }).optional(),
      }),
    )
    .optional(),
  promptFeedback: z.object({ blockReason: z.string().optional() }).optional(),
});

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

  async callTools(request: AIRequest, tools: AITool[]): Promise<AIToolCall[]> {
    const parts = await this.#generate(request, {
      tools: [
        {
          functionDeclarations: tools.map((tool) => ({
            name: tool.name,
            description: tool.description,
            parametersJsonSchema: toJsonSchema(tool.args),
          })),
        },
      ],
      toolConfig: { functionCallingConfig: { mode: "ANY" } },
      generationConfig: { maxOutputTokens: MAX_OUTPUT_TOKENS },
    });
    return parts.flatMap(({ functionCall }) =>
      functionCall ? [{ name: functionCall.name, args: functionCall.args ?? {} }] : [],
    );
  }

  async generateObject<S extends z.ZodType>(request: AIRequest, schema: S): Promise<z.output<S>> {
    const parts = await this.#generate(request, {
      generationConfig: {
        maxOutputTokens: MAX_OUTPUT_TOKENS,
        responseMimeType: "application/json",
        responseJsonSchema: toJsonSchema(schema),
      },
    });
    const text = parts.map((part) => (part.thought ? "" : (part.text ?? ""))).join("");
    const result = schema.safeParse(parseJson(text));
    if (!result.success) throw badResponse(z.prettifyError(result.error));
    return result.data;
  }

  async #generate(request: AIRequest, options: object): Promise<Part[]> {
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
    const payload = JSON.stringify({
      systemInstruction: { parts: [{ text: request.systemInstruction }] },
      contents: request.messages.map(({ role, text, file }) => ({
        role: role === "learner" ? "user" : "model",
        parts: [
          ...(file
            ? [
                {
                  inlineData: {
                    mimeType: file.mimeType,
                    data: Buffer.from(file.data).toString("base64"),
                  },
                },
              ]
            : []),
          { text },
        ],
      })),
      ...options,
    });
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    const send = () =>
      fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: payload,
        signal,
      });

    let response: Response;
    let body: unknown;
    try {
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
    return readParts(body);
  }
}

function readParts(body: unknown): Part[] {
  const response = responseSchema.safeParse(body);
  const candidate = response.data?.candidates?.[0];
  if (response.data?.promptFeedback?.blockReason || BLOCKED.has(candidate?.finishReason ?? "")) {
    throw new AppError(
      422,
      "AI_BLOCKED",
      "AI không trả lời nội dung này. Hãy nói sang chuyện khác.",
      false,
    );
  }
  const parts = candidate?.content?.parts;
  if (!parts?.length) throw badResponse(`finishReason=${candidate?.finishReason ?? "không có"}`);
  return parts;
}

export function badResponse(reason: string): AppError {
  return new AppError(
    502,
    "AI_BAD_RESPONSE",
    "AI trả lời không đúng định dạng. Hãy thử lại.",
    true,
    reason,
  );
}

function toAppError(status: number, body: unknown): AppError {
  // Lý do từ Google chỉ ghi vào log của server, không gửi cho trình duyệt.
  const parsed = z.object({ error: z.object({ message: z.string() }) }).safeParse(body);
  const reason = parsed.success ? parsed.data.error.message : undefined;
  const fail = (code: number, name: string, message: string, retryable: boolean) =>
    new AppError(code, name, message, retryable, reason);

  // Google trả 400 (không phải 401) khi key sai.
  if (status === 401 || status === 403 || (status === 400 && /api key/i.test(reason ?? ""))) {
    return fail(502, "AI_KEY_REJECTED", "Gemini từ chối key. Hãy kiểm tra lại key.", false);
  }
  if (status === 404) {
    return fail(502, "AI_MODEL_NOT_FOUND", "Không tìm thấy model Gemini đã cấu hình.", false);
  }
  if (status === 429) {
    return fail(429, "AI_QUOTA", "Gemini đã hết hạn mức. Hãy thử lại sau.", true);
  }
  if (status === 503) {
    return fail(503, "AI_OVERLOADED", "Gemini đang quá tải. Hãy thử lại sau ít phút.", true);
  }
  return fail(502, "AI_ERROR", `Gemini báo lỗi ${status}.`, status >= 500);
}

// Gemini chỉ hỗ trợ một phần JSON Schema; các giới hạn còn lại do zod kiểm tra khi nhận kết quả.
function toJsonSchema(schema: z.ZodType): unknown {
  return z.toJSONSchema(schema, {
    io: "input",
    override: ({ jsonSchema }) => {
      delete jsonSchema.$schema;
      delete jsonSchema.minLength;
      delete jsonSchema.maxLength;
      delete jsonSchema.default;
    },
  });
}

function parseJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}
