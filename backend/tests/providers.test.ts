import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { planSchema } from "../src/modules/conversation/conversation.schemas.js";
import { readToolCalls, toolsFor } from "../src/modules/conversation/conversation.tools.js";
import { GeminiProvider } from "../src/providers/llm/gemini.provider.js";
import { WikimediaImageProvider } from "../src/providers/media/wikimediaImage.provider.js";
import { YouTubeVideoProvider } from "../src/providers/media/youtubeVideo.provider.js";
import { AzureSpeechTokenProvider } from "../src/providers/speech/azureSpeechToken.provider.js";

const KEY = "key-bi-mat-gia";

// Mạng được thay bằng fetch giả: test không cần key và không tốn hạn mức.
beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function stubFetch(...responses: (Response | Error)[]) {
  const mock = vi.fn(async (_url: string | URL, _init?: RequestInit) => {
    const next = responses.length > 1 ? responses.shift() : responses[0];
    if (next instanceof Error) throw next;
    return next!.clone();
  });
  vi.stubGlobal("fetch", mock);
  return mock;
}

describe("GeminiProvider", () => {
  const request = { systemInstruction: "Luật", messages: [{ role: "learner" as const, text: "Hi" }] };
  const provider = (key: string | undefined = KEY, models = ["model-gia"]) => new GeminiProvider(key, models, [0, 0]);
  const answer = (parts: object[], finishReason = "STOP") =>
    Response.json({ candidates: [{ finishReason, content: { parts } }] });

  it("gửi công cụ, tệp đính kèm và đọc nhiều lệnh gọi trong một lượt", async () => {
    const mock = stubFetch(
      answer([
        { functionCall: { name: "show_images", args: { subjects: ["Paris"] } } },
        { functionCall: { name: "reply", args: { text: "Hi", feedback: [] } } },
      ]),
    );
    const file = { mimeType: "image/png", data: new Uint8Array([1, 2]) };
    const calls = await provider().callTools(
      { ...request, messages: [{ role: "learner", text: "Look", file }] },
      toolsFor(false),
    );
    expect(calls.map((c) => c.name)).toEqual(["show_images", "reply"]);
    const [url, init] = mock.mock.calls[0]!;
    expect(String(url)).not.toContain(KEY);
    const sent = JSON.parse(String(init?.body));
    expect(sent.contents[0].parts[0].inlineData).toEqual({ mimeType: "image/png", data: "AQI=" });
    expect(sent.tools[0].functionDeclarations.map((f: { name: string }) => f.name)).toEqual([
      "reply",
      "show_images",
      "propose_video",
    ]);
  });

  it("không chấp nhận dữ liệu sai schema hoặc bị cắt", async () => {
    stubFetch(answer([{ text: '{"title": "A"}' }]), answer([{ text: '{"title": ' }], "MAX_TOKENS"));
    for (let i = 0; i < 2; i++) {
      await expect(provider().generateObject(request, planSchema)).rejects.toMatchObject({
        code: "AI_BAD_RESPONSE",
      });
    }
  });

  it.each([
    [400, "API key not valid.", "AI_KEY_REJECTED"],
    [400, "Invalid argument", "AI_ERROR"],
    [403, "Denied", "AI_KEY_REJECTED"],
    [404, "Not found", "AI_MODEL_NOT_FOUND"],
    [429, "Quota", "AI_QUOTA"],
  ])("Gemini trả %i (%s) thì báo %s", async (status, message, code) => {
    stubFetch(Response.json({ error: { message } }, { status }));
    const error = await provider().callTools(request, []).catch((e: unknown) => e);
    expect(error).toMatchObject({ code });
    expect(String(error)).not.toContain(KEY);
  });

  it("thử lại khi quá tải, nhưng tối đa 3 lần gọi", async () => {
    stubFetch(new Response(null, { status: 503 }), answer([{ functionCall: { name: "reply" } }]));
    expect(await provider().callTools(request, [])).toHaveLength(1);
    const mock = stubFetch(new Response(null, { status: 503 }));
    await expect(provider().callTools(request, [])).rejects.toMatchObject({ code: "AI_OVERLOADED" });
    expect(mock).toHaveBeenCalledTimes(3);
  });

  it("một lần gọi bị treo thì bỏ và chuyển sang model dự phòng", async () => {
    const urls: string[] = [];
    vi.stubGlobal("fetch", (url: string, init: RequestInit) => {
      urls.push(url.split("/").at(-1) ?? "");
      if (urls.length > 1) return Promise.resolve(answer([{ functionCall: { name: "reply" } }]));
      return new Promise((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => reject(init.signal?.reason));
      });
    });
    const calls = await new GeminiProvider(KEY, ["chinh", "du-phong"], [0], 20).callTools(request, []);
    expect(calls).toHaveLength(1);
    expect(urls).toEqual(["chinh:generateContent", "du-phong:generateContent"]);
  });

  it("chuyển sang model dự phòng khi model chính quá tải hoặc hết hạn mức", async () => {
    for (const status of [503, 429]) {
      const mock = stubFetch(
        new Response(null, { status }),
        answer([{ functionCall: { name: "reply" } }]),
      );
      await provider(KEY, ["chinh", "du-phong"]).callTools(request, []);
      expect(mock.mock.calls.map(([url]) => String(url).split("/").at(-1))).toEqual([
        "chinh:generateContent",
        "du-phong:generateContent",
      ]);
    }
  });

  it.each([
    ["mất mạng", new TypeError("fetch failed"), "AI_UNREACHABLE"],
    ["quá lâu", new DOMException("timeout", "TimeoutError"), "AI_TIMEOUT"],
    ["nội dung bị chặn", Response.json({ promptFeedback: { blockReason: "SAFETY" } }), "AI_BLOCKED"],
  ])("báo lỗi rõ khi %s", async (_name, result, code) => {
    stubFetch(result);
    await expect(provider().callTools(request, [])).rejects.toMatchObject({ code });
  });

  it("báo chưa cấu hình khi thiếu key", async () => {
    await expect(provider("").generateObject(request, z.object({}))).rejects.toMatchObject({
      code: "AI_NOT_CONFIGURED",
    });
  });
});

