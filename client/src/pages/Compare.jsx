import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import Stars from '../components/Stars';
import { useCart } from '../context/CartContext';
import { usePrefs } from '../context/PrefsContext';
import { money, img } from '../utils/format';
import useTitle from '../utils/useTitle';

export default function Compare() {
  useTitle('Compare products');
  const { compare, toggleCompare, clearCompare } = usePrefs();
  const { add } = useCart();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!compare.length) { setProducts([]); setLoading(false); return; }
    setLoading(true);
    api.get('/products', { params: { ids: compare.join(','), limit: 4 } }).then(({ data }) => {
      const order = new Map(compare.map((id, i) => [id, i]));
      setProducts([...data.products].sort((a, b) => order.get(a._id) - order.get(b._id)));
    }).catch(() => setProducts([])).finally(() => setLoading(false));
  }, [compare]);

  if (loading) return <div className="spinner" role="status" aria-label="Loading" />;
  if (products.length < 1) return <div className="container empty"><h2>Pick products to compare</h2><p className="muted">Tick “Compare” on up to four products and they'll line up here.</p><Link to="/products" className="btn">Browse products</Link></div>;

  const specKeys = [...new Set(products.flatMap((p) => (p.specs || []).map((s) => s.key)))];
  const row = (label, render) => (<tr><th scope="row">{label}</th>{products.map((p) => <td key={p._id}>{render(p)}</td>)}</tr>);

  return (
    <div className="container" style={{ paddingBottom: 40 }}>
      <div className="page-title row-between"><h1 style={{ fontSize: 'clamp(1.7rem,4vw,2.4rem)' }}>Compare</h1><button className="btn btn-outline btn-sm" onClick={clearCompare}>Clear all</button></div>
      {products.length < 2 && <p className="muted">Add at least one more product to see differences side by side.</p>}
      <div className="compare-wrap">
        <table className="compare">
          <thead><tr><th scope="col" /> {products.map((p) => (<th scope="col" key={p._id} style={{ background: 'var(--surface)' }}><Link to={`/products/${p._id}`}><img src={img(p)} alt="" width="140" height="140" style={{ borderRadius: 8, objectFit: 'cover', marginBottom: 8 }} />{p.name}</Link><div><button className="link-btn" onClick={() => toggleCompare(p._id)}>Remove</button></div></th>))}</tr></thead>
          <tbody>
            {row('Price', (p) => <b>{money(p.price)}</b>)}
            {row('Rating', (p) => (p.reviewCount ? <Stars value={p.rating} count={p.reviewCount} /> : <span className="muted">No reviews</span>))}
            {row('Brand', (p) => p.brand || '—')}
            {row('Category', (p) => p.category)}
            {row('Availability', (p) => (p.stock < 1 ? <span className="stock-low">Out of stock</span> : p.stock <= 5 ? <span className="stock-low">Only {p.stock} left</span> : <span className="stock-ok">In stock</span>))}
            {row('Colours', (p) => (p.colors?.length ? p.colors.join(', ') : '—'))}
            {specKeys.map((k) => row(k, (p) => p.specs?.find((s) => s.key === k)?.value || '—'))}
            {row('', (p) => <button className="btn btn-sm" disabled={p.stock < 1} onClick={() => add(p, 1)}>Add to cart</button>)}
          </tbody>
        </table>
      </div>
    </div>
  );
}
