import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../services/api';
import ProductCard, { ProductGridSkeleton } from '../components/ProductCard';
import Pagination from '../components/Pagination';
import useTitle from '../utils/useTitle';

const SORTS = [['relevance', 'Best match'], ['newest', 'Newest'], ['popular', 'Most popular'], ['rating', 'Top rated'], ['price_asc', 'Price: low to high'], ['price_desc', 'Price: high to low']];

export default function ProductListing() {
  const [params, setParams] = useSearchParams();
  const [facets, setFacets] = useState({ categories: [], brands: [], colors: [] });
  const [state, setState] = useState({ loading: true, products: [], total: 0, pages: 1 });
  const [showFilters, setShowFilters] = useState(false);
  const [price, setPrice] = useState({ min: params.get('minPrice') || '', max: params.get('maxPrice') || '' });

  const q = params.get('q') || '';
  const page = Number(params.get('page')) || 1;
  const sort = params.get('sort') || (q ? 'relevance' : 'newest');
  useTitle(q ? `Search: ${q}` : params.get('category') || 'All products');

  useEffect(() => { api.get('/products/categories').then(({ data }) => setFacets(data)).catch(() => {}); }, []);
  useEffect(() => { setPrice({ min: params.get('minPrice') || '', max: params.get('maxPrice') || '' }); }, [params]);

  const query = useMemo(() => Object.fromEntries([...params.entries()].filter(([k]) => ['q', 'category', 'brand', 'color', 'minPrice', 'maxPrice', 'rating', 'inStock', 'deals', 'sort', 'page'].includes(k))), [params]);

  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true, error: false }));
    api.get('/products', { params: { ...query, limit: 12 } })
      .then(({ data }) => live && setState({ loading: false, ...data }))
      .catch(() => live && setState({ loading: false, products: [], total: 0, pages: 1, error: true }));
    return () => { live = false; };
  }, [query]);

  const set = (key, value) => {
    const next = new URLSearchParams(params);
    if (value === '' || value === undefined || value === false) next.delete(key); else next.set(key, value === true ? 'true' : value);
    if (key !== 'page') next.delete('page');
    setParams(next);
  };
  const applyPrice = (e) => { e.preventDefault(); const next = new URLSearchParams(params); price.min ? next.set('minPrice', price.min) : next.delete('minPrice'); price.max ? next.set('maxPrice', price.max) : next.delete('maxPrice'); next.delete('page'); setParams(next); };

  const active = ['category', 'brand', 'color', 'minPrice', 'maxPrice', 'rating', 'inStock', 'deals', 'q'].filter((k) => params.get(k));
  const label = { minPrice: 'From ₹', maxPrice: 'Up to ₹', rating: 'Rating ≥ ', inStock: 'In stock', deals: 'Deals', q: 'Search: ' };

  return (
    <div className="container">
      <div className="page-title"><h1 style={{ fontSize: 'clamp(1.7rem,4vw,2.4rem)' }}>{q ? `Results for “${q}”` : params.get('category') || 'All products'}</h1></div>
      <div className="toolbar">
        <span className="muted" aria-live="polite">{state.loading ? 'Loading…' : `${state.total} ${state.total === 1 ? 'product' : 'products'}`}</span>
        <div className="row">
          <button type="button" className="btn btn-outline btn-sm filter-toggle" aria-expanded={showFilters} onClick={() => setShowFilters((s) => !s)}>Filters{active.length ? ` (${active.length})` : ''}</button>
          <label className="sr-only" htmlFor="sort">Sort by</label>
          <select id="sort" className="input" style={{ minHeight: 38, width: 'auto' }} value={sort} onChange={(e) => set('sort', e.target.value)}>
            {SORTS.filter(([v]) => v !== 'relevance' || q).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
      </div>
      {active.length > 0 && (
        <div className="chips">
          {active.map((k) => (<button key={k} type="button" className="chip" onClick={() => set(k, '')} aria-label={`Remove filter ${k}`}>{label[k] || ''}{['minPrice', 'maxPrice', 'rating', 'q'].includes(k) || !label[k] ? params.get(k) : ''} ✕</button>))}
          <button type="button" className="link-btn" onClick={() => setParams(q ? { q } : {})}>Clear all</button>
        </div>
      )}

      <div className="listing">
        <aside className={`filters ${showFilters ? 'open' : ''}`} aria-label="Filters">
          <fieldset>
            <legend>Category</legend>
            {facets.categories.map((c) => (<label className="check" key={c.name}><input type="radio" name="cat" checked={params.get('category') === c.name} onChange={() => set('category', c.name)} />{c.name} <span className="muted">({c.count})</span></label>))}
            {params.get('category') && <button type="button" className="link-btn" onClick={() => set('category', '')}>Any category</button>}
          </fieldset>
          <fieldset>
            <legend>Price (₹)</legend>
            <form onSubmit={applyPrice}>
              <div className="price-row">
                <input className="input" inputMode="numeric" aria-label="Minimum price" placeholder="Min" value={price.min} onChange={(e) => setPrice({ ...price, min: e.target.value.replace(/\D/g, '') })} />
                <input className="input" inputMode="numeric" aria-label="Maximum price" placeholder="Max" value={price.max} onChange={(e) => setPrice({ ...price, max: e.target.value.replace(/\D/g, '') })} />
              </div>
              <button className="btn btn-outline btn-sm" style={{ marginTop: 8 }}>Apply</button>
            </form>
          </fieldset>
          <fieldset>
            <legend>Rating</legend>
            {[4, 3, 2].map((r) => (<label className="check" key={r}><input type="radio" name="rating" checked={params.get('rating') === String(r)} onChange={() => set('rating', String(r))} />{r} stars & up</label>))}
            {params.get('rating') && <button type="button" className="link-btn" onClick={() => set('rating', '')}>Any rating</button>}
          </fieldset>
          <fieldset>
            <legend>Availability</legend>
            <label className="check"><input type="checkbox" checked={params.get('inStock') === 'true'} onChange={(e) => set('inStock', e.target.checked)} />In stock only</label>
            <label className="check"><input type="checkbox" checked={params.get('deals') === 'true'} onChange={(e) => set('deals', e.target.checked)} />On sale</label>
          </fieldset>
          {facets.brands.length > 0 && (
            <fieldset><legend>Brand</legend>
              <select className="input" value={params.get('brand') || ''} onChange={(e) => set('brand', e.target.value)} aria-label="Brand"><option value="">All brands</option>{facets.brands.map((b) => <option key={b}>{b}</option>)}</select>
            </fieldset>
          )}
          {facets.colors.length > 0 && (
            <fieldset><legend>Colour</legend>
              <select className="input" value={params.get('color') || ''} onChange={(e) => set('color', e.target.value)} aria-label="Colour"><option value="">All colours</option>{facets.colors.map((c) => <option key={c}>{c}</option>)}</select>
            </fieldset>
          )}
        </aside>

        <div>
          {state.loading ? <ProductGridSkeleton n={8} /> : state.error ? (
            <div className="empty"><h2>We couldn't load products</h2><p className="muted">Check your connection and try again.</p><button className="btn" onClick={() => setParams(new URLSearchParams(params))}>Retry</button></div>
          ) : state.products.length === 0 ? (
            <div className="empty"><h2>Nothing matches yet</h2><p className="muted">Try removing a filter or searching for something broader.</p><button className="btn" onClick={() => setParams({})}>Clear all filters</button></div>
          ) : (
            <>
              <div className="grid">{state.products.map((p) => <ProductCard key={p._id} product={p} />)}</div>
              <Pagination page={state.page} pages={state.pages} onChange={(n) => { set('page', String(n)); window.scrollTo({ top: 0 }); }} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
