import { z } from "zod";
import { AppError } from "./appError.js";

z.config(z.locales.vi());

/** Kiểm tra dữ liệu từ bên ngoài; sai thì trả lỗi 400 kèm lý do đầu tiên. */
export function parse<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
  const result = schema.safeParse(value);
  if (!result.success) {
    const issue = result.error.issues[0];
    const field = issue?.path.join(".");
    throw new AppError(
      400,
      "BAD_REQUEST",
      `Dữ liệu không hợp lệ${field ? ` (${field})` : ""}: ${issue?.message ?? "sai định dạng"}`,
      false,
    );
  }
  return result.data;
}

export const levelSchema = z.enum(["A1", "A2", "B1", "B2", "C1"]);
export type Level = z.infer<typeof levelSchema>;
export const feedbackModeSchema = z.enum(["FLUENCY", "BALANCED", "ACCURACY"]);
export const personaSchema = z.enum(["TUTOR", "PARTNER", "INTERVIEWER"]);
export const idSchema = z.uuid();
