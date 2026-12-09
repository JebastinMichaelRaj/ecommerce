import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { openRazorpay } from '../services/payment';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { usePrefs } from '../context/PrefsContext';
import { money, moneyExact, errorMessage, fieldErrors, img } from '../utils/format';
import useTitle from '../utils/useTitle';

const EMPTY = { fullName: '', phone: '', line1: '', line2: '', city: '', state: '', postalCode: '', country: 'India' };

function validate(a) {
  const e = {};
  if (a.fullName.trim().length < 2) e.fullName = 'Enter the recipient’s full name.';
  if (!/^[+\d][\d\s-]{8,14}$/.test(a.phone.trim())) e.phone = 'Enter a valid phone number.';
  if (a.line1.trim().length < 3) e.line1 = 'Enter the street address.';
  if (a.city.trim().length < 2) e.city = 'Enter the city.';
  if (a.state.trim().length < 2) e.state = 'Enter the state.';
  if (!/^[A-Za-z0-9 -]{4,10}$/.test(a.postalCode.trim())) e.postalCode = 'Enter a valid PIN code.';
  return e;
}

function AddressForm({ value, onChange, errors, prefix }) {
  const f = (name, label, props = {}) => (
    <div className="field">
      <label htmlFor={`${prefix}-${name}`}>{label}</label>
      <input id={`${prefix}-${name}`} className="input" value={value[name]} aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `${prefix}-${name}-e` : undefined} onChange={(e) => onChange({ ...value, [name]: e.target.value })} {...props} />
      {errors[name] && <span className="error-text" id={`${prefix}-${name}-e`}>{errors[name]}</span>}
    </div>
  );
  return (
    <div className="form-grid cols-2">
      {f('fullName', 'Full name', { autoComplete: 'name' })}
      {f('phone', 'Phone', { autoComplete: 'tel', inputMode: 'tel' })}
      <div style={{ gridColumn: '1 / -1' }}>{f('line1', 'Address', { autoComplete: 'address-line1' })}</div>
      <div style={{ gridColumn: '1 / -1' }}>{f('line2', 'Apartment, landmark (optional)', { autoComplete: 'address-line2' })}</div>
      {f('city', 'City', { autoComplete: 'address-level2' })}
      {f('state', 'State', { autoComplete: 'address-level1' })}
      {f('postalCode', 'PIN code', { autoComplete: 'postal-code', inputMode: 'numeric' })}
      {f('country', 'Country', { readOnly: true })}
    </div>
  );
}

