import "dotenv/config";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "../src/database/client.js";
import type { PrismaClient } from "../src/generated/prisma/client.js";

const databaseUrl = process.env["DATABASE_URL"];

// Chạy với PostgreSQL thật. Máy chưa cấu hình DATABASE_URL thì bỏ qua (vitest báo "skipped").
describe.skipIf(!databaseUrl)("PostgreSQL", () => {
  const email = `test-${randomUUID()}@example.test`;
  let prisma: PrismaClient;

  beforeAll(() => {
    prisma = createPrismaClient(databaseUrl!);
  });
  afterAll(async () => {
    // Chỉ xóa người dùng do chính test này tạo.
    await prisma.user.deleteMany({ where: { email } });
    await prisma.$disconnect();
  });

  it("lưu và đọc lại hội thoại, chống trùng, xóa theo người dùng", async () => {
    const clientTurnId = randomUUID();
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash: "khong-phai-mat-khau",
        sessions: {
          create: {
            mode: "FREE",
            messages: {
              create: [
                { role: "ASSISTANT", turnIndex: 1, content: "Xin chào, đã sửa: “went” 👍" },
                { role: "LEARNER", turnIndex: 0, content: "Yesterday I go", clientTurnId },
              ],
            },
          },
        },
      },
      include: { sessions: { include: { messages: { orderBy: { turnIndex: "asc" } } } } },
    });

    const session = user.sessions[0]!;
    expect(session.status).toBe("ACTIVE");
    expect(session.messages.map((m) => m.content)).toEqual([
      "Yesterday I go",
      "Xin chào, đã sửa: “went” 👍",
    ]);

    const duplicate = { sessionId: session.id, role: "LEARNER", content: "Gửi lại" } as const;
    await expect(
      prisma.message.create({ data: { ...duplicate, turnIndex: 2, clientTurnId } }),
    ).rejects.toMatchObject({ code: "P2002" });
    await expect(
      prisma.user.create({ data: { email, passwordHash: "x" } }),
    ).rejects.toMatchObject({ code: "P2002" });

    await prisma.user.delete({ where: { id: user.id } });
    expect(await prisma.message.count({ where: { sessionId: session.id } })).toBe(0);
  });
});
