import { useCallback, useEffect, useState } from 'react';
import type { PostImage } from '../types';

export default function Gallery({ images }: { images: PostImage[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const close = useCallback(() => setOpenIndex(null), []);
  const step = useCallback(
    (delta: number) =>
      setOpenIndex((i) => (i === null ? null : (i + delta + images.length) % images.length)),
    [images.length],
  );

  useEffect(() => {
    if (openIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [openIndex, close, step]);

  if (images.length === 0) return null;
  const current = openIndex !== null ? images[openIndex] : null;

  return (
    <section className="gallery-section">
      <h3>Album ảnh</h3>
      <div className="gallery">
        {images.map((img, i) => (
          <button key={img.id} className="gallery-item" onClick={() => setOpenIndex(i)}>
            <img src={img.url} alt={img.caption ?? ''} loading="lazy" />
          </button>
        ))}
      </div>

      {current && (
        <div className="lightbox" onClick={close} role="dialog" aria-modal="true">
          <button className="lightbox-close" onClick={close} aria-label="Đóng">
            ×
          </button>
          {images.length > 1 && (
            <button
              className="lightbox-nav prev"
              onClick={(e) => {
                e.stopPropagation();
                step(-1);
              }}
              aria-label="Ảnh trước"
            >
              ‹
            </button>
          )}
          <figure onClick={(e) => e.stopPropagation()}>
            <img src={current.url} alt={current.caption ?? ''} />
            <figcaption>
              {current.caption} <span className="muted">({openIndex! + 1}/{images.length})</span>
            </figcaption>
          </figure>
          {images.length > 1 && (
            <button
              className="lightbox-nav next"
              onClick={(e) => {
                e.stopPropagation();
                step(1);
              }}
              aria-label="Ảnh sau"
            >
              ›
            </button>
          )}
        </div>
      )}
    </section>
  );
}
