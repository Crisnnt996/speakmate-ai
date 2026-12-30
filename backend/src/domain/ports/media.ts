export interface MediaResult {
  externalId: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  sourceUrl: string;
  author: string;
  license: string;
}

export interface ImageProvider {
  /** Tìm một ảnh thật cho mỗi chủ thể; chủ thể không có ảnh thì bỏ qua. */
  findImages(subjects: string[]): Promise<MediaResult[]>;
}

export interface VideoProvider {
  /** Trả về null khi không có video phù hợp. */
  findVideo(query: string): Promise<MediaResult | null>;
}
