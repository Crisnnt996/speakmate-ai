import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import { loadEnv } from "../src/config/env.js";
import { AzureSpeechTokenProvider } from "../src/providers/speech/azureSpeechToken.provider.js";

const KEY = "key-bi-mat-gia";

// Azure được thay bằng fetch giả: test không cần key và không tốn hạn mức.
function requestToken(key: string | undefined = KEY) {
  const app = createApp(
    { FRONTEND_ORIGIN: "http://localhost:5173" },
    {
      speechTokenProvider: new AzureSpeechTokenProvider(key, "eastus"),
      aiProvider: { generateReply: async () => ({ assistantText: "Hi!", feedback: [] }) },
    },
  );
  return request(app).post("/api/v1/speech/token");
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("POST /api/v1/speech/token", () => {
  it("trả token và region, không trả key", async () => {
    const fetchMock = vi.fn(async (_url: string) => new Response("token-ngan-han"));
    vi.stubGlobal("fetch", fetchMock);

    const res = await requestToken();

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ token: "token-ngan-han", region: "eastus" });
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "https://eastus.api.cognitive.microsoft.com/sts/v1.0/issueToken",
    );
  });

  it("báo chưa cấu hình khi thiếu key, không gọi Azure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const res = await requestToken("");

    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe("SPEECH_NOT_CONFIGURED");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    [401, 502, "SPEECH_KEY_REJECTED"],
    [429, 429, "SPEECH_QUOTA"],
    [500, 502, "SPEECH_ERROR"],
  ])("Azure trả %i thì API trả %i %s, không lộ key", async (azure, status, code) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", async () => new Response("loi", { status: azure }));

    const res = await requestToken();

    expect(res.status).toBe(status);
    expect(res.body.error.code).toBe(code);
    expect(res.text + JSON.stringify(log.mock.calls)).not.toContain(KEY);
  });

  it("báo lỗi có thể thử lại khi mất mạng", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("fetch failed");
    });

    const res = await requestToken();

    expect(res.status).toBe(502);
    expect(res.body.error).toMatchObject({ code: "SPEECH_UNREACHABLE", retryable: true });
  });
});

describe("cấu hình Azure Speech", () => {
  it("coi giá trị trống là chưa cấu hình", () => {
    const env = loadEnv({ AZURE_SPEECH_KEY: "", AZURE_SPEECH_REGION: "" });
    expect(env.AZURE_SPEECH_KEY).toBeUndefined();
    expect(env.AZURE_SPEECH_REGION).toBeUndefined();
  });

  it("từ chối region sai dạng", () => {
    expect(() => loadEnv({ AZURE_SPEECH_REGION: "evil.com/" })).toThrow(/REGION/);
  });
});
