import { z } from "zod";

// Dòng để trống trong .env (KEY=) được coi là chưa cấu hình.
const optionalText = z
  .string()
  .trim()
  .transform((value) => value || undefined)
  .optional();

// Kiểm tra biến môi trường ngay khi khởi động: cấu hình sai thì dừng sớm với lỗi rõ ràng.
// Khi tích hợp dịch vụ mới (YouTube, database...), thêm biến của dịch vụ đó vào đây.
const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  FRONTEND_ORIGIN: z.url().default("http://localhost:5173"),
  AZURE_SPEECH_KEY: optionalText,
  // Region nằm trong địa chỉ gọi Azure, nên chỉ nhận chữ thường và số.
  AZURE_SPEECH_REGION: optionalText.refine((v) => v === undefined || /^[a-z0-9]+$/.test(v), {
    error: "Region viết liền, chữ thường, ví dụ southeastasia",
  }),
  GEMINI_API_KEY: optionalText,
  // Tên model cũng nằm trong địa chỉ gọi Gemini.
  GEMINI_MODEL: optionalText.refine((v) => v === undefined || /^[a-z0-9.-]+$/.test(v), {
    error: "Tên model chỉ gồm chữ thường, số, dấu chấm và gạch ngang",
  }),
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Cấu hình .env không hợp lệ:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
