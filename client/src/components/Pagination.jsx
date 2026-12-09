export default function Pagination({ page, pages, onChange }) {
  if (pages <= 1) return null;
  const nums = new Set([1, pages, page, page - 1, page + 1, page - 2, page + 2].filter((n) => n >= 1 && n <= pages));
  const sorted = [...nums].sort((a, b) => a - b);
  return (
    <nav className="pager" aria-label="Pagination">
      <button type="button" disabled={page === 1} onClick={() => onChange(page - 1)} aria-label="Previous page">‹</button>
      {sorted.map((n, i) => (
        <span key={n} style={{ display: 'contents' }}>
          {i > 0 && n - sorted[i - 1] > 1 && <span aria-hidden="true" style={{ alignSelf: 'center' }}>…</span>}
          <button type="button" aria-current={n === page ? 'page' : undefined} aria-label={`Page ${n}`} onClick={() => onChange(n)}>{n}</button>
        </span>
      ))}
      <button type="button" disabled={page === pages} onClick={() => onChange(page + 1)} aria-label="Next page">›</button>
    </nav>
  );
}
