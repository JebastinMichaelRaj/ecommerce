import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import ProductCard, { ProductGridSkeleton } from '../components/ProductCard';
import { usePrefs } from '../context/PrefsContext';
import { money, img } from '../utils/format';
import useTitle from '../utils/useTitle';

function Row({ title, to, children }) {
  return (
    <section className="section container">
      <div className="row-between" style={{ marginBottom: 18 }}>
        <h2 style={{ margin: 0 }}>{title}</h2>
        {to && <Link to={to}>See all</Link>}
      </div>
      {children}
    </section>
  );
}

export default function Home() {
  useTitle('');
  const { recent } = usePrefs();
  const [data, setData] = useState({ loading: true });

  useEffect(() => {
    let live = true;
    const ids = recent.join(',');
    Promise.all([
      api.get('/products', { params: { featured: 'true', limit: 5 } }),
      api.get('/products', { params: { sort: 'newest', limit: 8 } }),
      api.get('/products', { params: { deals: 'true', sort: 'popular', limit: 4 } }),
      api.get('/products/categories'),
      ids ? api.get('/products', { params: { ids, limit: 12 } }) : Promise.resolve(null),
      api.get('/products/recommendations', { params: { ids } }),
    ]).then(([featured, latest, deals, cats, viewed, recs]) => {
      if (!live) return;
      const order = new Map(recent.map((id, i) => [id, i]));
      setData({
        featured: featured.data.products, latest: latest.data.products, deals: deals.data.products, categories: cats.data.categories,
        viewed: viewed ? [...viewed.data.products].sort((a, b) => order.get(a._id) - order.get(b._id)).slice(0, 4) : [],
        recs: recs.data.products.slice(0, 4),
      });
    }).catch(() => live && setData({ error: true }));
    return () => { live = false; };
  }, [recent]);

  if (data.error) return <div className="container empty"><h2>The shelves are taking a moment</h2><p className="muted">We couldn't load the shop. Please refresh in a few seconds.</p><button className="btn" onClick={() => window.location.reload()}>Refresh</button></div>;

  return (
    <>
      <section className="container hero">
        <div>
          <h1>Everyday things, made well.</h1>
          <p className="lead">Cookware that outlives trends, notebooks you'll finish, bags that carry the week. Chosen for how they feel on day one thousand.</p>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <Link to="/products" className="btn">Shop everything</Link>
            <Link to="/products?deals=true" className="btn btn-outline">See current deals</Link>
          </div>
        </div>
        <div className="hero-tiles" aria-label="Featured products">
          {(data.featured || Array.from({ length: 5 })).slice(0, 5).map((p, i) => p ? (
            <Link key={p._id} to={`/products/${p._id}`} className="hero-tile" aria-label={p.name}>
              <img src={img(p)} alt="" width="500" height="500" fetchpriority={i === 0 ? 'high' : undefined} />
              <span className="price-tag">{money(p.price)}</span>
            </Link>
          ) : <div key={i} className="hero-tile skeleton" />)}
        </div>
      </section>

      {data.categories?.length > 0 && (
        <Row title="Shop by category">
          <div className="cat-grid">
            {data.categories.map((c) => (
              <Link key={c.name} to={`/products?category=${encodeURIComponent(c.name)}`} className="cat-tile">
                {c.image && <img src={c.image} alt="" loading="lazy" width="400" height="300" />}
                <span>{c.name}<small>{c.count} items</small></span>
              </Link>
            ))}
          </div>
        </Row>
      )}

      <Row title="New arrivals" to="/products?sort=newest">{data.loading ? <ProductGridSkeleton n={4} /> : <div className="grid">{data.latest.slice(0, 8).map((p) => <ProductCard key={p._id} product={p} />)}</div>}</Row>

      <section className="container">
        <div className="promo">
          <div><h2>10% off your first order</h2><p style={{ margin: 0 }}>Use <code>WELCOME10</code> at checkout on orders over ₹500. Free shipping above ₹999.</p></div>
          <Link to="/products" className="btn btn-accent">Start shopping</Link>
        </div>
      </section>

      {data.deals?.length > 0 && <Row title="Latest deals" to="/products?deals=true"><div className="grid">{data.deals.map((p) => <ProductCard key={p._id} product={p} />)}</div></Row>}
      {data.viewed?.length > 0 && <Row title="Pick up where you left off"><div className="grid">{data.viewed.map((p) => <ProductCard key={p._id} product={p} />)}</div></Row>}
      {data.recs?.length > 0 && <Row title={recent.length ? 'Picked for you' : 'Customer favourites'}><div className="grid">{data.recs.map((p) => <ProductCard key={p._id} product={p} />)}</div></Row>}
    </>
  );
}
