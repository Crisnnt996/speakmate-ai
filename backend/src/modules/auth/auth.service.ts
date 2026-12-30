import { createHash, randomBytes } from "node:crypto";
import { AppError } from "../../common/appError.js";
import type { LearnerProfile, PrismaClient } from "../../generated/prisma/client.js";
import { hashPassword, verifyPassword } from "./password.js";

export const SESSION_DAYS = 7;

export type UserDto = Omit<LearnerProfile, "userId"> & { email: string };

export class AuthService {
  readonly #db: PrismaClient;
  // So sánh với hash giả khi email không tồn tại, để thời gian trả lời không tiết lộ email nào đã đăng ký.
  readonly #dummyHash = hashPassword(randomBytes(16).toString("hex"));

  constructor(db: PrismaClient) {
    this.#db = db;
  }

  async register(input: { email: string; password: string; name: string }): Promise<string> {
    const passwordHash = await hashPassword(input.password);
    const exists = await this.#db.user.findUnique({ where: { email: input.email } });
    if (exists) throw new AppError(409, "EMAIL_TAKEN", "Email này đã được đăng ký.", false);
    const user = await this.#db.user.create({
      data: { email: input.email, passwordHash, profile: { create: { name: input.name } } },
    });
    return this.#createSession(user.id);
  }

  async login(email: string, password: string): Promise<string> {
    const user = await this.#db.user.findUnique({ where: { email } });
    const valid = await verifyPassword(password, user?.passwordHash ?? (await this.#dummyHash));
    if (!user || !valid) {
      throw new AppError(401, "LOGIN_FAILED", "Email hoặc mật khẩu không đúng.", false);
    }
    await this.#db.authSession.deleteMany({
      where: { userId: user.id, expiresAt: { lt: new Date() } },
    });
    return this.#createSession(user.id);
  }

  async logout(token: string): Promise<void> {
    await this.#db.authSession.deleteMany({ where: { tokenHash: hashToken(token) } });
  }

  async findUserId(token: string): Promise<string | null> {
    const session = await this.#db.authSession.findUnique({
      where: { tokenHash: hashToken(token) },
    });
    return session && session.expiresAt > new Date() ? session.userId : null;
  }

  async getUser(userId: string): Promise<UserDto> {
    const { email, profile } = await this.#db.user.findUniqueOrThrow({
      where: { id: userId },
      include: { profile: true },
    });
    const { userId: _, ...settings } = profile!;
    return { email, ...settings };
  }

  async updateProfile(
    userId: string,
    changes: Partial<Omit<LearnerProfile, "userId">>,
  ): Promise<UserDto> {
    await this.#db.learnerProfile.update({ where: { userId }, data: changes });
    return this.getUser(userId);
  }

  /** Xóa tài khoản; mọi dữ liệu học tập bị xóa theo nhờ khóa ngoại cascade. */
  async deleteUser(userId: string, password: string): Promise<void> {
    const user = await this.#db.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await verifyPassword(password, user.passwordHash))) {
      throw new AppError(403, "WRONG_PASSWORD", "Mật khẩu không đúng.", false);
    }
    await this.#db.user.delete({ where: { id: userId } });
  }

  async #createSession(userId: string): Promise<string> {
    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
    await this.#db.authSession.create({
      data: { userId, tokenHash: hashToken(token), expiresAt },
    });
    return token;
  }
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
