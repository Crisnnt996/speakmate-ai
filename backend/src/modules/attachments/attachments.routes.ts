import express, { Router } from "express";
import { AppError } from "../../common/appError.js";
import { idSchema, parse } from "../../common/validate.js";
import type { PrismaClient } from "../../generated/prisma/client.js";
import { getUserId, limit } from "../../middlewares/security.js";

const MAX_SIZE = "8mb";

export function createAttachmentsRouter(db: PrismaClient): Router {
  const router = Router();

  router.post("/", limit(15), express.raw({ type: () => true, limit: MAX_SIZE }), async (req, res) => {
    const data: unknown = req.body;
    const mimeType = Buffer.isBuffer(data) ? detectType(data) : undefined;
    if (!Buffer.isBuffer(data) || !mimeType) {
      throw new AppError(
        400,
        "UNSUPPORTED_FILE",
        "Chỉ nhận ảnh JPG, PNG, WebP, tệp PDF hoặc văn bản .txt.",
        false,
      );
    }
    const { id } = await db.attachment.create({
      data: { userId: getUserId(res), mimeType, data: new Uint8Array(data) },
    });
    res.status(201).json({ id, mimeType });
  });

  router.get("/:id", async (req, res) => {
    const file = await db.attachment.findFirst({
      where: { id: parse(idSchema, req.params.id), userId: getUserId(res) },
    });
    if (!file) throw new AppError(404, "NOT_FOUND", "Không tìm thấy tệp.", false);
    res
      .set({
        "Content-Type": file.mimeType,
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": "inline",
        "Cache-Control": "private, max-age=3600",
      })
      .send(Buffer.from(file.data));
  });
  return router;
}

/** Nhận biết loại tệp từ nội dung, không tin tên tệp hay Content-Type do trình duyệt gửi. */
export function detectType(data: Buffer): string | undefined {
  if (data.length === 0) return undefined;
  if (data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "image/jpeg";
  if (data.subarray(0, 8).equals(Buffer.from("\x89PNG\r\n\x1a\n", "latin1"))) return "image/png";
  if (data.toString("latin1", 0, 4) === "RIFF" && data.toString("latin1", 8, 12) === "WEBP") {
    return "image/webp";
  }
  if (data.toString("latin1", 0, 5) === "%PDF-") return "application/pdf";
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(data);
    return text.includes("\0") ? undefined : "text/plain";
  } catch {
    return undefined;
  }
}
