import type { z } from "zod";

export interface InlineFile {
  mimeType: string;
  data: Uint8Array;
}

export interface AIMessage {
  role: "learner" | "assistant";
  text: string;
  file?: InlineFile | undefined;
}

export interface AITool {
  name: string;
  description: string;
  args: z.ZodType;
}

export interface AIToolCall {
  name: string;
  args: unknown;
}

export interface AIRequest {
  systemInstruction: string;
  // Theo thứ tự thời gian; tin nhắn cuối là của người học.
  messages: AIMessage[];
}

// Nghiệp vụ chỉ phụ thuộc interface này, nên thay nhà cung cấp AI chỉ cần viết một adapter mới.
export interface AIProvider {
  /** AI chọn một hoặc nhiều công cụ trong danh sách. Tham số chưa được kiểm tra. */
  callTools(request: AIRequest, tools: AITool[]): Promise<AIToolCall[]>;
  /** AI trả về dữ liệu đúng schema. */
  generateObject<S extends z.ZodType>(request: AIRequest, schema: S): Promise<z.output<S>>;
}
