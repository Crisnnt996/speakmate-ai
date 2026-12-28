import { randomUUID } from "node:crypto";
import type { ErrorRequestHandler, RequestHandler, Response } from "express";
import { AppError } from "../common/appError.js";

// Định dạng lỗi thống nhất của mọi API (roadmap, mục 6.1).
function sendError(
  res: Response,
  status: number,
  error: { code: string; message: string; requestId: string; retryable: boolean },
): void {
  res.status(status).json({ error });
}

export const notFoundHandler: RequestHandler = (_req, res) => {
  sendError(res, 404, {
    code: "NOT_FOUND",
    message: "Không tìm thấy đường dẫn này.",
    requestId: randomUUID(),
    retryable: false,
  });
};

// Express nhận biết error handler nhờ có đủ 4 tham số, nên phải giữ `_next`.
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  const requestId = randomUUID();

  if (err instanceof AppError) {
    const { status, code, message, retryable } = err;
    if (status >= 500) console.error(`[${requestId}]`, code, err.cause ?? "");
    sendError(res, status, { code, message, requestId, retryable });
    return;
  }

  const status = getClientErrorStatus(err);

  if (status !== undefined) {
    sendError(res, status, {
      code: status === 413 ? "PAYLOAD_TOO_LARGE" : "BAD_REQUEST",
      message: status === 413 ? "Dữ liệu gửi lên quá lớn." : "Dữ liệu gửi lên không hợp lệ.",
      requestId,
      retryable: false,
    });
    return;
  }

  // Chi tiết lỗi chỉ ghi ở server, không trả stack trace cho client.
  console.error(`[${requestId}]`, err);
  sendError(res, 500, {
    code: "INTERNAL_ERROR",
    message: "Hệ thống gặp lỗi. Vui lòng thử lại.",
    requestId,
    retryable: true,
  });
};

// express.json() gắn sẵn status 4xx vào lỗi, ví dụ 400 (JSON sai) hoặc 413 (quá lớn).
function getClientErrorStatus(err: unknown): number | undefined {
  if (typeof err !== "object" || err === null || !("status" in err)) return undefined;
  const { status } = err;
  return typeof status === "number" && status >= 400 && status < 500 ? status : undefined;
}
