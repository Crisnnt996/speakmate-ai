import type { Media as MediaItem } from '../services/api'

/** Ảnh hoặc video thật, luôn kèm nguồn. */
export function Media({ item }: { item: MediaItem }) {
  return item.kind === 'IMAGE' ? (
    <figure className="media">
      <img src={item.thumbnailUrl} alt={item.title} loading="lazy" referrerPolicy="no-referrer" />
      <figcaption>
        <span className="tag">Ảnh thật</span> <strong lang="en">{item.title}</strong>
        <small>
          {item.author} · {item.license} ·{' '}
          <a href={item.sourceUrl} target="_blank" rel="noreferrer">
            Nguồn: Wikimedia
          </a>
        </small>
      </figcaption>
    </figure>
  ) : (
    <figure className="media media-video">
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(item.externalId)}`}
        title={item.title}
        allow="encrypted-media; picture-in-picture; fullscreen"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
      />
      <figcaption>
        <strong lang="en">{item.title}</strong>
        <small>
          Kênh {item.author} ·{' '}
          <a href={item.sourceUrl} target="_blank" rel="noreferrer">
            Xem trên YouTube
          </a>{' '}
          ·{' '}
          <a href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">
            Điều khoản YouTube
          </a>
        </small>
      </figcaption>
    </figure>
  )
}
