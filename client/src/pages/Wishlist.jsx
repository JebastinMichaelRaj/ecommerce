import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import ProductCard from '../components/ProductCard';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { usePrefs } from '../context/PrefsContext';
import { errorMessage, money, img } from '../utils/format';
import useTitle from '../utils/useTitle';

export default function Wishlist() {
  useTitle('Wishlist');
  const { add } = useCart();
  const wishlist = useWishlist();
  const { toast } = usePrefs();
  const [state, setState] = useState({ loading: true, products: [], shareToken: null });

  useEffect(() => { api.get('/users/wishlist').then(({ data }) => setState({ loading: false, ...data })).catch(() => setState({ loading: false, products: [], error: true })); }, []);
  // Keep the list in sync when an item is removed via its heart button.
  const shown = state.products.filter((p) => wishlist.ids.includes(p._id));
  const link = state.shareToken ? `${window.location.origin}/wishlist/shared/${state.shareToken}` : '';

  const moveToCart = async (p) => { if (await add(p, 1)) await wishlist.toggle(p); };
  const share = async () => {
    try {
      const { data } = await api.post('/users/wishlist/share');
      setState((s) => ({ ...s, shareToken: data.shareToken }));
      await navigator.clipboard?.writeText(`${window.location.origin}/wishlist/shared/${data.shareToken}`);
      toast('Share link copied.', 'success');
    } catch (e) { toast(errorMessage(e), 'error'); }
  };
  const stop = async () => { try { await api.delete('/users/wishlist/share'); setState((s) => ({ ...s, shareToken: null })); toast('Sharing turned off.', 'success'); } catch (e) { toast(errorMessage(e), 'error'); } };

  return (
    <div className="container" style={{ paddingBottom: 40 }}>
      <div className="page-title row-between"><h1 style={{ fontSize: 'clamp(1.7rem,4vw,2.4rem)' }}>Your wishlist</h1>{shown.length > 0 && <button className="btn btn-outline btn-sm" onClick={share}>{state.shareToken ? 'Copy share link' : 'Share wishlist'}</button>}</div>
      {state.shareToken && <div className="alert alert-ok">Anyone with this link can view your list: <code style={{ wordBreak: 'break-all' }}>{link}</code> <button className="link-btn" onClick={stop}>Turn off sharing</button></div>}
      {state.loading ? <div className="spinner" /> : shown.length === 0 ? (
        <div className="empty"><h2>Nothing saved yet</h2><p className="muted">Tap the heart on anything you like and it will wait here.</p><Link to="/products" className="btn">Browse products</Link></div>
      ) : (
        <div className="grid">
          {shown.map((p) => (
            <div key={p._id}>
              <ProductCard product={p} />
              {p.stock > 0 && <button className="btn btn-sm btn-block" style={{ marginTop: 8 }} onClick={() => moveToCart(p)}>Move to cart · {money(p.price)}</button>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
