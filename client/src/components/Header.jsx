import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { usePrefs } from '../context/PrefsContext';
import { CartIcon, CloseIcon, CompareIcon, HeartIcon, MenuIcon, MoonIcon, SearchIcon, SunIcon, UserIcon } from './Icons';
import { money, img } from '../utils/format';

const CATEGORIES = ['Kitchen', 'Home', 'Stationery', 'Bags', 'Wellness'];
const HISTORY_KEY = 'hh_search_history';
const readHistory = () => { try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; } catch { return []; } };

function SearchBox() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState([]);
  const [history, setHistory] = useState(readHistory);
  const [active, setActive] = useState(-1);
  const box = useRef(null);

  // Debounced autocomplete; stale responses are ignored.
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setResults([]); return undefined; }
    let live = true;
    const t = setTimeout(() => {
      api.get('/products/suggest', { params: { q: term } }).then(({ data }) => { if (live) setResults(data.suggestions); }).catch(() => {});
    }, 200);
    return () => { live = false; clearTimeout(t); };
  }, [q]);

  useEffect(() => {
    const close = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const go = (term) => {
    const t = term.trim();
    if (!t) return;
    const next = [t, ...history.filter((h) => h.toLowerCase() !== t.toLowerCase())].slice(0, 6);
    setHistory(next);
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
    setOpen(false);
    setQ('');
    navigate(`/products?q=${encodeURIComponent(t)}`);
  };

  const showHistory = open && q.trim().length < 2 && history.length > 0;
  const showResults = open && q.trim().length >= 2;
  const items = showHistory ? history : results;

  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, items.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, -1)); }
    else if (e.key === 'Escape') setOpen(false);
    else if (e.key === 'Enter' && active >= 0 && items[active]) {
      e.preventDefault();
      if (showHistory) go(items[active]); else { setOpen(false); setQ(''); navigate(`/products/${items[active]._id}`); }
    }
  };

  return (
    <div className="header-search" ref={box}>
      <form role="search" onSubmit={(e) => { e.preventDefault(); go(q); }}>
        <SearchIcon className="search-icon" />
        <label htmlFor="site-search" className="sr-only">Search products</label>
        <input id="site-search" className="input search-input" type="search" placeholder="Search skillets, journals, mugs…" autoComplete="off" value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(-1); }} onFocus={() => setOpen(true)} onKeyDown={onKey}
          role="combobox" aria-expanded={showHistory || showResults} aria-controls="search-list" aria-autocomplete="list" />
      </form>
      {(showHistory || showResults) && (
        <ul className="suggest" id="search-list" role="listbox">
          {showHistory && (<><li className="group" role="presentation">Recent searches</li>
            {history.map((h, i) => (<li key={h} role="presentation"><button type="button" role="option" aria-selected={i === active} onClick={() => go(h)}><SearchIcon width="18" height="18" /> {h}</button></li>))}</>)}
          {showResults && results.length === 0 && <li className="group" role="presentation">No matches yet. Press Enter to search everything.</li>}
          {showResults && results.map((r, i) => (
            <li key={r._id} role="presentation">
              <Link to={`/products/${r._id}`} role="option" aria-selected={i === active} onClick={() => { setOpen(false); setQ(''); }}>
                <img src={img(r)} alt="" width="40" height="40" />
                <span className="grow"><b>{r.name}</b><br /><span className="muted" style={{ fontSize: '.85rem' }}>{r.category}</span></span>
                <span className="price">{money(r.price)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function Header() {
  const { user, isAdmin, logout } = useAuth();
  const { count } = useCart();
  const wishlist = useWishlist();
  const { theme, toggleTheme, compare } = usePrefs();
  const [drawer, setDrawer] = useState(false);
  const navigate = useNavigate();

  const signOut = async () => { setDrawer(false); await logout(); navigate('/'); };

  return (
    <header className="site-header">
      <div className="container">
        <div className="header-main">
          <div className="row">
            <button type="button" className="icon-btn menu-btn" aria-label="Open menu" onClick={() => setDrawer(true)}><MenuIcon /></button>
            <Link to="/" className="logo"><span className="logo-mark" aria-hidden="true">H</span><span>Hearth &amp; Hand</span></Link>
          </div>
          <SearchBox />
          <div className="header-actions">
            <button type="button" className="icon-btn" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>{theme === 'dark' ? <SunIcon /> : <MoonIcon />}</button>
            <Link to="/compare" className="icon-btn" aria-label={`Compare products (${compare.length})`}><CompareIcon />{compare.length > 0 && <span className="badge-count">{compare.length}</span>}</Link>
            <Link to="/wishlist" className="icon-btn" aria-label={`Wishlist (${wishlist.ids.length})`}><HeartIcon />{wishlist.ids.length > 0 && <span className="badge-count">{wishlist.ids.length}</span>}</Link>
            <Link to="/cart" className="icon-btn" aria-label={`Cart (${count} items)`}><CartIcon />{count > 0 && <span className="badge-count">{count}</span>}</Link>
            <Link to={user ? '/orders' : '/login'} className="icon-btn" aria-label={user ? 'My orders' : 'Sign in'}><UserIcon /></Link>
          </div>
        </div>
      </div>
      <nav className="cat-nav" aria-label="Categories">
        <div className="container">
          <ul>
            <li><NavLink to="/products" end>All products</NavLink></li>
            {CATEGORIES.map((c) => (<li key={c}><NavLink to={`/products?category=${c}`}>{c}</NavLink></li>))}
            <li><NavLink to="/products?deals=true">Deals</NavLink></li>
            {user ? <li><button type="button" className="link-btn" style={{ padding: '10px 12px', textDecoration: 'none' }} onClick={signOut}>Sign out ({user.firstName})</button></li> : <li><NavLink to="/login">Sign in</NavLink></li>}
            {isAdmin && <li><NavLink to="/admin">Admin</NavLink></li>}
          </ul>
        </div>
      </nav>

      {drawer && (
        <>
          <div className="drawer-backdrop" onClick={() => setDrawer(false)} />
          <aside className="drawer" aria-label="Menu" onClick={(e) => e.target.closest('a') && setDrawer(false)}>
            <div className="row-between"><b className="logo">Menu</b><button type="button" className="icon-btn" aria-label="Close menu" onClick={() => setDrawer(false)}><CloseIcon /></button></div>
            <Link to="/products">All products</Link>
            {CATEGORIES.map((c) => (<Link key={c} to={`/products?category=${c}`}>{c}</Link>))}
            <Link to="/products?deals=true">Deals</Link>
            <hr />
            <Link to="/wishlist">Wishlist</Link>
            <Link to="/compare">Compare</Link>
            {user ? (<><Link to="/orders">My orders</Link>{isAdmin && <Link to="/admin">Admin dashboard</Link>}<button type="button" className="btn btn-outline" onClick={signOut}>Sign out</button></>) : (<><Link to="/login">Sign in</Link><Link to="/register">Create account</Link></>)}
          </aside>
        </>
      )}
    </header>
  );
}
