import { useCallback, useEffect, useState } from 'react';
import api from '../../services/api';
import Pagination from '../../components/Pagination';
import { useAuth } from '../../context/AuthContext';
import { usePrefs } from '../../context/PrefsContext';
import { moneyExact, date, errorMessage } from '../../utils/format';
import useTitle from '../../utils/useTitle';

export default function AdminUsers() {
  useTitle('Admin: customers');
  const { user: me } = useAuth();
  const { toast } = usePrefs();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ users: [], pages: 1, loading: true });
  const [activity, setActivity] = useState(null);

  const load = useCallback(() => api.get('/admin/users', { params: { page, q: q || undefined } }).then(({ data: d }) => setData({ ...d, loading: false })).catch((e) => { setData((s) => ({ ...s, loading: false })); toast(errorMessage(e), 'error'); }), [page, q, toast]);
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, [load]);

  const block = async (u) => {
    const blocked = !u.isBlocked;
    if (blocked && !window.confirm(`Block ${u.firstName} ${u.lastName}? They will be signed out and unable to sign in.`)) return;
    try { await api.put(`/admin/users/${u._id}/block`, { blocked }); toast(blocked ? 'User blocked.' : 'User unblocked.', 'success'); load(); } catch (e) { toast(errorMessage(e), 'error'); }
  };
  const view = async (u) => { try { const { data: d } = await api.get(`/admin/users/${u._id}/activity`); setActivity(d); } catch (e) { toast(errorMessage(e), 'error'); } };

  return (
    <div className="stack">
      <h1 style={{ fontSize: '1.8rem', margin: 0 }}>Customers</h1>
      <input className="input" style={{ maxWidth: 320 }} placeholder="Search name or email" aria-label="Search customers" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Name</th><th>Email</th><th>Joined</th><th>Last active</th><th>Role</th><th /></tr></thead>
          <tbody>
            {data.loading ? <tr><td colSpan={6}><div className="spinner" /></td></tr> : data.users.map((u) => (
              <tr key={u._id}>
                <td><b>{u.firstName} {u.lastName}</b>{u.isBlocked && <span className="status status-Cancelled" style={{ marginLeft: 8 }}>Blocked</span>}</td>
                <td>{u.email}</td><td>{date(u.createdAt)}</td><td>{u.lastActiveAt ? date(u.lastActiveAt) : '—'}</td><td>{u.role}</td>
                <td className="right"><button className="btn btn-outline btn-sm" onClick={() => view(u)}>Activity</button> {u._id !== me._id && <button className="btn btn-ghost btn-sm" style={{ color: u.isBlocked ? undefined : 'var(--danger)' }} onClick={() => block(u)}>{u.isBlocked ? 'Unblock' : 'Block'}</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={page} pages={data.pages} onChange={setPage} />
      {activity && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Customer activity"><div className="modal">
          <div className="row-between"><h2 style={{ margin: 0 }}>{activity.user.firstName} {activity.user.lastName}</h2><button className="btn btn-ghost btn-sm" onClick={() => setActivity(null)}>Close</button></div>
          <p className="muted">{activity.user.email} · joined {date(activity.user.createdAt)}</p>
          <div className="kpis" style={{ gridTemplateColumns: '1fr 1fr' }}><div className="kpi"><span className="muted">Paid orders</span><b>{activity.orders}</b></div><div className="kpi"><span className="muted">Total spent</span><b>{moneyExact(activity.totalSpent)}</b></div></div>
          <h3 style={{ marginTop: 16 }}>Recent orders</h3>
          {activity.recentOrders.length === 0 ? <p className="muted">No orders yet.</p> : activity.recentOrders.map((o) => (<div className="row-between" key={o._id} style={{ padding: '6px 0', borderBottom: '1px solid var(--line)' }}><span>{o.orderNumber} · {date(o.createdAt)}</span><span>{moneyExact(o.totalAmount)} · {o.status}</span></div>))}
        </div></div>
      )}
    </div>
  );
}
