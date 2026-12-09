import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../services/api';
import ProductCard from '../components/ProductCard';
import useTitle from '../utils/useTitle';

export default function SharedWishlist() {
  const { token } = useParams();
  const [state, setState] = useState({ loading: true });
  useTitle(state.owner ? `${state.owner}'s wishlist` : 'Shared wishlist');
  useEffect(() => { api.get(`/users/wishlist/shared/${token}`).then(({ data }) => setState({ loading: false, ...data })).catch(() => setState({ loading: false, missing: true })); }, [token]);

  if (state.loading) return <div className="spinner" role="status" aria-label="Loading" />;
  if (state.missing) return <div className="container empty"><h2>This wishlist link is no longer active</h2><p className="muted">The owner may have turned sharing off.</p><Link to="/products" className="btn">Browse products</Link></div>;
  return (
    <div className="container" style={{ paddingBottom: 40 }}>
      <div className="page-title"><h1 style={{ fontSize: 'clamp(1.7rem,4vw,2.4rem)' }}>{state.owner}'s wishlist</h1><p className="muted">{state.products.length} items they'd love.</p></div>
      {state.products.length ? <div className="grid">{state.products.map((p) => <ProductCard key={p._id} product={p} />)}</div> : <p className="muted">This list is empty right now.</p>}
    </div>
  );
}
