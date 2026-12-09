import { useState } from 'react';
import { img } from '../utils/format';

/** Image gallery with thumbnails and hover/tap zoom. */
export default function Gallery({ product }) {
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(null); // { x, y } in percent while zoomed
  const images = product.images?.length ? product.images : [null];

  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const p = e.touches ? e.touches[0] : e;
    setZoom({ x: ((p.clientX - r.left) / r.width) * 100, y: ((p.clientY - r.top) / r.height) * 100 });
  };

  return (
    <div className="gallery">
      <div
        className={`zoom ${zoom ? 'zoomed' : ''}`}
        onMouseMove={(e) => zoom && move(e)}
        onMouseLeave={() => setZoom(null)}
        onClick={(e) => (zoom ? setZoom(null) : move(e))}
        role="button"
        tabIndex={0}
        aria-label={zoom ? 'Zoom out' : 'Zoom in on image'}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setZoom(zoom ? null : { x: 50, y: 50 }); } }}
      >
        <img
          src={images[index] || img(product)}
          alt={`${product.name}, image ${index + 1} of ${images.length}`}
          width="800" height="800"
          style={zoom ? { transform: 'scale(2.2)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
        />
      </div>
      {images.length > 1 && (
        <div className="thumbs">
          {images.map((src, i) => (
            <button key={src || i} type="button" aria-current={i === index} aria-label={`Show image ${i + 1}`} onClick={() => { setIndex(i); setZoom(null); }}>
              <img src={src} alt="" loading="lazy" width="68" height="68" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
