import { Link, useNavigate } from 'react-router-dom';
import Cart from '../components/Cart';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { money } from '../utils/format';
import useTitle from '../utils/useTitle';

export default function CartPage() {
  useTitle('Your cart');
  const { items, subtotal, count, hasProblems } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const purchasable = items.filter((i) => !i.outOfStock);

  if (!items.length) {
    return (<div className="container empty"><h2>Your cart is empty</h2><p className="muted">Add something you'll use every day and it will wait for you here.</p><Link to="/products" className="btn">Browse products</Link></div>);
  }

  const checkout = () => (user ? navigate('/checkout') : navigate('/login', { state: { from: '/checkout' } }));

  return (
    <div className="container">
      <div className="page-title"><h1 style={{ fontSize: 'clamp(1.7rem,4vw,2.4rem)' }}>Your cart ({count})</h1></div>
      <div className="two-col">
        <Cart />
        <aside className="summary" aria-label="Order summary">
          <h2 style={{ fontSize: '1.2rem' }}>Summary</h2>
          <div className="line"><span>Subtotal</span><b>{money(subtotal)}</b></div>
          <p className="hint">Shipping and GST are calculated at checkout. Free shipping on orders over ₹999.</p>
          {hasProblems && <div className="alert alert-warn" role="alert">Some items need attention before you can check out.</div>}
          <button className="btn btn-block" disabled={hasProblems || !purchasable.length} onClick={checkout}>{user ? 'Proceed to checkout' : 'Sign in to check out'}</button>
          <p style={{ textAlign: 'center', marginTop: 12, marginBottom: 0 }}><Link to="/products">Continue shopping</Link></p>
        </aside>
      </div>
    </div>
  );
}
