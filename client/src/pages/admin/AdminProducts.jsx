import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../../services/api';
import Pagination from '../../components/Pagination';
import { usePrefs } from '../../context/PrefsContext';
import { money, img, errorMessage, fieldErrors } from '../../utils/format';
import useTitle from '../../utils/useTitle';

const BLANK = { name: '', sku: '', description: '', price: '', comparePrice: '', category: '', brand: '', stock: '0', tags: '', colors: '', sizes: '', images: [], isFeatured: false, isActive: true };
const csv = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);

function ProductForm({ initial, onClose, onSaved }) {
  const { toast } = usePrefs();
  const [f, setF] = useState(initial);
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const fileRef = useRef(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const upload = async (files) => {
    if (!files.length) return;
    const body = new FormData();
    [...files].forEach((file) => body.append('images', file));
    try { const { data } = await api.post('/admin/products/images', body); setF((cur) => ({ ...cur, images: [...cur.images, ...data.urls].slice(0, 8) })); }
    catch (e) { toast(errorMessage(e), 'error'); }
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setErrs({});
    const payload = { name: f.name, sku: f.sku, description: f.description, price: f.price, comparePrice: f.comparePrice === '' ? null : f.comparePrice, category: f.category, brand: f.brand || undefined, stock: f.stock, images: f.images, tags: csv(f.tags), colors: csv(f.colors), sizes: csv(f.sizes), isFeatured: f.isFeatured, isActive: f.isActive };
    try {
      if (f._id) await api.put(`/admin/products/${f._id}`, payload); else await api.post('/admin/products', payload);
      toast('Product saved.', 'success');
      onSaved();
    } catch (ex) { setErrs(fieldErrors(ex)); toast(errorMessage(ex), 'error'); } finally { setBusy(false); }
  };

  const field = (k, label, props = {}) => (<div className="field"><label htmlFor={`pf-${k}`}>{label}</label><input id={`pf-${k}`} className="input" value={f[k]} onChange={set(k)} aria-invalid={!!errs[k]} {...props} />{errs[k] && <span className="error-text">{errs[k]}</span>}</div>);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={f._id ? 'Edit product' : 'Add product'}>
      <form className="modal" onSubmit={save} noValidate>
        <div className="row-between"><h2 style={{ margin: 0 }}>{f._id ? 'Edit product' : 'Add product'}</h2><button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>Close</button></div>
        <div className="form-grid cols-2" style={{ marginTop: 16 }}>
          {field('name', 'Name')}{field('sku', 'SKU')}
          {field('price', 'Price (₹)', { type: 'number', min: 0, step: '0.01' })}{field('comparePrice', 'Original price (optional, shows a deal)', { type: 'number', min: 0, step: '0.01' })}
          {field('category', 'Category')}{field('brand', 'Brand')}
          {field('stock', 'Stock', { type: 'number', min: 0, step: 1 })}{field('tags', 'Tags (comma separated)')}
          {field('colors', 'Colours (comma separated)')}{field('sizes', 'Sizes (comma separated)')}
        </div>
        <div className="field"><label htmlFor="pf-desc">Description</label><textarea id="pf-desc" className="input" value={f.description} onChange={set('description')} aria-invalid={!!errs.description} />{errs.description && <span className="error-text">{errs.description}</span>}</div>
        <div className="field">
          <span className="label">Images (up to 8)</span>
          <div className="thumb-edit">{f.images.map((src, i) => (<div key={src + i}><img src={src} alt="" /><button type="button" aria-label="Remove image" onClick={() => setF({ ...f, images: f.images.filter((_, j) => j !== i) })}>×</button></div>))}</div>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />
            <button type="button" className="btn btn-outline btn-sm" onClick={() => fileRef.current.click()}>Upload images</button>
            <input className="input grow" style={{ minHeight: 36 }} placeholder="…or paste an image URL" aria-label="Image URL" value={urlInput} onChange={(e) => setUrlInput(e.target.value)} />
            <button type="button" className="btn btn-outline btn-sm" disabled={!urlInput} onClick={() => { setF({ ...f, images: [...f.images, urlInput.trim()].slice(0, 8) }); setUrlInput(''); }}>Add URL</button>
          </div>
        </div>
        <div className="row" style={{ gap: 24, flexWrap: 'wrap', marginBottom: 16 }}>
          <label className="check"><input type="checkbox" checked={f.isFeatured} onChange={set('isFeatured')} />Featured on home page</label>
          <label className="check"><input type="checkbox" checked={f.isActive} onChange={set('isActive')} />Visible in shop</label>
        </div>
        <div className="row"><button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save product'}</button><button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button></div>
      </form>
    </div>
  );
}

