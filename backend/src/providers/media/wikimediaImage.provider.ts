import { z } from "zod";
import type { ImageProvider, MediaResult } from "../../domain/ports/media.js";
import { fetchJson, toPlainText } from "./fetchJson.js";

// Wikimedia yêu cầu chương trình tự giới thiệu.
const HEADERS = { "User-Agent": "SpeakMateAI/1.0 (student project; English learning web app)" };
const MAX_DESCRIPTION = 300;

const articleSchema = z.object({
  query: z.object({
    pages: z.array(z.object({ title: z.string(), pageimage: z.string().optional() })),
  }),
});

const metadata = z.object({ value: z.coerce.string() }).optional();
const wikimediaUrl = z.url({ protocol: /^https$/, hostname: /\.wikimedia\.org$/ });
const fileSchema = z.object({
  query: z.object({
    pages: z.array(
      z.object({
        title: z.string(),
        imageinfo: z
          .array(
            z.object({
              thumburl: wikimediaUrl,
              descriptionurl: z.url({ protocol: /^https$/, hostname: /\.wiki[mp]edia\.org$/ }),
              extmetadata: z.object({
                Artist: metadata,
                LicenseShortName: metadata,
                ImageDescription: metadata,
              }),
            }),
          )
          .optional(),
      }),
    ),
  }),
});

/**
 * Lấy ảnh đại diện của đúng bài Wikipedia về chủ thể, kèm tác giả và giấy phép.
 * Tra theo tên bài thay vì tìm kiếm: thà không có ảnh còn hơn hiện nhầm ảnh.
 */
export class WikimediaImageProvider implements ImageProvider {
  async findImages(subjects: string[]): Promise<MediaResult[]> {
    const articles = await query(
      { titles: subjects.join("|"), redirects: "1", prop: "pageimages", piprop: "name" },
      articleSchema,
    );
    const titleByFile = new Map(
      articles.query.pages.flatMap(({ title, pageimage }) =>
        pageimage && /\.(jpe?g|png|webp)$/i.test(pageimage)
          ? [[pageimage.replaceAll("_", " "), title] as const]
          : [],
      ),
    );
    if (titleByFile.size === 0) return [];

    const files = await query(
      {
        titles: [...titleByFile.keys()].map((name) => `File:${name}`).join("|"),
        prop: "imageinfo",
        iiprop: "url|extmetadata",
        iiurlwidth: "640",
      },
      fileSchema,
    );
    return files.query.pages.flatMap((page) => {
      const name = page.title.replace(/^File:/, "");
      const info = page.imageinfo?.[0];
      const title = titleByFile.get(name);
      if (!info || !title) return [];
      const { Artist, LicenseShortName, ImageDescription } = info.extmetadata;
      return {
        externalId: name,
        title,
        description: toPlainText(ImageDescription?.value ?? "").slice(0, MAX_DESCRIPTION),
        thumbnailUrl: info.thumburl,
        sourceUrl: info.descriptionurl,
        author: toPlainText(Artist?.value ?? "") || "Không rõ tác giả",
        license: toPlainText(LicenseShortName?.value ?? "") || "Xem trang nguồn",
      };
    });
  }
}

function query<S extends z.ZodType>(params: Record<string, string>, schema: S) {
  const url = new URL("https://en.wikipedia.org/w/api.php");
  url.search = new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    ...params,
  }).toString();
  return fetchJson("Wikipedia", url, HEADERS, schema);
}
