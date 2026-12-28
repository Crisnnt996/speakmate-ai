// Lỗi có chủ đích: errorHandler trả đúng status, code và message này cho client.
export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  readonly retryable: boolean;

  constructor(status: number, code: string, message: string, retryable: boolean, cause?: unknown) {
    super(message, { cause });
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.retryable = retryable;
  }
}
