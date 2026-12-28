import { AppError } from "../../common/appError.js";
import type { SpeechToken, SpeechTokenProvider } from "../../domain/ports/speechToken.js";

const TIMEOUT_MS = 8_000;

// Đổi key gốc lấy token sống 10 phút. Trình duyệt chỉ nhận token, không bao giờ nhận key.
export class AzureSpeechTokenProvider implements SpeechTokenProvider {
  readonly #key: string | undefined;
  readonly #region: string | undefined;

  constructor(key: string | undefined, region: string | undefined) {
    this.#key = key;
    this.#region = region;
  }

  async issueToken(): Promise<SpeechToken> {
    if (!this.#key || !this.#region) {
      throw new AppError(
        503,
        "SPEECH_NOT_CONFIGURED",
        "Chưa cấu hình Azure Speech. Hãy điền key và region vào backend/.env.",
        false,
      );
    }

    let response: Response;
    let token: string;
    try {
      response = await fetch(
        `https://${this.#region}.api.cognitive.microsoft.com/sts/v1.0/issueToken`,
        {
          method: "POST",
          headers: { "Ocp-Apim-Subscription-Key": this.#key },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        },
      );
      token = await response.text();
    } catch (cause) {
      throw new AppError(
        502,
        "SPEECH_UNREACHABLE",
        "Không kết nối được Azure Speech. Hãy kiểm tra mạng và region.",
        true,
        cause,
      );
    }

    if (response.status === 401 || response.status === 403) {
      throw new AppError(
        502,
        "SPEECH_KEY_REJECTED",
        "Azure từ chối key. Hãy kiểm tra key và region có cùng một tài nguyên.",
        false,
      );
    }
    if (response.status === 429) {
      throw new AppError(429, "SPEECH_QUOTA", "Azure Speech đã hết hạn mức. Hãy thử lại sau.", true);
    }
    if (!response.ok || !token) {
      throw new AppError(502, "SPEECH_ERROR", `Azure Speech báo lỗi ${response.status}.`, true);
    }
    return { token, region: this.#region };
  }
}
