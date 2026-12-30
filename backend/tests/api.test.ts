import "dotenv/config";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import { AppError } from "../src/common/appError.js";
import { createPrismaClient } from "../src/database/client.js";
import { FakeAI, fakeImages, fakeSpeech, fakeVideos, report, say } from "./fakes.js";

const databaseUrl = process.env["DATABASE_URL"];
const PASSWORD = "mat-khau-thu-123";

// Chạy với PostgreSQL thật, còn AI và media là bản giả. Thiếu DATABASE_URL thì bỏ qua.
describe.skipIf(!databaseUrl)("API", () => {
  const db = createPrismaClient(databaseUrl ?? "postgresql://unused");
  const emails: string[] = [];
  let ai: FakeAI;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    ai = new FakeAI();
    app = createApp({ db, ai, images: fakeImages, videos: fakeVideos, speechTokens: fakeSpeech });
  });
  afterAll(async () => {
    // Chỉ xóa người dùng do chính các test này tạo.
    await db.user.deleteMany({ where: { email: { in: emails } } });
    await db.$disconnect();
  });

  async function newUser() {
    const email = `test-${randomUUID()}@example.test`;
    emails.push(email);
    const agent = request.agent(app);
    await agent.post("/api/v1/auth/register").send({ email, password: PASSWORD, name: "Lan" }).expect(201);
    return { agent, email };
  }
  type Agent = Awaited<ReturnType<typeof newUser>>["agent"];

  const startFree = async (agent: Agent, feedbackMode = "ACCURACY") =>
    (
      await agent
        .post("/api/v1/sessions")
        .send({ mode: "FREE", persona: "PARTNER", level: "A2", feedbackMode })
        .expect(201)
    ).body;
  const turn = (agent: Agent, id: string, text: string, extra: object = {}) =>
    agent.post(`/api/v1/sessions/${id}/messages`).send({ clientTurnId: randomUUID(), text, ...extra });

  const mistake = (original: string, corrected: string, important = true) => ({
    category: "GRAMMAR",
    original,
    corrected,
    natural: "I went to the market yesterday.",
    explanationVi: "Dùng quá khứ đơn.",
    important,
  });

  describe("tài khoản", () => {
    it("chặn người chưa đăng nhập ở mọi API riêng tư", async () => {
      for (const path of ["/users/me", "/sessions", "/reviews", "/progress"]) {
        await request(app).get(`/api/v1${path}`).expect(401);
      }
      await request(app).post("/api/v1/speech/token").expect(401);
    });

    it("đăng nhập, đăng xuất; không lưu mật khẩu và token dạng gốc", async () => {
      const { agent, email } = await newUser();
      expect((await agent.get("/api/v1/users/me").expect(200)).body).toMatchObject({ email, name: "Lan" });
      const user = await db.user.findUniqueOrThrow({ where: { email }, include: { authSessions: true } });
      expect(user.passwordHash).not.toContain(PASSWORD);

      await agent.post("/api/v1/auth/logout").expect(200);
      await agent.get("/api/v1/users/me").expect(401);

      const wrong = await agent.post("/api/v1/auth/login").send({ email, password: "sai-mat-khau" });
      const unknown = await agent
        .post("/api/v1/auth/login")
        .send({ email: "khong-co@example.test", password: PASSWORD });
      expect([wrong.status, unknown.status]).toEqual([401, 401]);
      expect(wrong.body.error.message).toBe(unknown.body.error.message);

      const login = await agent.post("/api/v1/auth/login").send({ email: email.toUpperCase(), password: PASSWORD });
      expect(login.status).toBe(200);
      const cookie = String(login.headers["set-cookie"]);
      expect(cookie).toMatch(/HttpOnly/);
      expect(cookie).toMatch(/SameSite=Lax/);
      expect(cookie).not.toContain(user.authSessions[0]?.tokenHash);
    });

    it("từ chối email trùng, mật khẩu ngắn và yêu cầu từ trang khác", async () => {
      const { agent, email } = await newUser();
      const register = (body: object) => request(app).post("/api/v1/auth/register").send(body);
      expect((await register({ email, password: PASSWORD, name: "A" })).status).toBe(409);
      expect((await register({ email: "a@b.co", password: "ngan", name: "A" })).status).toBe(400);
      await agent
        .patch("/api/v1/users/me/profile")
        .set("Origin", "https://evil.example")
        .send({ level: "C1" })
        .expect(403);
    });

    it("xóa tài khoản thì xóa hết dữ liệu", async () => {
      const { agent, email } = await newUser();
      const session = await startFree(agent);
      await agent.delete("/api/v1/users/me").send({ password: "sai" }).expect(403);
      await agent.delete("/api/v1/users/me").send({ password: PASSWORD }).expect(200);
      expect(await db.user.count({ where: { email } })).toBe(0);
      expect(await db.message.count({ where: { sessionId: session.id } })).toBe(0);
    });
  });

  describe("hội thoại", () => {
    it("lưu lượt nói, góp ý có căn cứ và gửi đủ ngữ cảnh cho AI", async () => {
      const { agent } = await newUser();
      ai.toolCalls = [
        [say("Hi Lan!")],
        [
          say("Oh, you went to the market!", [
            mistake("I go", "I went"),
            mistake("she don't like", "she doesn't like"),
            mistake("the market", "The market."),
          ]),
        ],
      ];
      const session = await startFree(agent);
      expect(session.messages).toMatchObject([{ role: "ASSISTANT", text: "Hi Lan!" }]);

      const res = await turn(agent, session.id, "Yesterday I go to the market.", { weakWords: ["market"] });
      expect(res.status).toBe(200);
      expect(res.body.messages[0].feedback).toMatchObject([{ original: "I go", corrected: "I went" }]);
      expect(res.body.messages[0].weakWords).toEqual(["market"]);
      expect(ai.requests[1]?.request.messages.map((m) => m.text).slice(1)).toEqual([
        "Hi Lan!",
        "Yesterday I go to the market.",
      ]);
    });

    it.each([
      ["FLUENCY", 0],
      ["BALANCED", 1],
      ["ACCURACY", 2],
    ])("chế độ %s hiện %i góp ý trong lúc nói, cuối buổi hiện đủ", async (mode, shown) => {
      const { agent } = await newUser();
      const session = await startFree(agent, mode);
      ai.toolCalls = [[say("Ok", [mistake("I go", "I went"), mistake("a informations", "information", false)])]];
      ai.objects = [report];
      const res = await turn(agent, session.id, "I go and get a informations");
      expect(res.body.messages[0].feedback).toHaveLength(shown);
      const end = await agent.post(`/api/v1/sessions/${session.id}/end`).expect(200);
      expect(end.body.corrections).toHaveLength(2);
    });

    it("gửi lại cùng một lượt không gọi AI hay lưu lần nữa", async () => {
      const { agent } = await newUser();
      const session = await startFree(agent);
      const clientTurnId = randomUUID();
      const first = await turn(agent, session.id, "Hello", { clientTurnId });
      const calls = ai.requests.length;
      const second = await turn(agent, session.id, "Hello", { clientTurnId });
      expect(second.body.messages).toEqual(first.body.messages);
      expect(ai.requests).toHaveLength(calls);
      expect(await db.message.count({ where: { sessionId: session.id } })).toBe(3);
    });

    it("AI lỗi thì không lưu lượt dở dang, gửi lại được", async () => {
      const { agent } = await newUser();
      const session = await startFree(agent);
      const clientTurnId = randomUUID();
      ai.toolCalls = [new AppError(504, "AI_TIMEOUT", "Quá lâu", true)];
      const failed = await turn(agent, session.id, "Hello", { clientTurnId });
      expect(failed.status).toBe(504);
      expect(failed.body.error.retryable).toBe(true);
      expect(await db.message.count({ where: { sessionId: session.id } })).toBe(1);
      expect((await turn(agent, session.id, "Hello", { clientTurnId })).status).toBe(200);
    });

    it("AI quên trả lời thì được hỏi lại, và bỏ qua lệnh lạ", async () => {
      const { agent } = await newUser();
      const session = await startFree(agent);
      ai.toolCalls = [
        [{ name: "delete_everything", args: {} }, { name: "show_images", args: { subjects: ["Eiffel Tower"] } }],
        [say("Here it is.")],
      ];
      const res = await turn(agent, session.id, "Let's talk about Paris");
      expect(res.body.messages[1]).toMatchObject({
        text: "Here it is.",
        media: [{ kind: "IMAGE", title: "Eiffel Tower", license: "CC BY 4.0" }],
      });
      expect(ai.requests.at(-1)?.tools).toEqual(["reply"]);
    });

    it("chỉ tìm video sau khi người học đồng ý", async () => {
      const { agent } = await newUser();
      const session = await startFree(agent);
      ai.toolCalls = [[say("Want to watch?"), { name: "propose_video", args: { query: "how sushi is made" } }]];
      const offer = (await turn(agent, session.id, "I'm curious about sushi")).body.messages[1];
      expect(offer).toMatchObject({ media: [], videoProposal: { status: "PENDING" } });

      const answer = { proposalId: offer.videoProposal.id, accepted: true };
      const accepted = await agent.post(`/api/v1/sessions/${session.id}/video-answer`).send(answer).expect(200);
      expect(accepted.body.messages.at(-1).media).toMatchObject([{ kind: "VIDEO", externalId: "dQw4w9WgXcQ" }]);
      await agent.post(`/api/v1/sessions/${session.id}/video-answer`).send(answer).expect(409);
    });

    it("đồng ý xem video bằng lời nói", async () => {
      const { agent } = await newUser();
      const session = await startFree(agent);
      ai.toolCalls = [
        [say("Want to watch?"), { name: "propose_video", args: { query: "sushi" } }],
        [say("Great!"), { name: "record_video_answer", args: { answer: "AGREES" } }],
      ];
      await turn(agent, session.id, "I'm curious about sushi");
      const res = await turn(agent, session.id, "Yes, please");
      expect(res.body.messages[1].media).toMatchObject([{ kind: "VIDEO" }]);
      expect(res.body.closedProposals).toMatchObject([{ status: "ACCEPTED" }]);
    });

    it("không hiện lại ảnh đã có trong buổi nói", async () => {
      const { agent } = await newUser();
      const session = await startFree(agent);
      const show = { name: "show_images", args: { subjects: ["Sushi"] } };
      ai.toolCalls = [[say("Look!"), show], [say("Nice!"), show]];
      const first = await turn(agent, session.id, "I like sushi");
      const second = await turn(agent, session.id, "Sushi is great");
      expect(first.body.messages[1].media).toHaveLength(1);
      expect(second.body.messages[1].media).toHaveLength(0);
    });

    it("chủ đề có sẵn và buổi luyện tự tạo đưa đúng kế hoạch cho AI", async () => {
      const { agent } = await newUser();
      const base = { level: "B1", feedbackMode: "BALANCED" };
      const guided = await agent.post("/api/v1/sessions").send({ ...base, mode: "GUIDED", topicId: "job-interview" });
      expect(guided.body).toMatchObject({ persona: "INTERVIEWER", aiRole: "a hiring manager" });
      expect(ai.requests.at(-1)?.request.systemInstruction).toContain("Describe a strength");
      await agent.post("/api/v1/sessions").send({ ...base, mode: "GUIDED", topicId: "khong-co" }).expect(400);

      const file = await agent.post("/api/v1/attachments").type("text/plain").send("My project: sales data").expect(201);
      ai.objects = [
        {
          title: "Phỏng vấn Data Analyst",
          persona: "INTERVIEWER",
          aiRole: "a data team lead",
          scenario: "Interview about a sales project",
          objectives: ["Explain the project", "Describe one insight"],
          vocabulary: ["dataset", "insight", "dashboard", "trend"],
          questions: ["What did you analyse?", "Why?", "What next?"],
        },
      ];
      const custom = await agent.post("/api/v1/sessions").send({
        ...base,
        mode: "CUSTOM",
        request: "Tuần tới tôi phỏng vấn vị trí Data Analyst",
        attachmentId: file.body.id,
      });
      expect(custom.status).toBe(201);
      expect(custom.body.title).toBe("Phỏng vấn Data Analyst");
      const planRequest = ai.requests.at(-2)?.request.messages[0];
      expect(Buffer.from(planRequest?.file?.data ?? []).toString()).toBe("My project: sales data");
    });

    it("người khác không xem, gửi, kết thúc hay xóa được phiên và tệp", async () => {
      const owner = await newUser();
      const other = await newUser();
      const { id } = await startFree(owner.agent);
      const file = await owner.agent.post("/api/v1/attachments").type("text/plain").send("riêng tư");
      await other.agent.get(`/api/v1/sessions/${id}`).expect(404);
      await other.agent.get(`/api/v1/sessions/${id}/report`).expect(404);
      await other.agent.post(`/api/v1/sessions/${id}/end`).expect(404);
      await other.agent.delete(`/api/v1/sessions/${id}`).expect(404);
      expect((await turn(other.agent, id, "Hi")).status).toBe(404);
      await other.agent.get(`/api/v1/attachments/${file.body.id}`).expect(404);
      const own = await startFree(other.agent);
      expect((await turn(other.agent, own.id, "Hi", { attachmentId: file.body.id })).status).toBe(400);
    });

    it("từ chối tệp giả dạng ảnh", async () => {
      const { agent } = await newUser();
      const fake = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0xff]);
      await agent.post("/api/v1/attachments").type("image/png").send(fake).expect(400);
    });
  });

  describe("báo cáo và ôn tập", () => {
    it("báo cáo chỉ gồm nội dung có thật, gọi lại không tạo trùng", async () => {
      const { agent } = await newUser();
      const session = await startFree(agent);
      ai.toolCalls = [[say("Nice!", [mistake("I go", "I went")])]];
      await turn(agent, session.id, "Yesterday I go to the market", { weakWords: ["market"] });
      ai.objects = [report];

      const first = await agent.post(`/api/v1/sessions/${session.id}/end`).expect(200);
      expect(first.body).toMatchObject({ learnerTurns: 1, learnerWords: 6, practicePoints: 2 });
      expect(first.body.written.vocabulary.map((v: { term: string }) => v.term)).toEqual(["market"]);
      const second = await agent.post(`/api/v1/sessions/${session.id}/end`).expect(200);
      expect(second.body).toEqual(first.body);
      expect((await turn(agent, session.id, "Hi")).status).toBe(409);

      const reviews = await agent.get("/api/v1/reviews").expect(200);
      expect(reviews.body.total).toBe(3); // Lỗi "I go", từ "market" và phát âm "market".
      expect(reviews.body.due).toHaveLength(0);
    });

    it("AI lỗi lúc viết báo cáo thì tạo lại được", async () => {
      const { agent } = await newUser();
      const session = await startFree(agent);
      await turn(agent, session.id, "I like the market");
      ai.objects = [new AppError(503, "AI_OVERLOADED", "Quá tải", true), report];
      await agent.post(`/api/v1/sessions/${session.id}/end`).expect(503);
      await agent.post(`/api/v1/sessions/${session.id}/end`).expect(200);
    });

    it("phiên chưa nói gì có báo cáo trống, không gọi AI", async () => {
      const { agent } = await newUser();
      const session = await startFree(agent);
      const calls = ai.requests.length;
      const res = await agent.post(`/api/v1/sessions/${session.id}/end`).expect(200);
      expect(res.body).toMatchObject({ learnerTurns: 0, written: null });
      expect((await agent.get(`/api/v1/sessions/${session.id}/report`)).body.written).toBeNull();
      expect(ai.requests).toHaveLength(calls);
    });

    it("ôn tập giãn cách, và buổi sau AI biết điểm yếu cũ", async () => {
      const { agent } = await newUser();
      const session = await startFree(agent);
      ai.toolCalls = [[say("Nice!", [mistake("I go", "I went")])]];
      await turn(agent, session.id, "Yesterday I go to the market");
      ai.objects = [report];
      await agent.post(`/api/v1/sessions/${session.id}/end`);

      await startFree(agent);
      expect(ai.requests.at(-1)?.request.systemInstruction).toContain('"Yesterday I go to the market" -> "I went to the market yesterday."');

      const [item] = (await agent.get("/api/v1/reviews")).body.upcoming;
      const good = await agent.post(`/api/v1/reviews/${item.id}/answer`).send({ remembered: true });
      expect(good.body.stage).toBe(1);
      const bad = await agent.post(`/api/v1/reviews/${item.id}/answer`).send({ remembered: false });
      expect(bad.body.stage).toBe(0);
      const other = await newUser();
      await other.agent.post(`/api/v1/reviews/${item.id}/answer`).send({ remembered: true }).expect(404);
    });

    it("lưu điểm phát âm, giữ nguyên điểm trống và thống kê tiến bộ", async () => {
      const { agent } = await newUser();
      const attempt = { referenceText: "ship", overall: 80, accuracy: 82, fluency: null, prosody: null, weakWords: ["ship"] };
      await agent.post("/api/v1/pronunciation/attempts").send(attempt).expect(201);
      await agent.post("/api/v1/pronunciation/attempts").send({ ...attempt, overall: 101 }).expect(400);
      const progress = await agent.get("/api/v1/progress").expect(200);
      expect(progress.body).toMatchObject({ sessionCount: 0, pronunciation: [{ overall: 80 }] });
    });
  });
});
