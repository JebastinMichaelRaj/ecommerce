import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api from '../services/api';
import { money, errorMessage } from '../utils/format';
import useTitle from '../utils/useTitle';

const axis = { stroke: 'var(--muted)', fontSize: 12, tickLine: false };
const tip = { contentStyle: { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 8, color: 'var(--text)' } };

export default function AdminDashboard() {
  useTitle('Admin overview');
  const [period, setPeriod] = useState('daily');
  const [data, setData] = useState(null);
  const [low, setLow] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
    api.get('/admin/analytics', { params: { period } }).then(({ data: d }) => setData(d)).catch((e) => setError(errorMessage(e)));
  }, [period]);
  useEffect(() => { api.get('/admin/products/low-stock').then(({ data: d }) => setLow(d.products)).catch(() => {}); }, []);

  if (error) return <div className="alert" role="alert">{error}</div>;
  if (!data) return <div className="spinner" role="status" aria-label="Loading" />;
  const s = data.summary;

  return (
    <div className="stack">
      <div className="row-between"><h1 style={{ fontSize: '1.8rem', margin: 0 }}>Overview</h1>
        <div className="row"><label htmlFor="period" className="sr-only">Period</label><select id="period" className="input" style={{ minHeight: 38, width: 'auto' }} value={period} onChange={(e) => setPeriod(e.target.value)}><option value="daily">Last 30 days</option><option value="weekly">Last 12 weeks</option><option value="monthly">Last 12 months</option></select></div></div>

      <div className="kpis">
        <div className="kpi"><span className="muted">Revenue</span><b>{money(s.revenue)}</b></div>
        <div className="kpi"><span className="muted">Paid orders</span><b>{s.orders}</b></div>
        <div className="kpi"><span className="muted">Customers</span><b>{s.customers}</b></div>
        <div className="kpi"><span className="muted">Products</span><b>{s.products}</b></div>
        <div className="kpi"><span className="muted">To ship</span><b>{s.pendingOrders}</b></div>
        <div className="kpi"><span className="muted">Open returns</span><b>{s.returnsOpen}</b></div>
        <div className="kpi"><span className="muted">Low stock</span><b>{s.lowStock}</b></div>
      </div>

      <div className="charts">
        <div className="chart-box" style={{ marginBottom: 16 }}>
          <h3>Orders</h3>
          {data.ordersSeries.length ? (<ResponsiveContainer width="100%" height="88%"><LineChart data={data.ordersSeries}><CartesianGrid stroke="var(--line)" vertical={false} /><XAxis dataKey="label" {...axis} /><YAxis allowDecimals={false} {...axis} /><Tooltip {...tip} /><Line type="monotone" dataKey="orders" stroke="var(--primary)" strokeWidth={2.5} dot={false} /></LineChart></ResponsiveContainer>) : <p className="muted">No paid orders in this period yet.</p>}
        </div>
        <div className="chart-box" style={{ marginBottom: 16 }}>
          <h3>Revenue (₹)</h3>
          {data.ordersSeries.length ? (<ResponsiveContainer width="100%" height="88%"><AreaChart data={data.ordersSeries}><CartesianGrid stroke="var(--line)" vertical={false} /><XAxis dataKey="label" {...axis} /><YAxis {...axis} /><Tooltip {...tip} formatter={(v) => money(v)} /><Area type="monotone" dataKey="revenue" stroke="var(--accent)" fill="var(--accent)" fillOpacity={0.25} strokeWidth={2} /></AreaChart></ResponsiveContainer>) : <p className="muted">Revenue appears after the first paid order.</p>}
        </div>
        <div className="chart-box" style={{ marginBottom: 16 }}>
          <h3>Top-selling products (units)</h3>
          {data.topProducts.length ? (<ResponsiveContainer width="100%" height="88%"><BarChart data={data.topProducts} layout="vertical" margin={{ left: 20 }}><CartesianGrid stroke="var(--line)" horizontal={false} /><XAxis type="number" allowDecimals={false} {...axis} /><YAxis type="category" dataKey="name" width={130} {...axis} tickFormatter={(n) => (n.length > 18 ? `${n.slice(0, 17)}…` : n)} /><Tooltip {...tip} /><Bar dataKey="units" fill="var(--primary)" radius={[0, 4, 4, 0]} /></BarChart></ResponsiveContainer>) : <p className="muted">No sales yet.</p>}
        </div>
        <div className="chart-box" style={{ marginBottom: 16 }}>
          <h3>Customer growth</h3>
          {data.customerGrowth.length ? (<ResponsiveContainer width="100%" height="88%"><AreaChart data={data.customerGrowth}><CartesianGrid stroke="var(--line)" vertical={false} /><XAxis dataKey="label" {...axis} /><YAxis allowDecimals={false} {...axis} /><Tooltip {...tip} /><Area type="monotone" dataKey="total" name="Total customers" stroke="var(--primary)" fill="var(--primary)" fillOpacity={0.2} strokeWidth={2} /></AreaChart></ResponsiveContainer>) : <p className="muted">No customers yet.</p>}
        </div>
      </div>

      <div className="panel">
        <div className="row-between"><h3 style={{ margin: 0 }}>Low-stock alerts</h3><Link to="/admin/products">Manage products</Link></div>
        {low.length === 0 ? <p className="muted" style={{ marginBottom: 0 }}>Everything is comfortably stocked.</p> : (
          <ul style={{ margin: '12px 0 0', padding: 0, listStyle: 'none' }}>{low.map((p) => (<li key={p._id} className="row-between" style={{ padding: '6px 0', borderBottom: '1px solid var(--line)' }}><span>{p.name} <span className="muted">({p.sku})</span></span><b className={p.stock === 0 ? 'stock-low' : ''}>{p.stock === 0 ? 'Out of stock' : `${p.stock} left`}</b></li>))}</ul>
        )}
      </div>
    </div>
  );
}
