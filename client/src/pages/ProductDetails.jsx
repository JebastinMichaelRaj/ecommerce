import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import api from '../services/api';
import Gallery from '../components/Gallery';
import Stars from '../components/Stars';
import ProductCard from '../components/ProductCard';
import { StarIcon, HeartIcon } from '../components/Icons';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { usePrefs } from '../context/PrefsContext';
import { money, date, discountPct, errorMessage } from '../utils/format';
import useTitle from '../utils/useTitle';

function Reviews({ productId, onChange }) {
  const { user } = useAuth();
  const { toast } = usePrefs();
  const navigate = useNavigate();
  const location = useLocation();
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState('newest');
  const [form, setForm] = useState({ rating: 0, title: '', reviewText: '' });
  const [err, setErr] = useState('');
  const [sending, setSending] = useState(false);

  const load = useCallback(() => api.get(`/products/${productId}/reviews`, { params: { page, sort } }).then(({ data: d }) => setData(d)).catch(() => setData({ reviews: [], total: 0, pages: 1, distribution: {} })), [productId, page, sort, user]);
  useEffect(() => { load(); }, [load]);

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    if (!form.rating) return setErr('Pick a star rating first.');
    setSending(true);
    try {
      await api.post(`/products/${productId}/reviews`, form);
      toast('Thanks for your review.', 'success');
      setForm({ rating: 0, title: '', reviewText: '' });
      setPage(1);
      await load();
      onChange();
    } catch (ex) { setErr(errorMessage(ex)); } finally { setSending(false); }
  };

  const vote = async (id) => {
    if (!user) { navigate('/login', { state: { from: location.pathname } }); return; }
    try { await api.post(`/reviews/${id}/helpful`); load(); } catch (ex) { toast(errorMessage(ex), 'error'); }
  };

  if (!data) return <div className="spinner" />;
  const max = Math.max(1, ...Object.values(data.distribution));
  return (
    <div className="stack">
      {data.total > 0 && (
        <div style={{ display: 'grid', gap: 4, maxWidth: 360 }}>
          {[5, 4, 3, 2, 1].map((n) => (<div className="row" key={n}><span style={{ width: 52 }}>{n} star</span><span className="bar"><i style={{ width: `${((data.distribution[n] || 0) / max) * 100}%` }} /></span><span className="muted" style={{ width: 28, textAlign: 'right' }}>{data.distribution[n] || 0}</span></div>))}
        </div>
      )}
      <div className="row-between">
        <h3 style={{ margin: 0 }}>{data.total} {data.total === 1 ? 'review' : 'reviews'}</h3>
        {data.total > 1 && <select className="input" style={{ width: 'auto', minHeight: 38 }} aria-label="Sort reviews" value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}><option value="newest">Newest</option><option value="helpful">Most helpful</option></select>}
      </div>
      {data.reviews.map((r) => (
        <article className="review" key={r._id}>
          <header><Stars value={r.rating} /><b>{r.title || ''}</b>{r.verified && <span className="verified">✓ Verified purchase</span>}</header>
          <p style={{ marginBottom: 6 }}>{r.reviewText}</p>
          <div className="row muted" style={{ fontSize: '.88rem' }}>
            <span>{r.userName} · {date(r.createdAt)}</span>
            <button type="button" className="link-btn" onClick={() => vote(r._id)} aria-pressed={r.votedByMe}>{r.votedByMe ? 'Marked helpful' : 'Helpful'} ({r.helpfulCount})</button>
          </div>
        </article>
      ))}
      {data.pages > 1 && <div className="row"><button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Newer</button><button className="btn btn-outline btn-sm" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Older</button></div>}

      <div className="panel">
        <h3>Write a review</h3>
        {!user ? <p className="muted">Sign in to share your experience. <Link to="/login" state={{ from: location.pathname }}>Sign in</Link></p> : (
          <form onSubmit={submit} noValidate>
            {err && <div className="alert" role="alert">{err}</div>}
            <div className="field"><span className="label" id="rate-label">Your rating</span>
              <div className="star-input" role="radiogroup" aria-labelledby="rate-label">
                {[1, 2, 3, 4, 5].map((n) => (<button type="button" key={n} role="radio" aria-checked={form.rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => setForm({ ...form, rating: n })} className={n <= form.rating ? 'star-on' : 'star-off'}><StarIcon /></button>))}
              </div>
            </div>
            <div className="field"><label htmlFor="rv-title">Headline (optional)</label><input id="rv-title" className="input" maxLength={100} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
            <div className="field"><label htmlFor="rv-text">Your review</label><textarea id="rv-text" className="input" maxLength={2000} value={form.reviewText} onChange={(e) => setForm({ ...form, reviewText: e.target.value })} /></div>
            <button className="btn" disabled={sending}>{sending ? 'Posting…' : 'Post review'}</button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ProductDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const { add, busy } = useCart();
  const wishlist = useWishlist();
  const { pushRecent, compare, toggleCompare, toast } = usePrefs();
  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [qty, setQty] = useState(1);
  const [tab, setTab] = useState('description');
  const [status, setStatus] = useState('loading');
  const [version, setVersion] = useState(0);
  const navigate = useNavigate();
  useTitle(product?.name);

  useEffect(() => {
    let live = true;
    setStatus('loading'); setQty(1); setTab('description');
    api.get(`/products/${id}`).then(({ data }) => { if (!live) return; setProduct(data.product); setStatus('ok'); pushRecent(data.product._id); })
      .catch((e) => live && setStatus(e.response?.status === 404 ? 'missing' : 'error'));
    api.get(`/products/${id}/related`).then(({ data }) => live && setRelated(data.products)).catch(() => {});
    return () => { live = false; };
  }, [id, version, pushRecent]);

  if (status === 'loading') return <div className="container pdp"><div className="skeleton" style={{ aspectRatio: '1' }} /><div className="stack"><div className="skeleton" style={{ height: 36 }} /><div className="skeleton" style={{ height: 24, width: '40%' }} /><div className="skeleton" style={{ height: 120 }} /></div></div>;
  if (status !== 'ok') return <div className="container empty"><h2>{status === 'missing' ? "We couldn't find that product" : 'Something went wrong'}</h2><p className="muted">{status === 'missing' ? 'It may have been removed.' : 'Please try again.'}</p><Link className="btn" to="/products">Browse products</Link></div>;

  const out = product.stock < 1;
  const max = Math.min(product.stock, 10);
  const pct = discountPct(product);
  const wished = wishlist.has(product._id);

  const buyNow = async () => { if (await add(product, qty)) navigate('/cart'); };
  const notify = async () => {
    if (!user) return navigate('/login', { state: { from: `/products/${id}` } });
    try { const { data } = await api.post(`/products/${id}/notify`); toast(data.message, 'success'); } catch (e) { toast(errorMessage(e), 'error'); }
  };
  const share = async () => {
    const url = window.location.href;
    try { if (navigator.share) await navigator.share({ title: product.name, url }); else { await navigator.clipboard.writeText(url); toast('Link copied.', 'success'); } } catch { /* cancelled */ }
  };

  return (
    <div className="container">
      <nav aria-label="Breadcrumb" className="muted" style={{ paddingTop: 16, fontSize: '.9rem' }}><Link to="/products">Shop</Link> / <Link to={`/products?category=${product.category}`}>{product.category}</Link></nav>
      <div className="pdp">
        <Gallery product={product} key={product._id} />
        <div>
          {product.brand && <div className="muted">{product.brand}</div>}
          <h1 style={{ fontSize: 'clamp(1.7rem,4vw,2.4rem)' }}>{product.name}</h1>
          <div className="row" style={{ marginBottom: 12 }}>{product.reviewCount > 0 ? <a href="#reviews" onClick={() => setTab('reviews')} style={{ textDecoration: 'none' }}><Stars value={product.rating} count={product.reviewCount} /></a> : <span className="hint">No reviews yet</span>}</div>
          <div className="pdp-price">{money(product.price)}{product.comparePrice > product.price && <> <s className="muted" style={{ fontSize: '1rem', fontWeight: 400 }}>{money(product.comparePrice)}</s> <span className="flag">{pct}% off</span></>}</div>
          <p className="hint">GST is added at checkout. Free shipping over ₹999.</p>
          <p className={out ? 'stock-low' : product.stock <= 5 ? 'stock-low' : 'stock-ok'}>{out ? 'Out of stock' : product.stock <= 5 ? `Only ${product.stock} left` : 'In stock'}</p>

          {out ? (
            <div className="row" style={{ flexWrap: 'wrap' }}><button className="btn" onClick={notify}>Email me when it's back</button><button type="button" className="btn btn-outline" aria-pressed={wished} onClick={() => wishlist.toggle(product)}>{wished ? 'Saved' : 'Save for later'}</button></div>
          ) : (
            <div className="stack">
              <div className="row" style={{ flexWrap: 'wrap' }}>
                <div className="qty" role="group" aria-label="Quantity">
                  <button type="button" aria-label="Decrease quantity" disabled={qty <= 1} onClick={() => setQty(qty - 1)}>−</button>
                  <output aria-live="polite">{qty}</output>
                  <button type="button" aria-label="Increase quantity" disabled={qty >= max} onClick={() => setQty(qty + 1)}>+</button>
                </div>
                <button className="btn grow" disabled={busy} onClick={() => add(product, qty)}>Add to cart</button>
                <button type="button" className="icon-btn" style={{ border: '1.5px solid var(--line)', borderRadius: 8 }} aria-pressed={wished} aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'} onClick={() => wishlist.toggle(product)}><HeartIcon filled={wished} style={{ color: wished ? 'var(--danger)' : undefined }} /></button>
              </div>
              <button className="btn btn-accent btn-block" disabled={busy} onClick={buyNow}>Buy now</button>
            </div>
          )}
          <div className="row" style={{ marginTop: 16, flexWrap: 'wrap' }}>
            <label className="check compare-toggle"><input type="checkbox" checked={compare.includes(product._id)} onChange={() => toggleCompare(product._id)} />Compare</label>
            <button type="button" className="link-btn" onClick={share}>Share</button>
          </div>
          {(product.colors?.length > 0 || product.sizes?.length > 0) && (
            <p className="muted" style={{ marginTop: 16 }}>{product.colors?.length > 0 && <>Colours: {product.colors.join(', ')}. </>}{product.sizes?.length > 0 && <>Sizes: {product.sizes.join(', ')}.</>}</p>
          )}
        </div>
      </div>

      <section id="reviews" style={{ paddingBottom: 30 }}>
        <div className="tabs" role="tablist">
          {[['description', 'Description'], ['specs', 'Specifications'], ['reviews', `Reviews (${product.reviewCount})`]].map(([k, l]) => (<button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>))}
        </div>
        {tab === 'description' && <p style={{ maxWidth: '70ch' }}>{product.description}</p>}
        {tab === 'specs' && (product.specs?.length ? <table className="specs"><tbody>{product.specs.map((s) => <tr key={s.key}><th scope="row">{s.key}</th><td>{s.value}</td></tr>)}<tr><th scope="row">SKU</th><td>{product.sku}</td></tr></tbody></table> : <p className="muted">No specifications listed. SKU {product.sku}.</p>)}
        {tab === 'reviews' && <Reviews productId={product._id} onChange={() => setVersion((v) => v + 1)} />}
      </section>

      {related.length > 0 && (<section style={{ paddingBottom: 30 }}><h2>You might also like</h2><div className="grid">{related.slice(0, 4).map((p) => <ProductCard key={p._id} product={p} />)}</div></section>)}
    </div>
  );
}