describe("readToolCalls", () => {
  it("giới hạn 3 ảnh, bỏ tham số sai, không nhận lệnh video khi chưa có đề xuất", () => {
    const plan = readToolCalls(
      [
        { name: "reply", args: { text: 5 } },
        { name: "show_images", args: { subjects: ["A", " ", "B", "C", "D"] } },
        { name: "record_video_answer", args: { answer: "AGREES" } },
      ],
      false,
    );
    expect(plan).toEqual({ reply: null, imageSubjects: ["A", "B", "C"], videoQuery: null, videoAnswer: null });
  });
});

describe("WikimediaImageProvider", () => {
  const articles = Response.json({
    query: {
      pages: [
        { title: "Eiffel Tower", pageimage: "Eiffel_1.jpg" },
        { title: "Không có ảnh" },
        { title: "Bản đồ", pageimage: "Map.svg" },
      ],
    },
  });
  const files = (thumburl: string) =>
    Response.json({
      query: {
        pages: [
          {
            title: "File:Eiffel 1.jpg",
            imageinfo: [
              {
                thumburl,
                descriptionurl: "https://commons.wikimedia.org/wiki/File:Eiffel_1.jpg",
                extmetadata: {
                  Artist: { value: '<a href="x" onclick="alert(1)">Anh &amp; Em</a>' },
                  LicenseShortName: { value: "CC BY-SA 4.0" },
                },
              },
            ],
          },
        ],
      },
    });
  const find = () => new WikimediaImageProvider().findImages(["Eiffel Tower", "X"]);

  it("lấy ảnh kèm tác giả dạng chữ thuần và giấy phép, chỉ với hai lần gọi", async () => {
    const mock = stubFetch(articles, files("https://upload.wikimedia.org/a.jpg"));
    expect(await find()).toMatchObject([
      { title: "Eiffel Tower", author: "Anh & Em", license: "CC BY-SA 4.0" },
    ]);
    expect(mock).toHaveBeenCalledTimes(2);
  });

  it("từ chối địa chỉ ảnh ngoài Wikimedia", async () => {
    stubFetch(articles, files("https://evil.example/a.jpg"));
    await expect(find()).rejects.toMatchObject({ code: "MEDIA_ERROR" });
  });

  it("trả rỗng khi không có bài phù hợp, báo rõ khi bị giới hạn", async () => {
    stubFetch(Response.json({ query: { pages: [{ title: "X" }] } }));
    expect(await find()).toEqual([]);
    stubFetch(new Response("You are making too many requests", { status: 429 }));
    await expect(find()).rejects.toMatchObject({ code: "MEDIA_QUOTA" });
  });
});