export default function Checkout() {
  useTitle('Checkout');
  const { user } = useAuth();
  const { items, refresh, clearLocal, hasProblems } = useCart();
  const { toast } = usePrefs();
  const navigate = useNavigate();

  const [ship, setShip] = useState(() => ({ ...EMPTY, fullName: `${user.firstName} ${user.lastName}`, phone: user.phone || '', ...(user.address || {}) }));
  const [sameBilling, setSameBilling] = useState(true);
  const [bill, setBill] = useState(EMPTY);
  const [errs, setErrs] = useState({ ship: {}, bill: {} });
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState(null); // applied code
  const [couponMsg, setCouponMsg] = useState('');
  const [totals, setTotals] = useState(null);
  const [paying, setPaying] = useState(false);
  const [banner, setBanner] = useState('');

  useEffect(() => { refresh().catch(() => {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Totals always come from the server so the summary matches what Razorpay will charge.
  useEffect(() => {
    if (!items.length) return;
    api.post('/orders/quote', { code: coupon || undefined }).then(({ data }) => setTotals(data.totals)).catch((e) => { if (coupon) { setCoupon(null); setCouponMsg(errorMessage(e)); } });
  }, [items, coupon]);

  if (!items.length && !paying) return <div className="container empty"><h2>Your cart is empty</h2><Link to="/products" className="btn">Browse products</Link></div>;

  const applyCoupon = async (e) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    try {
      const { data } = await api.post('/orders/coupon/validate', { code: couponInput.trim() });
      setCoupon(data.code); setTotals(data.totals); setCouponMsg(`${data.code} applied${data.description ? `: ${data.description}` : ''}.`);
    } catch (ex) { setCoupon(null); setCouponMsg(errorMessage(ex)); }
  };

  const pay = async () => {
    setBanner('');
    const e = { ship: validate(ship), bill: sameBilling ? {} : validate(bill) };
    setErrs(e);
    if (Object.keys(e.ship).length || Object.keys(e.bill).length) { setBanner('Please fix the highlighted fields.'); document.getElementById('shipping-heading')?.scrollIntoView({ behavior: 'smooth' }); return; }
    setPaying(true);
    let order;
    try {
      const { data } = await api.post('/orders', { shippingAddress: ship, billingAddress: sameBilling ? undefined : bill, couponCode: coupon || undefined });
      order = data.order;
      const response = await openRazorpay(data.razorpay, user);
      const verified = await api.post('/orders/verify-payment', response);
      clearLocal();
      navigate(`/order-confirmation/${verified.data.order._id}`, { replace: true });
    } catch (ex) {
      if (ex?.dismissed) { setBanner('Payment window closed. Your order is saved. You can try again whenever you like.'); if (order) toast('Order saved as awaiting payment.'); }
      else {
        const fe = fieldErrors(ex);
        if (Object.keys(fe).length) setErrs({ ship: Object.fromEntries(Object.entries(fe).filter(([k]) => k.startsWith('shippingAddress.')).map(([k, v]) => [k.replace('shippingAddress.', ''), v])), bill: {} });
        setBanner(errorMessage(ex, ex.message));
        if (ex?.response?.data?.code === 'STOCK' || ex?.response?.data?.code === 'REFUNDED') refresh().catch(() => {});
      }
    } finally { setPaying(false); }
  };

  return (
    <div className="container">
      <div className="page-title"><h1 style={{ fontSize: 'clamp(1.7rem,4vw,2.4rem)' }}>Checkout</h1></div>
      <div className="two-col">
        <div className="stack">
          {banner && <div className="alert" role="alert">{banner}</div>}
          {hasProblems && <div className="alert alert-warn" role="alert">Some cart items are unavailable. <Link to="/cart">Review your cart</Link> before paying.</div>}
          <section className="panel">
            <h2 id="shipping-heading" style={{ fontSize: '1.2rem' }}>Shipping address</h2>
            <AddressForm value={ship} onChange={setShip} errors={errs.ship} prefix="ship" />
            <label className="check"><input type="checkbox" checked={sameBilling} onChange={(e) => setSameBilling(e.target.checked)} />Billing address is the same as shipping</label>
          </section>
          {!sameBilling && (<section className="panel"><h2 style={{ fontSize: '1.2rem' }}>Billing address</h2><AddressForm value={bill} onChange={setBill} errors={errs.bill} prefix="bill" /></section>)}
          <section className="panel">
            <h2 style={{ fontSize: '1.2rem' }}>Payment</h2>
            <p className="muted" style={{ marginBottom: 0 }}>You'll pay securely with Razorpay: UPI, cards, netbanking and wallets. In test mode use the test card numbers from Razorpay's docs.</p>
          </section>
        </div>

        <aside className="summary" aria-label="Order summary">
          <h2 style={{ fontSize: '1.2rem' }}>Order summary</h2>
          {items.map(({ product, quantity, outOfStock }) => (
            <div key={product._id} className="row" style={{ padding: '8px 0', opacity: outOfStock ? .5 : 1 }}>
              <img src={img(product)} alt="" width="48" height="48" style={{ borderRadius: 6, objectFit: 'cover' }} />
              <span className="grow">{product.name}<br /><span className="muted" style={{ fontSize: '.85rem' }}>Qty {quantity}</span></span>
              <span>{money(product.price * quantity)}</span>
            </div>
          ))}
          <form onSubmit={applyCoupon} className="field" style={{ marginTop: 14 }}>
            <label htmlFor="coupon">Promo code</label>
            <div className="coupon-row"><input id="coupon" className="input" value={couponInput} onChange={(e) => setCouponInput(e.target.value.toUpperCase())} placeholder="WELCOME10" /><button className="btn btn-outline">Apply</button></div>
            {couponMsg && <span className={coupon ? 'stock-ok' : 'error-text'} role="status">{couponMsg}</span>}
          </form>
          {totals && (
            <dl>
              <div className="line"><dt>Subtotal</dt><dd style={{ margin: 0 }}>{moneyExact(totals.itemsTotal)}</dd></div>
              {totals.discount > 0 && <div className="line"><dt>Discount ({coupon})</dt><dd style={{ margin: 0, color: 'var(--success)' }}>−{moneyExact(totals.discount)}</dd></div>}
              <div className="line"><dt>Shipping</dt><dd style={{ margin: 0 }}>{totals.shippingFee ? moneyExact(totals.shippingFee) : 'Free'}</dd></div>
              <div className="line"><dt>GST</dt><dd style={{ margin: 0 }}>{moneyExact(totals.tax)}</dd></div>
              <div className="line total"><dt>Total</dt><dd style={{ margin: 0 }}>{moneyExact(totals.totalAmount)}</dd></div>
            </dl>
          )}
          <button className="btn btn-block" style={{ marginTop: 14 }} disabled={paying || hasProblems || !totals} onClick={pay}>{paying ? 'Processing…' : `Pay ${totals ? moneyExact(totals.totalAmount) : ''}`}</button>
        </aside>
      </div>
    </div>
  );
}
