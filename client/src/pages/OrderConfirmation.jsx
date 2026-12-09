import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../services/api';
import { moneyExact, date, img } from '../utils/format';
import useTitle from '../utils/useTitle';

export default function OrderConfirmation() {
  useTitle('Order confirmed');
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => { api.get(`/orders/${id}`).then(({ data }) => setOrder(data.order)).catch(() => setFailed(true)); }, [id]);

  if (failed) return <div className="container empty"><h2>We couldn't load that order</h2><Link className="btn" to="/orders">View my orders</Link></div>;
  if (!order) return <div className="spinner" role="status" aria-label="Loading" />;

  return (
    <div className="container" style={{ maxWidth: 760, padding: '36px 16px' }}>
      <div className="alert alert-ok" role="status"><b>Thank you!</b> Payment received. A confirmation email is on its way.</div>
      <h1 style={{ fontSize: 'clamp(1.7rem,4vw,2.4rem)' }}>Order {order.orderNumber}</h1>
      <p className="muted">Estimated delivery by <b>{date(order.deliveryDate, { weekday: 'long', day: 'numeric', month: 'long' })}</b></p>
      <div className="panel stack">
        {order.items.map((i) => (<div className="row" key={i.product}><img src={img({ images: [i.image] })} alt="" width="56" height="56" style={{ borderRadius: 6, objectFit: 'cover' }} /><span className="grow">{i.name}<br /><span className="muted">Qty {i.quantity}</span></span><span>{moneyExact(i.price * i.quantity)}</span></div>))}
        <div className="row-between" style={{ borderTop: '1px solid var(--line)', paddingTop: 12 }}><b>Total paid</b><b>{moneyExact(order.totalAmount)}</b></div>
        <div><b>Shipping to</b><br />{order.shippingAddress.fullName}<br />{order.shippingAddress.line1}{order.shippingAddress.line2 ? `, ${order.shippingAddress.line2}` : ''}<br />{order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.postalCode}</div>
      </div>
      <div className="row" style={{ marginTop: 20, flexWrap: 'wrap' }}><Link to={`/orders/${order._id}`} className="btn">Track this order</Link><Link to="/products" className="btn btn-outline">Keep shopping</Link></div>
    </div>
  );
}