describe("YouTubeVideoProvider", () => {
  it("chỉ tìm video nhúng được, không đặt key trong địa chỉ", async () => {
    const mock = stubFetch(
      Response.json({
        items: [
          {
            id: { videoId: "dQw4w9WgXcQ" },
            snippet: {
              title: "How it&#39;s made",
              description: "",
              channelTitle: "Kênh",
              thumbnails: { medium: { url: "https://i.ytimg.com/a.jpg" } },
            },
          },
        ],
      }),
    );
    const video = await new YouTubeVideoProvider(KEY).findVideo("sushi");
    expect(video).toMatchObject({ title: "How it's made", externalId: "dQw4w9WgXcQ" });
    const url = String(mock.mock.calls[0]?.[0]);
    expect(url).toContain("videoEmbeddable=true");
    expect(url).not.toContain(KEY);
  });

  it("phân biệt không có kết quả, hết hạn mức và thiếu key", async () => {
    stubFetch(Response.json({ items: [] }));
    expect(await new YouTubeVideoProvider(KEY).findVideo("x")).toBeNull();
    stubFetch(Response.json({}, { status: 403 }));
    await expect(new YouTubeVideoProvider(KEY).findVideo("x")).rejects.toMatchObject({ code: "MEDIA_QUOTA" });
    await expect(new YouTubeVideoProvider(undefined).findVideo("x")).rejects.toMatchObject({
      code: "VIDEO_NOT_CONFIGURED",
    });
  });
});

describe("AzureSpeechTokenProvider", () => {
  it("đổi key lấy token ngắn hạn", async () => {
    const mock = stubFetch(new Response("token-ngan-han"));
    const token = await new AzureSpeechTokenProvider(KEY, "eastus").issueToken();
    expect(token).toEqual({ token: "token-ngan-han", region: "eastus" });
    expect(mock.mock.calls[0]?.[0]).toBe("https://eastus.api.cognitive.microsoft.com/sts/v1.0/issueToken");
  });

  it.each([
    [new Response("", { status: 401 }), "SPEECH_KEY_REJECTED"],
    [new Response("", { status: 429 }), "SPEECH_QUOTA"],
    [new Response("", { status: 500 }), "SPEECH_ERROR"],
    [new TypeError("fetch failed"), "SPEECH_UNREACHABLE"],
  ])("báo đúng loại lỗi (%#)", async (result, code) => {
    stubFetch(result);
    await expect(new AzureSpeechTokenProvider(KEY, "eastus").issueToken()).rejects.toMatchObject({ code });
  });

  it("báo chưa cấu hình khi thiếu key", async () => {
    await expect(new AzureSpeechTokenProvider("", "eastus").issueToken()).rejects.toMatchObject({
      code: "SPEECH_NOT_CONFIGURED",
    });
  });
});
