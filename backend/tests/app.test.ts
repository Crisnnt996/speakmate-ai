import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { loadEnv } from "../src/config/env.js";

const origin = "http://localhost:5173";
const app = createApp(
  { FRONTEND_ORIGIN: origin },
  {
    speechTokenProvider: { issueToken: async () => ({ token: "token-gia", region: "eastus" }) },
    aiProvider: { generateReply: async () => ({ assistantText: "Hi!", feedback: [] }) },
  },
);

describe("app", () => {
  it("trả trạng thái ok ở /api/health và cho phép frontend gọi", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
    expect(res.headers["access-control-allow-origin"]).toBe(origin);
  });

  it("trả lỗi 404 đúng định dạng chung", async () => {
    const res = await request(app).get("/api/khong-ton-tai");
    expect(res.status).toBe(404);
    expect(res.body.error).toMatchObject({ code: "NOT_FOUND", retryable: false });
    expect(res.body.error.requestId).toEqual(expect.any(String));
  });

  it("trả 400 khi JSON sai cú pháp, không lộ stack trace", async () => {
    const res = await request(app)
      .post("/api/health")
      .set("Content-Type", "application/json")
      .send("{sai");
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("BAD_REQUEST");
    expect(res.text).not.toContain("SyntaxError");
  });
});

describe("loadEnv", () => {
  it("dùng giá trị mặc định khi thiếu biến", () => {
    expect(loadEnv({})).toEqual({ PORT: 3000, FRONTEND_ORIGIN: origin });
  });

  it("báo lỗi khi PORT không hợp lệ", () => {
    expect(() => loadEnv({ PORT: "abc" })).toThrow(/PORT/);
  });
});
