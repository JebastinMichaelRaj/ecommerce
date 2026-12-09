import { useCallback, useEffect, useState } from 'react';
import api from '../../services/api';
import { usePrefs } from '../../context/PrefsContext';
import { date, errorMessage, fieldErrors } from '../../utils/format';
import useTitle from '../../utils/useTitle';

const BLANK = { code: '', description: '', type: 'percent', value: '', maxDiscount: '', minOrderAmount: '', expiresAt: '', usageLimit: '', active: true };
const toInput = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

export default function AdminCoupons() {
  useTitle('Admin: coupons');
  const { toast } = usePrefs();
  const [coupons, setCoupons] = useState(null);
  const [form, setForm] = useState(null);
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api.get('/admin/coupons').then(({ data }) => setCoupons(data.coupons)).catch((e) => toast(errorMessage(e), 'error')), [toast]);
  useEffect(() => { load(); }, [load]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const save = async (e) => {
    e.preventDefault(); setBusy(true); setErrs({});
    const body = { code: form.code, description: form.description || undefined, type: form.type, value: form.value, maxDiscount: form.maxDiscount === '' ? null : form.maxDiscount, minOrderAmount: form.minOrderAmount === '' ? 0 : form.minOrderAmount, expiresAt: form.expiresAt ? new Date(`${form.expiresAt}T23:59:59`).toISOString() : null, usageLimit: form.usageLimit === '' ? null : form.usageLimit, active: form.active };
    try { if (form._id) await api.put(`/admin/coupons/${form._id}`, body); else await api.post('/admin/coupons', body); toast('Coupon saved.', 'success'); setForm(null); load(); }
    catch (ex) { setErrs(fieldErrors(ex)); toast(errorMessage(ex), 'error'); } finally { setBusy(false); }
  };
  const toggle = async (c) => { try { await api.put(`/admin/coupons/${c._id}`, { active: !c.active }); load(); } catch (e) { toast(errorMessage(e), 'error'); } };
  const remove = async (c) => { if (!window.confirm(`Delete coupon ${c.code}?`)) return; try { await api.delete(`/admin/coupons/${c._id}`); load(); } catch (e) { toast(errorMessage(e), 'error'); } };
  const edit = (c) => setForm({ ...BLANK, ...c, value: String(c.value), maxDiscount: c.maxDiscount ?? '', minOrderAmount: c.minOrderAmount || '', expiresAt: toInput(c.expiresAt), usageLimit: c.usageLimit ?? '' });

  const input = (k, label, props = {}) => (<div className="field"><label htmlFor={`c-${k}`}>{label}</label><input id={`c-${k}`} className="input" value={form[k]} onChange={set(k)} aria-invalid={!!errs[k]} {...props} />{errs[k] && <span className="error-text">{errs[k]}</span>}</div>);

  return (
    <div className="stack">
      <div className="row-between"><h1 style={{ fontSize: '1.8rem', margin: 0 }}>Coupons</h1><button className="btn btn-sm" onClick={() => { setErrs({}); setForm({ ...BLANK }); }}>New coupon</button></div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Code</th><th>Discount</th><th>Rules</th><th>Used</th><th>Status</th><th /></tr></thead>
          <tbody>
            {!coupons ? <tr><td colSpan={6}><div className="spinner" /></td></tr> : coupons.length === 0 ? <tr><td colSpan={6} className="muted">No coupons yet.</td></tr> : coupons.map((c) => {
              const expired = c.expiresAt && new Date(c.expiresAt) < new Date();
              return (
                <tr key={c._id}>
                  <td><b>{c.code}</b><br /><span className="muted">{c.description}</span></td>
                  <td>{c.type === 'percent' ? `${c.value}%${c.maxDiscount ? ` (max ₹${c.maxDiscount})` : ''}` : `₹${c.value} off`}</td>
                  <td className="muted">{c.minOrderAmount ? `Min ₹${c.minOrderAmount}` : 'No minimum'}{c.expiresAt ? ` · ends ${date(c.expiresAt)}` : ''}</td>
                  <td>{c.usedCount}{c.usageLimit ? ` / ${c.usageLimit}` : ''}</td>
                  <td>{expired ? 'Expired' : c.active ? 'Active' : 'Paused'}</td>
                  <td className="right"><button className="btn btn-outline btn-sm" onClick={() => edit(c)}>Edit</button> <button className="btn btn-ghost btn-sm" onClick={() => toggle(c)}>{c.active ? 'Pause' : 'Resume'}</button> <button className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} onClick={() => remove(c)}>Delete</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {form && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Coupon"><form className="modal" onSubmit={save} noValidate>
          <div className="row-between"><h2 style={{ margin: 0 }}>{form._id ? 'Edit coupon' : 'New coupon'}</h2><button type="button" className="btn btn-ghost btn-sm" onClick={() => setForm(null)}>Close</button></div>
          <div className="form-grid cols-2" style={{ marginTop: 16 }}>
            {input('code', 'Code', { style: { textTransform: 'uppercase' } })}{input('description', 'Description (shown to customers)')}
            <div className="field"><label htmlFor="c-type">Type</label><select id="c-type" className="input" value={form.type} onChange={set('type')}><option value="percent">Percent off</option><option value="fixed">Fixed amount off</option></select></div>
            {input('value', form.type === 'percent' ? 'Percent (1-100)' : 'Amount (₹)', { type: 'number', min: 0 })}
            {form.type === 'percent' && input('maxDiscount', 'Maximum discount (₹, optional)', { type: 'number', min: 0 })}
            {input('minOrderAmount', 'Minimum order (₹)', { type: 'number', min: 0 })}
            {input('expiresAt', 'Expires on (optional)', { type: 'date' })}{input('usageLimit', 'Total uses allowed (optional)', { type: 'number', min: 0 })}
          </div>
          <label className="check" style={{ marginBottom: 16 }}><input type="checkbox" checked={form.active} onChange={set('active')} />Active</label>
          <div className="row"><button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save coupon'}</button><button type="button" className="btn btn-ghost" onClick={() => setForm(null)}>Cancel</button></div>
        </form></div>
      )}
    </div>
  );
}
