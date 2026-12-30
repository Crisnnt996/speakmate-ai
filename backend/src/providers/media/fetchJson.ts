import { z } from "zod";
import { AppError } from "../../common/appError.js";

const TIMEOUT_MS = 8_000;

/** Gọi API media và kiểm tra cấu trúc trả về. `service` là tên hiển thị trong thông báo lỗi. */
export async function fetchJson<S extends z.ZodType>(
  service: string,
  url: URL,
  headers: Record<string, string>,
  schema: S,
): Promise<z.output<S>> {
  let response: Response;
  let body: unknown;
  try {
    response = await fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
    // Khi bị giới hạn, dịch vụ có thể trả chữ thường thay vì JSON.
    body = response.ok ? await response.json() : undefined;
  } catch (cause) {
    throw new AppError(502, "MEDIA_UNREACHABLE", `Không kết nối được ${service}.`, true, cause);
  }
  if (response.status === 403 || response.status === 429) {
    throw new AppError(429, "MEDIA_QUOTA", `${service} đang giới hạn số lần gọi. Hãy thử lại sau.`, true);
  }
  const result = schema.safeParse(body);
  if (!response.ok || !result.success) {
    throw new AppError(502, "MEDIA_ERROR", `${service} báo lỗi ${response.status}.`, true);
  }
  return result.data;
}

/** Đổi HTML trong metadata thành chữ thuần để hiển thị an toàn. */
export function toPlainText(html: string): string {
  const entities: Record<string, string> = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    "#39": "'",
    nbsp: " ",
  };
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&(#39|\w+);/g, (match, name: string) => entities[name] ?? match)
    .replace(/\s+/g, " ")
    .trim();
}
