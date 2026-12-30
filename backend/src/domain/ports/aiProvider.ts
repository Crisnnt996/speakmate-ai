export interface ConversationMessage {
  role: "learner" | "assistant";
  text: string;
}

export interface ConversationInput {
  systemInstruction: string;
  // Theo thứ tự thời gian; tin nhắn cuối là của người học.
  messages: ConversationMessage[];
}

export interface Feedback {
  category: "grammar" | "vocabulary";
  original: string;
  corrected: string;
  explanationVi: string;
}

export interface AIReply {
  assistantText: string;
  feedback: Feedback[];
}

// Module hội thoại chỉ phụ thuộc interface này, nên có thể thay Gemini mà không sửa nghiệp vụ.
export interface AIProvider {
  generateReply(input: ConversationInput): Promise<AIReply>;
}
