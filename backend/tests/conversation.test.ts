import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import { loadEnv } from "../src/config/env.js";
import { GeminiProvider } from "../src/providers/llm/gemini.provider.js";

const KEY = "key-gemini-gia";
const learner = (text: string) => ({ role: "learner", text });

// Gemini được thay bằng fetch giả: test không cần key và không tốn hạn mức.
function send(messages: unknown, key: string | undefined = KEY) {
  const app = createApp(
    { FRONTEND_ORIGIN: "http://localhost:5173" },
    {
      speechTokenProvider: { issueToken: async () => ({ token: "token-gia", region: "eastus" }) },
      aiProvider: new GeminiProvider(key, "model-gia", [0, 0]),
    },
  );
  return request(app).post("/api/v1/conversation/reply").send({ messages });
}

function geminiReply(reply: unknown, finishReason = "STOP") {
  const text = typeof reply === "string" ? reply : JSON.stringify(reply);
  return Response.json({ candidates: [{ finishReason, content: { parts: [{ text }] } }] });
}

const feedback = (original: string, corrected: string) => ({
  category: "grammar",
  original,
  corrected,
  explanationVi: "Dùng quá khứ đơn.",
});

let log: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  log = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("POST /api/v1/conversation/reply", () => {
  it("gửi đủ lịch sử và trả lời kèm góp ý", async () => {
    const item = feedback("Yesterday I go", "Yesterday I went");
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) =>
      geminiReply({ assistantText: "What did you buy?", feedback: [item] }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await send([
      learner("Hi"),
      { role: "assistant", text: "Hello!" },
      learner("Yesterday I go to the market."),
    ]);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ assistantText: "What did you buy?", feedback: [item] });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toContain("/models/model-gia:generateContent");
    expect(url).not.toContain(KEY);
    const sent = JSON.parse(String(init.body));
    expect(sent.contents.map((c: { role: string }) => c.role)).toEqual(["user", "model", "user"]);
  });

  it("bỏ góp ý trích câu người học không nói hoặc không sửa gì", async () => {
    vi.stubGlobal("fetch", async () =>
      geminiReply({
        assistantText: "Nice!",
        feedback: [feedback("She don't like", "She doesn't like"), feedback("I am fine", "I am fine.")],
      }),
    );
    const res = await send([learner("I am fine")]);
    expect(res.body.feedback).toEqual([]);
  });

  it.each([
    ["trống", []],
    ["tin cuối không phải của người học", [{ role: "assistant", text: "Hi" }]],
    ["quá dài", [learner("a".repeat(2_001))]],
    ["sai kiểu", "hello"],
  ])("từ chối tin nhắn %s, không gọi Gemini", async (_name, messages) => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const res = await send(messages);
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("báo chưa cấu hình khi thiếu key", async () => {
    const res = await send([learner("Hi")], "");
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe("AI_NOT_CONFIGURED");
  });

  it.each([
    [400, "API key not valid.", 502, "AI_KEY_REJECTED"],
    [400, "Invalid argument", 502, "AI_ERROR"],
    [403, "Denied", 502, "AI_KEY_REJECTED"],
    [404, "Not found", 502, "AI_MODEL_NOT_FOUND"],
    [429, "Quota", 429, "AI_QUOTA"],
    [503, "Overloaded", 503, "AI_OVERLOADED"],
  ])("Gemini trả %i (%s) thì API trả %i %s", async (gemini, message, status, code) => {
    vi.stubGlobal("fetch", async () => Response.json({ error: { message } }, { status: gemini }));
    const res = await send([learner("Hi")]);
    expect(res.status).toBe(status);
    expect(res.body.error.code).toBe(code);
    expect(res.text).not.toContain(message);
    expect(res.text + JSON.stringify(log.mock.calls)).not.toContain(KEY);
  });

  it("tự thử lại khi Gemini quá tải tạm thời", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 503 }))
      .mockResolvedValueOnce(geminiReply({ assistantText: "Hello!", feedback: [] }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await send([learner("Hi")]);
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it.each([
    [503, 3],
    [429, 1],
  ])("Gemini luôn trả %i thì chỉ gọi %i lần", async (status, calls) => {
    const fetchMock = vi.fn(async () => new Response("", { status }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await send([learner("Hi")]);
    expect(res.status).toBe(status);
    expect(fetchMock).toHaveBeenCalledTimes(calls);
  });

  it.each([
    ["JSON bị cắt", '{"assistantText": "He', "MAX_TOKENS", 502, "AI_BAD_RESPONSE"],
    ["thiếu trường", { feedback: [] }, "STOP", 502, "AI_BAD_RESPONSE"],
    ["bị chặn", "", "SAFETY", 422, "AI_BLOCKED"],
  ])("không bịa câu trả lời khi %s", async (_name, reply, finishReason, status, code) => {
    vi.stubGlobal("fetch", async () => geminiReply(reply, finishReason));
    const res = await send([learner("Hi")]);
    expect(res.status).toBe(status);
    expect(res.body.error.code).toBe(code);
  });

  it.each([
    [new DOMException("timeout", "TimeoutError"), 504, "AI_TIMEOUT"],
    [new TypeError("fetch failed"), 502, "AI_UNREACHABLE"],
  ])("báo lỗi có thể thử lại khi %s", async (error, status, code) => {
    vi.stubGlobal("fetch", async () => {
      throw error;
    });
    const res = await send([learner("Hi")]);
    expect(res.status).toBe(status);
    expect(res.body.error).toMatchObject({ code, retryable: true });
  });
});

it("từ chối tên model có ký tự lạ", () => {
  expect(() => loadEnv({ GEMINI_MODEL: "../evil" })).toThrow(/MODEL/);
});
