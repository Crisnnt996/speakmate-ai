import type { RequestHandler, Response } from "express";
import { rateLimit } from "express-rate-limit";
import { AppError } from "../common/appError.js";
import type { AuthService } from "../modules/auth/auth.service.js";

export const SESSION_COOKIE = "speakmate_session";

export function readSessionToken(cookieHeader: string | undefined): string | undefined {
  return cookieHeader
    ?.split(";")
    .map((pair) => pair.trim())
    .find((pair) => pair.startsWith(`${SESSION_COOKIE}=`))
    ?.slice(SESSION_COOKIE.length + 1);
}

/** Bắt buộc đăng nhập; các route phía sau lấy người dùng bằng getUserId(). */
export function requireAuth(auth: AuthService): RequestHandler {
  return async (req, res, next) => {
    const token = readSessionToken(req.headers.cookie);
    const userId = token ? await auth.findUserId(token) : null;
    if (!userId) throw new AppError(401, "UNAUTHENTICATED", "Bạn cần đăng nhập.", false);
    res.locals["userId"] = userId;
    next();
  };
}

export function getUserId(res: Response): string {
  return res.locals["userId"] as string;
}

/** Chống CSRF: yêu cầu thay đổi dữ liệu phải đến từ chính trang web này. */
export const requireSameOrigin: RequestHandler = (req, _res, next) => {
  const { origin, host } = req.headers;
  const safe = req.method === "GET" || req.method === "HEAD";
  if (!safe && origin && (!URL.canParse(origin) || new URL(origin).host !== host)) {
    throw new AppError(403, "BAD_ORIGIN", "Yêu cầu đến từ trang web khác.", false);
  }
  next();
};

/** Giới hạn số lần gọi: theo người dùng nếu đã đăng nhập, nếu không thì theo địa chỉ IP. */
export function limit(perMinute: number): RequestHandler {
  return rateLimit({
    windowMs: 60_000,
    limit: perMinute,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { keyGeneratorIpFallback: false },
    keyGenerator: (req, res) => (res.locals["userId"] as string | undefined) ?? req.ip ?? "",
    handler: () => {
      throw new AppError(429, "TOO_MANY_REQUESTS", "Bạn thao tác quá nhanh. Hãy đợi một phút.", true);
    },
  });
}
