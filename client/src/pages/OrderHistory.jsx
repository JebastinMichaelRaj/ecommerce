import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import Pagination from '../components/Pagination';
import { moneyExact, date, img, errorMessage } from '../utils/format';
import useTitle from '../utils/useTitle';

export default function OrderHistory() {
  useTitle('My orders');
  const [page, setPage] = useState(1);
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true }));
    api.get('/orders', { params: { page } }).then(({ data }) => live && setState({ loading: false, ...data })).catch((e) => live && setState({ loading: false, error: errorMessage(e), orders: [] }));
    return () => { live = false; };
  }, [page]);

  return (
    <div className="container" style={{ paddingBottom: 40 }}>
      <div className="page-title"><h1 style={{ fontSize: 'clamp(1.7rem,4vw,2.4rem)' }}>My orders</h1></div>
      {state.loading ? <div className="spinner" role="status" aria-label="Loading" /> : state.error ? <div className="alert" role="alert">{state.error}</div> : state.orders.length === 0 ? (
        <div className="empty"><h2>No orders yet</h2><p className="muted">When you place an order it will show up here with live tracking.</p><Link to="/products" className="btn">Start shopping</Link></div>
      ) : (
        <div className="stack">
          {state.orders.map((o) => (
            <article className="order-card" key={o._id}>
              <div className="row-between">
                <div><b>{o.orderNumber}</b><div className="muted">{date(o.orderedDate)} · {moneyExact(o.totalAmount)}</div></div>
                <div className="row">
                  {o.paymentStatus === 'pending' && o.status !== 'Cancelled' ? <span className="status">Awaiting payment</span> : <span className={`status status-${o.status}`}>{o.status}</span>}
                </div>
              </div>
              <div className="order-thumbs">{o.items.slice(0, 5).map((i) => <img key={i.product} src={img({ images: [i.image] })} alt={i.name} width="52" height="52" loading="lazy" />)}{o.items.length > 5 && <span className="muted" style={{ alignSelf: 'center' }}>+{o.items.length - 5}</span>}</div>
              <Link to={`/orders/${o._id}`} className="btn btn-outline btn-sm">{o.paymentStatus === 'pending' && o.status !== 'Cancelled' ? 'Complete payment' : 'View details'}</Link>
            </article>
          ))}
          <Pagination page={state.page} pages={state.pages} onChange={setPage} />
        </div>
      )}
    </div>
  );
}
