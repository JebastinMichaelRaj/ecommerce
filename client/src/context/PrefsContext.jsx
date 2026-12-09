import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

const PrefsContext = createContext(null);
export const usePrefs = () => useContext(PrefsContext);

const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ } };

export const MAX_COMPARE = 4;

export function PrefsProvider({ children }) {
  const [theme, setThemeState] = useState(() => document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  const [compare, setCompare] = useState(() => read('hh_compare', []));
  const [recent, setRecent] = useState(() => read('hh_recent', []));
  const [toasts, setToasts] = useState([]);
  const toastId = useRef(0);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('hh_theme', theme); } catch { /* storage unavailable */ }
  }, [theme]);
  const toggleTheme = useCallback(() => setThemeState((t) => (t === 'dark' ? 'light' : 'dark')), []);

  const toast = useCallback((message, type = 'info') => {
    const id = ++toastId.current;
    setToasts((t) => [...t.slice(-2), { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const toggleCompare = useCallback((id) => {
    setCompare((list) => {
      if (list.includes(id)) { const next = list.filter((x) => x !== id); write('hh_compare', next); return next; }
      if (list.length >= MAX_COMPARE) { toast(`You can compare up to ${MAX_COMPARE} products.`, 'error'); return list; }
      const next = [...list, id];
      write('hh_compare', next);
      return next;
    });
  }, [toast]);
  const clearCompare = useCallback(() => { setCompare([]); write('hh_compare', []); }, []);

  const pushRecent = useCallback((id) => {
    setRecent((list) => { const next = [id, ...list.filter((x) => x !== id)].slice(0, 12); write('hh_recent', next); return next; });
  }, []);

  const value = useMemo(() => ({ theme, toggleTheme, compare, toggleCompare, clearCompare, recent, pushRecent, toast }), [theme, toggleTheme, compare, toggleCompare, clearCompare, recent, pushRecent, toast]);

  return (
    <PrefsContext.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (<div key={t.id} className={`toast toast-${t.type}`}>{t.message}</div>))}
      </div>
    </PrefsContext.Provider>
  );
}
