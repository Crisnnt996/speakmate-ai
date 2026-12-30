import { describe, expect, it } from "vitest";
import { activeSeconds } from "../src/common/activeTime.js";
import { containsPhrase } from "../src/common/text.js";
import { loadEnv } from "../src/config/env.js";
import { nextReview } from "../src/modules/reviews/schedule.js";
import { topics } from "../src/modules/topics/topics.data.js";

const DATABASE_URL = "postgresql://a:b@localhost:5432/c";

describe("loadEnv", () => {
  it("dùng giá trị mặc định và coi dòng trống là chưa cấu hình", () => {
    expect(loadEnv({ DATABASE_URL, AZURE_SPEECH_KEY: "" })).toMatchObject({
      PORT: 3000,
      AZURE_SPEECH_KEY: undefined,
    });
  });

  it.each([
    [{}, /DATABASE_URL/],
    [{ DATABASE_URL, PORT: "abc" }, /PORT/],
    [{ DATABASE_URL, AZURE_SPEECH_REGION: "evil.com/" }, /REGION/],
    [{ DATABASE_URL, GEMINI_MODELS: "ok,../evil" }, /MODEL/],
  ])("báo lỗi rõ khi cấu hình sai (%#)", (env, message) => {
    expect(() => loadEnv(env)).toThrow(message);
  });
});

it("containsPhrase so theo từ trọn vẹn, bỏ qua dấu câu và hoa thường", () => {
  expect(containsPhrase("Yesterday, I GO home. I don’t know", "i go")).toBe(true);
  expect(containsPhrase("I don’t know", "I don't")).toBe(true);
  expect(containsPhrase("I am going", "go")).toBe(false);
  expect(containsPhrase("Hello", "...")).toBe(false);
});

it("activeSeconds không tính trọn những lúc người học bỏ đi lâu", () => {
  const at = (seconds: number) => new Date(seconds * 1000);
  expect(activeSeconds([at(0), at(10), at(40)])).toBe(40);
  expect(activeSeconds([at(0), at(10), at(8000)])).toBe(190);
});

it("nextReview giãn dần 3, 7, 14, 30 ngày và quay về 1 ngày khi quên", () => {
  const now = new Date("2026-01-01T00:00:00Z");
  const days = (stage: number, ok: boolean) =>
    (nextReview(stage, ok, now).dueAt.getTime() - now.getTime()) / 86_400_000;
  expect([0, 1, 2, 3, 4].map((stage) => days(stage, true))).toEqual([3, 7, 14, 30, 30]);
  expect(days(3, false)).toBe(1);
});

it("có đủ 8 chủ đề của đề bài, mỗi chủ đề đủ mục tiêu và từ vựng", () => {
  expect(new Set(topics.map((topic) => topic.id)).size).toBe(8);
  for (const topic of topics) {
    expect(topic.objectives.length).toBeGreaterThanOrEqual(3);
    expect(topic.vocabulary.length).toBeGreaterThanOrEqual(5);
  }
});
