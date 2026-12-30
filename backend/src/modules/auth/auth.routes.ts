import { Router, type CookieOptions, type Request } from "express";
import { z } from "zod";
import { feedbackModeSchema, levelSchema, parse } from "../../common/validate.js";
import {
  getUserId,
  limit,
  readSessionToken,
  requireAuth,
  SESSION_COOKIE,
} from "../../middlewares/security.js";
import { SESSION_DAYS, type AuthService } from "./auth.service.js";

const email = z.string().trim().toLowerCase().pipe(z.email("Email không hợp lệ").max(200));
const password = z.string().min(8, "Mật khẩu cần ít nhất 8 ký tự").max(200);
const name = z.string().trim().min(1, "Hãy nhập tên").max(60);

const registerSchema = z.object({ email, password, name });
const loginSchema = z.object({ email, password: z.string().max(200) });
const deleteSchema = z.object({ password: z.string().max(200) });
const profileSchema = z
  .object({
    name,
    level: levelSchema,
    goals: z.string().trim().max(300),
    voice: z.string().regex(/^en-[A-Z]{2}-[A-Za-z]+Neural$/),
    speechRate: z.number().min(0.6).max(1.3),
    feedbackMode: feedbackModeSchema,
  })
  .partial();

export function createAuthRouter(auth: AuthService): Router {
  const router = Router();
  const authenticated = requireAuth(auth);

  router.post("/auth/register", limit(10), async (req, res) => {
    const token = await auth.register(parse(registerSchema, req.body));
    res.cookie(SESSION_COOKIE, token, cookieOptions(req)).status(201).json({ ok: true });
  });
  router.post("/auth/login", limit(10), async (req, res) => {
    const input = parse(loginSchema, req.body);
    const token = await auth.login(input.email, input.password);
    res.cookie(SESSION_COOKIE, token, cookieOptions(req)).json({ ok: true });
  });
  router.post("/auth/logout", async (req, res) => {
    const token = readSessionToken(req.headers.cookie);
    if (token) await auth.logout(token);
    res.clearCookie(SESSION_COOKIE, { path: "/api" }).json({ ok: true });
  });

  router.get("/users/me", authenticated, async (_req, res) => {
    res.json(await auth.getUser(getUserId(res)));
  });
  router.patch("/users/me/profile", authenticated, async (req, res) => {
    const changes = parse(profileSchema, req.body);
    res.json(await auth.updateProfile(getUserId(res), changes as Parameters<AuthService["updateProfile"]>[1]));
  });
  router.delete("/users/me", authenticated, limit(10), async (req, res) => {
    await auth.deleteUser(getUserId(res), parse(deleteSchema, req.body).password);
    res.clearCookie(SESSION_COOKIE, { path: "/api" }).json({ ok: true });
  });
  return router;
}

function cookieOptions(req: Request): CookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: req.secure,
    path: "/api",
    maxAge: SESSION_DAYS * 86_400_000,
  };
}
