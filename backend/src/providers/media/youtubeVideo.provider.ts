import { z } from "zod";
import { AppError } from "../../common/appError.js";
import type { MediaResult, VideoProvider } from "../../domain/ports/media.js";
import { fetchJson, toPlainText } from "./fetchJson.js";

const searchSchema = z.object({
  items: z.array(
    z.object({
      id: z.object({ videoId: z.string().regex(/^[\w-]{11}$/) }),
      snippet: z.object({
        title: z.string(),
        description: z.string(),
        channelTitle: z.string(),
        thumbnails: z.object({ medium: z.object({ url: z.url() }) }),
      }),
    }),
  ),
});

export class YouTubeVideoProvider implements VideoProvider {
  readonly #key: string | undefined;

  constructor(key: string | undefined) {
    this.#key = key;
  }

  async findVideo(query: string): Promise<MediaResult | null> {
    if (!this.#key) {
      throw new AppError(
        503,
        "VIDEO_NOT_CONFIGURED",
        "Chưa cấu hình YouTube. Hãy điền key vào backend/.env.",
        false,
      );
    }
    const url = new URL("https://www.googleapis.com/youtube/v3/search");
    url.search = new URLSearchParams({
      part: "snippet",
      type: "video",
      q: query,
      maxResults: "1",
      videoEmbeddable: "true",
      videoSyndicated: "true",
      videoDuration: "short", // Dưới 4 phút, để không làm gián đoạn buổi nói.
      safeSearch: "strict",
      relevanceLanguage: "en",
    }).toString();

    const { items } = await fetchJson("YouTube", url, { "X-goog-api-key": this.#key }, searchSchema);
    const video = items[0];
    if (!video) return null;
    return {
      externalId: video.id.videoId,
      title: toPlainText(video.snippet.title),
      description: toPlainText(video.snippet.description),
      thumbnailUrl: video.snippet.thumbnails.medium.url,
      sourceUrl: `https://www.youtube.com/watch?v=${video.id.videoId}`,
      author: toPlainText(video.snippet.channelTitle),
      license: "YouTube",
    };
  }
}