export default function AdminProducts() {
  useTitle('Admin: products');
  const { toast } = usePrefs();
  const [q, setQ] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ products: [], pages: 1, loading: true });
  const [editing, setEditing] = useState(null);
  const importRef = useRef(null);

  const load = useCallback(() => api.get('/admin/products', { params: { page, q: q || undefined, lowStock: lowOnly || undefined } }).then(({ data: d }) => setData({ ...d, loading: false })).catch((e) => { setData((s) => ({ ...s, loading: false })); toast(errorMessage(e), 'error'); }), [page, q, lowOnly, toast]);
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, [load]);

  const edit = (p) => setEditing({ ...BLANK, ...p, price: String(p.price), comparePrice: p.comparePrice ? String(p.comparePrice) : '', stock: String(p.stock), brand: p.brand || '', tags: (p.tags || []).join(', '), colors: (p.colors || []).join(', '), sizes: (p.sizes || []).join(', '), images: p.images || [] });
  const remove = async (p) => { if (!window.confirm(`Delete “${p.name}”? This cannot be undone. Hide it instead to keep order history tidy.`)) return; try { await api.delete(`/admin/products/${p._id}`); toast('Product deleted.', 'success'); load(); } catch (e) { toast(errorMessage(e), 'error'); } };
  const quickStock = async (p, stock) => { try { await api.put(`/admin/products/${p._id}`, { stock }); load(); } catch (e) { toast(errorMessage(e), 'error'); } };

  const exportCsv = async () => {
    try {
      const { data: blob } = await api.get('/admin/products/export', { responseType: 'blob' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'products.csv'; a.click(); URL.revokeObjectURL(a.href);
    } catch (e) { toast(errorMessage(e), 'error'); }
  };
  const importCsv = async (file) => {
    if (!file) return;
    const body = new FormData(); body.append('file', file);
    try {
      const { data: r } = await api.post('/admin/products/import', body);
      toast(`Imported ${r.imported} rows (${r.created} new, ${r.updated} updated).${r.errors.length ? ` ${r.errors.length} rows skipped: row ${r.errors[0].row}: ${r.errors[0].message}` : ''}`, r.errors.length ? 'error' : 'success');
      load();
    } catch (e) { toast(errorMessage(e), 'error'); }
  };

  return (
    <div className="stack">
      <div className="row-between"><h1 style={{ fontSize: '1.8rem', margin: 0 }}>Products</h1>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <input ref={importRef} type="file" accept=".csv,text/csv" hidden onChange={(e) => { importCsv(e.target.files[0]); e.target.value = ''; }} />
          <button className="btn btn-outline btn-sm" onClick={() => importRef.current.click()}>Import CSV</button>
          <button className="btn btn-outline btn-sm" onClick={exportCsv}>Export CSV</button>
          <button className="btn btn-sm" onClick={() => setEditing({ ...BLANK })}>Add product</button>
        </div></div>
      <div className="row" style={{ flexWrap: 'wrap' }}>
        <input className="input" style={{ maxWidth: 320 }} placeholder="Search name, SKU or category" aria-label="Search products" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        <label className="check"><input type="checkbox" checked={lowOnly} onChange={(e) => { setLowOnly(e.target.checked); setPage(1); }} />Low stock only</label>
      </div>
      <p className="hint" style={{ margin: 0 }}>CSV columns: sku, name, description, price, comparePrice, category, brand, stock, colors, sizes, tags, images, isFeatured, isActive (use | between list values). Rows are matched by SKU.</p>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th /><th>Product</th><th>Price</th><th>Stock</th><th>Status</th><th /></tr></thead>
          <tbody>
            {data.loading ? <tr><td colSpan={6}><div className="spinner" /></td></tr> : data.products.length === 0 ? <tr><td colSpan={6} className="muted">No products found.</td></tr> : data.products.map((p) => (
              <tr key={p._id}>
                <td><img src={img(p)} alt="" width="44" height="44" /></td>
                <td><b>{p.name}</b><br /><span className="muted">{p.sku} · {p.category}</span></td>
                <td>{money(p.price)}</td>
                <td><input className="input" type="number" min="0" style={{ width: 84, minHeight: 36 }} defaultValue={p.stock} aria-label={`Stock for ${p.name}`} onBlur={(e) => Number(e.target.value) !== p.stock && quickStock(p, Number(e.target.value))} />{p.stock <= 5 && <div className="stock-low" style={{ fontSize: '.8rem' }}>{p.stock === 0 ? 'Out of stock' : 'Low'}</div>}</td>
                <td>{p.isActive ? 'Visible' : 'Hidden'}{p.isFeatured && ' · Featured'}</td>
                <td className="right"><button className="btn btn-outline btn-sm" onClick={() => edit(p)}>Edit</button> <button className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} onClick={() => remove(p)}>Delete</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={page} pages={data.pages} onChange={setPage} />
      {editing && <ProductForm initial={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </div>
  );
}
