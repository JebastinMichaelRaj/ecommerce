import { useCallback, useEffect, useState } from 'react';
import api from '../../services/api';
import Pagination from '../../components/Pagination';
import { usePrefs } from '../../context/PrefsContext';
import { moneyExact, date, errorMessage } from '../../utils/format';
import useTitle from '../../utils/useTitle';

function OrderModal({ id, onClose, onChanged }) {
  const { toast } = usePrefs();
  const [order, setOrder] = useState(null);
  const [tracking, setTracking] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api.get(`/admin/orders/${id}`).then(({ data }) => { setOrder(data.order); setTracking(data.order.trackingNumber || ''); }).catch((e) => toast(errorMessage(e), 'error')), [id, toast]);
  useEffect(() => { load(); }, [load]);

  const act = async (fn, msg) => { setBusy(true); try { await fn(); toast(msg, 'success'); await load(); onChanged(); } catch (e) { toast(errorMessage(e), 'error'); } finally { setBusy(false); } };
  const setStatus = (status) => act(() => api.put(`/admin/orders/${id}/status`, { status, trackingNumber: tracking || undefined, note: note || undefined }), `Order marked ${status.toLowerCase()}.`);
  const returnAction = (status) => act(() => api.put(`/admin/orders/${id}/return`, { status, adminNote: note || undefined }), `Return ${status.toLowerCase()}.`);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Order details">
      <div className="modal">
        {!order ? <div className="spinner" /> : (
          <>
            <div className="row-between"><h2 style={{ margin: 0 }}>{order.orderNumber}</h2><button className="btn btn-ghost btn-sm" onClick={onClose}>Close</button></div>
            <p className="muted">{date(order.orderedDate)} · <span className={`status status-${order.status}`}>{order.status}</span> · Payment: {order.paymentStatus.replace('_', ' ')}</p>
            <div className="form-grid cols-2">
              <div><b>Customer</b><br />{order.user ? `${order.user.firstName} ${order.user.lastName}` : 'Deleted user'}<br />{order.user?.email}<br />{order.shippingAddress.phone}</div>
              <div><b>Ship to</b><br />{order.shippingAddress.fullName}<br />{order.shippingAddress.line1}{order.shippingAddress.line2 ? `, ${order.shippingAddress.line2}` : ''}<br />{order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.postalCode}</div>
            </div>
            <table className="table" style={{ minWidth: 0, margin: '16px 0' }}><tbody>
              {order.items.map((i) => (<tr key={i.product}><td>{i.name}<br /><span className="muted">{i.sku}</span></td><td>× {i.quantity}</td><td className="right">{moneyExact(i.price * i.quantity)}</td></tr>))}
              {order.discount > 0 && <tr><td colSpan={2}>Discount {order.coupon?.code}</td><td className="right">−{moneyExact(order.discount)}</td></tr>}
              <tr><td colSpan={2}>Shipping + GST</td><td className="right">{moneyExact(order.shippingFee + order.tax)}</td></tr>
              <tr><td colSpan={2}><b>Total</b></td><td className="right"><b>{moneyExact(order.totalAmount)}</b></td></tr>
            </tbody></table>
            {order.razorpayPaymentId && <p className="hint">Razorpay payment {order.razorpayPaymentId}{order.refundId ? ` · refund ${order.refundId}` : ''}</p>}

            {order.status !== 'Cancelled' && (
              <div className="stack">
                <div className="form-grid cols-2">
                  <div className="field"><label htmlFor="trk">Tracking number</label><input id="trk" className="input" value={tracking} onChange={(e) => setTracking(e.target.value)} /></div>
                  <div className="field"><label htmlFor="note">Note (optional)</label><input id="note" className="input" value={note} onChange={(e) => setNote(e.target.value)} /></div>
                </div>
                <div className="row" style={{ flexWrap: 'wrap' }}>
                  {order.status === 'Processing' && <button className="btn btn-sm" disabled={busy || order.paymentStatus !== 'paid'} onClick={() => setStatus('Shipped')}>Mark shipped</button>}
                  {order.status === 'Shipped' && <><button className="btn btn-sm" disabled={busy} onClick={() => setStatus('Delivered')}>Mark delivered</button><button className="btn btn-outline btn-sm" disabled={busy || !tracking} onClick={() => setStatus('Shipped')}>Save tracking</button></>}
                  {order.status !== 'Delivered' && <button className="btn btn-danger btn-sm" disabled={busy} onClick={() => window.confirm('Cancel this order? Paid orders are refunded and stock is restored.') && setStatus('Cancelled')}>Cancel order</button>}
                </div>
              </div>
            )}
            {order.returnRequest?.status && (
              <div className="panel" style={{ marginTop: 16 }}>
                <b>Return: {order.returnRequest.status}</b><p style={{ marginBottom: 8 }}>“{order.returnRequest.reason}”</p>
                {order.returnRequest.status === 'Requested' && <div className="row"><button className="btn btn-sm" disabled={busy} onClick={() => returnAction('Approved')}>Approve</button><button className="btn btn-outline btn-sm" disabled={busy} onClick={() => returnAction('Rejected')}>Reject</button></div>}
                {order.returnRequest.status === 'Approved' && <button className="btn btn-sm" disabled={busy} onClick={() => window.confirm('Mark as received? This refunds the customer and restocks the items.') && returnAction('Completed')}>Item received: refund &amp; restock</button>}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default function AdminOrders() {
  useTitle('Admin: orders');
  const [filters, setFilters] = useState({ status: '', q: '', returns: false });
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ orders: [], pages: 1, loading: true });
  const [open, setOpen] = useState(null);
  const { toast } = usePrefs();

  const load = useCallback(() => api.get('/admin/orders', { params: { page, status: filters.status || undefined, q: filters.q || undefined, returns: filters.returns || undefined } }).then(({ data: d }) => setData({ ...d, loading: false })).catch((e) => { setData((s) => ({ ...s, loading: false })); toast(errorMessage(e), 'error'); }), [page, filters, toast]);
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, [load]);

  return (
    <div className="stack">
      <h1 style={{ fontSize: '1.8rem', margin: 0 }}>Orders</h1>
      <div className="row" style={{ flexWrap: 'wrap' }}>
        <input className="input" style={{ maxWidth: 300 }} placeholder="Order number, name or email" aria-label="Search orders" value={filters.q} onChange={(e) => { setFilters({ ...filters, q: e.target.value }); setPage(1); }} />
        <select className="input" style={{ width: 'auto' }} aria-label="Filter by status" value={filters.status} onChange={(e) => { setFilters({ ...filters, status: e.target.value }); setPage(1); }}><option value="">All statuses</option>{['Processing', 'Shipped', 'Delivered', 'Cancelled'].map((s) => <option key={s}>{s}</option>)}</select>
        <label className="check"><input type="checkbox" checked={filters.returns} onChange={(e) => { setFilters({ ...filters, returns: e.target.checked }); setPage(1); }} />Has return request</label>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Total</th><th>Payment</th><th>Status</th><th /></tr></thead>
          <tbody>
            {data.loading ? <tr><td colSpan={7}><div className="spinner" /></td></tr> : data.orders.length === 0 ? <tr><td colSpan={7} className="muted">No orders match.</td></tr> : data.orders.map((o) => (
              <tr key={o._id}>
                <td><b>{o.orderNumber}</b></td>
                <td>{o.user ? `${o.user.firstName} ${o.user.lastName}` : '—'}<br /><span className="muted">{o.user?.email}</span></td>
                <td>{date(o.orderedDate)}</td><td>{moneyExact(o.totalAmount)}</td>
                <td>{o.paymentStatus.replace('_', ' ')}</td>
                <td><span className={`status status-${o.status}`}>{o.status}</span>{o.returnRequest?.status && <div className="hint">Return {o.returnRequest.status.toLowerCase()}</div>}</td>
                <td className="right"><button className="btn btn-outline btn-sm" onClick={() => setOpen(o._id)}>Manage</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={page} pages={data.pages} onChange={setPage} />
      {open && <OrderModal id={open} onClose={() => setOpen(null)} onChanged={load} />}
    </div>
  );
}
