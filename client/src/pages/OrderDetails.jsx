import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../services/api';
import { openRazorpay } from '../services/payment';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { usePrefs } from '../context/PrefsContext';
import { moneyExact, date, img, errorMessage } from '../utils/format';
import useTitle from '../utils/useTitle';

const STEPS = ['Processing', 'Shipped', 'Delivered'];
const CANCEL_HOURS = 24;
const RETURN_DAYS = 7;

export default function OrderDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const { refresh } = useCart();
  const { toast } = usePrefs();
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [failed, setFailed] = useState(false);
  const [working, setWorking] = useState(false);
  const [returnReason, setReturnReason] = useState('');
  const [showReturn, setShowReturn] = useState(false);
  useTitle(order ? `Order ${order.orderNumber}` : 'Order');

  const load = useCallback(() => api.get(`/orders/${id}`).then(({ data }) => setOrder(data.order)).catch(() => setFailed(true)), [id]);
  useEffect(() => { load(); }, [load]);

  // "Live" tracking: poll every 30s while the order is still moving and the tab is visible.
  useEffect(() => {
    if (!order || ['Delivered', 'Cancelled'].includes(order.status)) return undefined;
    const t = setInterval(() => { if (document.visibilityState === 'visible') load(); }, 30000);
    return () => clearInterval(t);
  }, [order, load]);

  const run = async (fn, okMsg) => {
    setWorking(true);
    try { await fn(); if (okMsg) toast(okMsg, 'success'); await load(); } catch (e) { toast(e?.dismissed ? 'Payment window closed.' : errorMessage(e, e.message), 'error'); } finally { setWorking(false); }
  };

  if (failed) return <div className="container empty"><h2>Order not found</h2><Link to="/orders" className="btn">Back to orders</Link></div>;
  if (!order) return <div className="spinner" role="status" aria-label="Loading" />;

  const hoursOld = (Date.now() - new Date(order.orderedDate).getTime()) / 36e5;
  const paid = order.paymentStatus === 'paid';
  const canCancel = order.status === 'Processing' && hoursOld <= CANCEL_HOURS;
  const awaitingPayment = !paid && order.status !== 'Cancelled' && order.paymentStatus !== 'refunded';
  const delivered = order.statusHistory.filter((h) => h.status === 'Delivered').pop();
  const canReturn = order.status === 'Delivered' && !order.returnRequest?.status && (!delivered || Date.now() - new Date(delivered.at).getTime() <= RETURN_DAYS * 864e5);
  const reached = (s) => order.statusHistory.find((h) => h.status === s && (s !== 'Processing' || paid));

  const pay = () => run(async () => {
    const { data } = await api.post(`/orders/${order._id}/retry-payment`);
    const res = await openRazorpay(data.razorpay, user);
    await api.post('/orders/verify-payment', res);
    navigate(`/order-confirmation/${order._id}`);
  });
  const cancel = () => { if (window.confirm('Cancel this order? Paid orders are refunded to the original payment method.')) run(() => api.put(`/orders/${order._id}/cancel`, {}), 'Order cancelled.'); };
  const reorder = () => run(async () => { const { data } = await api.post(`/orders/${order._id}/reorder`); await refresh(); toast(`${data.added} item${data.added > 1 ? 's' : ''} added to your cart.`, 'success'); navigate('/cart'); });
  const sendReturn = (e) => { e.preventDefault(); run(async () => { await api.post(`/orders/${order._id}/return`, { reason: returnReason }); setShowReturn(false); }, 'Return requested. We will email you.'); };

  return (
    <div className="container" style={{ paddingBottom: 40 }}>
      <div className="page-title"><Link to="/orders" className="muted">‹ All orders</Link><h1 style={{ fontSize: 'clamp(1.7rem,4vw,2.4rem)', marginTop: 8 }}>Order {order.orderNumber}</h1>
        <div className="row" style={{ flexWrap: 'wrap' }}><span className={`status status-${order.status}`}>{order.status}</span><span className="muted">Placed {date(order.orderedDate)}</span>{paid && order.status !== 'Cancelled' && <span className="muted">· {order.status === 'Delivered' ? 'Delivered' : 'Arrives by'} {date(order.deliveryDate)}</span>}</div>
      </div>

      {awaitingPayment && <div className="alert alert-warn" role="status"><b>Payment not completed.</b> Your items aren't reserved until payment goes through. <button className="btn btn-sm" style={{ marginLeft: 8 }} disabled={working} onClick={pay}>Pay {moneyExact(order.totalAmount)}</button></div>}
      {order.paymentStatus === 'refunded' && <div className="alert alert-ok" role="status">A refund of {moneyExact(order.totalAmount)} has been issued. Banks usually take 5-7 business days to show it.</div>}
      {order.paymentStatus === 'refund_pending' && <div className="alert alert-warn" role="status">Your refund is being processed. We'll email you once it's issued.</div>}

      <div className="two-col">
        <div className="stack">
          {order.status !== 'Cancelled' && paid && (
            <section className="panel" aria-label="Tracking">
              <h2 style={{ fontSize: '1.2rem' }}>Tracking</h2>
              <ol className="timeline">
                {STEPS.map((s) => { const h = reached(s); return (<li key={s} className={h ? '' : 'todo'}><b>{s === 'Processing' ? 'Order confirmed' : s}</b>{h && <div className="muted" style={{ fontSize: '.88rem' }}>{date(h.at, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}{h.note && s !== 'Processing' ? ` · ${h.note}` : ''}</div>}{s === 'Shipped' && order.trackingNumber && <div className="muted" style={{ fontSize: '.88rem' }}>Tracking no. {order.trackingNumber}</div>}</li>); })}
              </ol>
              {!['Delivered'].includes(order.status) && <p className="hint" style={{ marginBottom: 0 }}>This page refreshes automatically.</p>}
            </section>
          )}
          <section className="panel">
            <h2 style={{ fontSize: '1.2rem' }}>Items</h2>
            {order.items.map((i) => (<div className="row" key={i.product} style={{ padding: '8px 0' }}><img src={img({ images: [i.image] })} alt="" width="56" height="56" style={{ borderRadius: 6, objectFit: 'cover' }} /><span className="grow"><Link to={`/products/${i.product}`}>{i.name}</Link><br /><span className="muted">{moneyExact(i.price)} × {i.quantity}</span></span><b>{moneyExact(i.price * i.quantity)}</b></div>))}
          </section>
          {order.returnRequest?.status && <section className="panel"><h2 style={{ fontSize: '1.2rem' }}>Return</h2><p>Status: <b>{order.returnRequest.status}</b>. Reason: {order.returnRequest.reason}</p>{order.returnRequest.adminNote && <p className="muted">Note from us: {order.returnRequest.adminNote}</p>}</section>}
        </div>

        <aside className="stack">
          <div className="summary">
            <h2 style={{ fontSize: '1.2rem' }}>Payment</h2>
            <div className="line"><span>Subtotal</span><span>{moneyExact(order.itemsTotal)}</span></div>
            {order.discount > 0 && <div className="line"><span>Discount {order.coupon?.code && `(${order.coupon.code})`}</span><span>−{moneyExact(order.discount)}</span></div>}
            <div className="line"><span>Shipping</span><span>{order.shippingFee ? moneyExact(order.shippingFee) : 'Free'}</span></div>
            <div className="line"><span>GST</span><span>{moneyExact(order.tax)}</span></div>
            <div className="line total"><span>Total</span><span>{moneyExact(order.totalAmount)}</span></div>
          </div>
          <div className="panel"><b>Ships to</b><br />{order.shippingAddress.fullName} · {order.shippingAddress.phone}<br />{order.shippingAddress.line1}{order.shippingAddress.line2 ? `, ${order.shippingAddress.line2}` : ''}<br />{order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.postalCode}</div>
          <div className="stack">
            <button className="btn btn-block" disabled={working} onClick={reorder}>Order these items again</button>
            {canCancel && <button className="btn btn-outline btn-block" disabled={working} onClick={cancel}>Cancel order</button>}
            {order.status === 'Processing' && !canCancel && paid && <p className="hint">Cancellation is available for {CANCEL_HOURS} hours after ordering.</p>}
            {canReturn && !showReturn && <button className="btn btn-outline btn-block" onClick={() => setShowReturn(true)}>Request a return</button>}
            {showReturn && (<form onSubmit={sendReturn} className="panel"><div className="field"><label htmlFor="ret">Why are you returning this?</label><textarea id="ret" className="input" required minLength={5} value={returnReason} onChange={(e) => setReturnReason(e.target.value)} /></div><div className="row"><button className="btn btn-sm" disabled={working}>Send request</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowReturn(false)}>Never mind</button></div></form>)}
          </div>
        </aside>
      </div>
    </div>
  );
}
