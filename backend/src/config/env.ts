import { z } from "zod";

// Dòng để trống trong .env (KEY=) được coi là chưa cấu hình.
const optionalText = z
  .string()
  .trim()
  .transform((value) => value || undefined)
  .optional();

// Kiểm tra biến môi trường ngay khi khởi động: cấu hình sai thì dừng sớm với lỗi rõ ràng.
const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/, error: "Hãy điền DATABASE_URL theo README" }),
  AZURE_SPEECH_KEY: optionalText,
  // Region nằm trong địa chỉ gọi Azure, nên chỉ nhận chữ thường và số.
  AZURE_SPEECH_REGION: optionalText.refine((v) => v === undefined || /^[a-z0-9]+$/.test(v), {
    error: "Region viết liền, chữ thường, ví dụ southeastasia",
  }),
  GEMINI_API_KEY: optionalText,
  // Model chính, rồi các model dự phòng, cách nhau bằng dấu phẩy.
  GEMINI_MODELS: z
    .string()
    .default("gemini-3.5-flash-lite,gemini-3.1-flash-lite")
    .transform((value) => value.split(",").map((name) => name.trim()).filter(Boolean))
    // Tên model nằm trong địa chỉ gọi Gemini, nên giới hạn ký tự.
    .refine((names) => names.every((name) => /^[a-z0-9.-]+$/.test(name)), {
      error: "Tên model chỉ gồm chữ thường, số, dấu chấm và gạch ngang",
    }),
  YOUTUBE_API_KEY: optionalText,
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Cấu hình .env không hợp lệ:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
