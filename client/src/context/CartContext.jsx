import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import api from '../services/api';
import { useAuth } from './AuthContext';
import { usePrefs } from './PrefsContext';
import { errorMessage } from '../utils/format';

const CartContext = createContext(null);
export const useCart = () => useContext(CartContext);

const KEY = 'hh_cart';
const MAX_QTY = 10;
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
const save = (items) => { try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* storage unavailable */ } };
const snapshot = (p) => ({ _id: p._id, name: p.name, price: p.price, comparePrice: p.comparePrice, images: p.images?.slice(0, 1), stock: p.stock, category: p.category });

/**
 * Guests: cart lives in localStorage.  Signed-in users: the server is the source of truth.
 * On sign-in the guest cart is merged into the account cart, then cleared locally.
 */
export function CartProvider({ children }) {
  const { user, ready } = useAuth();
  const { toast } = usePrefs();
  const [items, setItems] = useState(load);
  const [busy, setBusy] = useState(false);
  const mergedFor = useRef(null);

  const applyServer = (cart) => setItems(cart.items.map((i) => ({ product: i.product, quantity: i.quantity, outOfStock: i.outOfStock, exceedsStock: i.exceedsStock })));

  // Sign-in: merge guest items, then load the server cart. Sign-out: fall back to an empty guest cart.
  useEffect(() => {
    if (!ready) return;
    if (!user) { mergedFor.current = null; setItems(load()); return; }
    if (mergedFor.current === user._id) return;
    mergedFor.current = user._id;
    (async () => {
      try {
        const guest = load();
        const { data } = guest.length
          ? await api.post('/cart/merge', { items: guest.map((i) => ({ productId: i.product._id, quantity: i.quantity })) })
          : await api.get('/cart');
        save([]);
        applyServer(data.cart);
      } catch (e) { toast(errorMessage(e, 'Could not load your cart.'), 'error'); }
    })();
  }, [user, ready, toast]);

  // Guests: refresh stock/prices of saved items from the catalogue.
  useEffect(() => {
    if (!ready || user) return;
    const guest = load();
    if (!guest.length) return;
    api.get('/products', { params: { ids: guest.map((i) => i.product._id).join(','), limit: 24 } }).then(({ data }) => {
      const fresh = new Map(data.products.map((p) => [p._id, p]));
      const next = guest.filter((i) => fresh.has(i.product._id)).map((i) => {
        const p = fresh.get(i.product._id);
        return { product: snapshot(p), quantity: i.quantity, outOfStock: p.stock < 1, exceedsStock: i.quantity > p.stock };
      });
      save(next);
      setItems(next);
    }).catch(() => {});
  }, [ready, user]);

  const guestWrite = (next) => { save(next); setItems(next); };

  const add = useCallback(async (product, quantity = 1) => {
    setBusy(true);
    try {
      if (user) {
        const { data } = await api.post('/cart', { productId: product._id, quantity });
        applyServer(data.cart);
      } else {
        const list = load();
        const line = list.find((i) => i.product._id === product._id);
        const wanted = (line ? line.quantity : 0) + quantity;
        if (product.stock < 1) throw new Error('Sorry, this item is out of stock.');
        if (wanted > Math.min(product.stock, MAX_QTY)) throw new Error(`You can add at most ${Math.min(product.stock, MAX_QTY)} of this item.`);
        if (line) line.quantity = wanted; else list.push({ product: snapshot(product), quantity });
        guestWrite(list);
      }
      toast(`${product.name} added to your cart.`, 'success');
      return true;
    } catch (e) { toast(errorMessage(e, e.message), 'error'); return false; } finally { setBusy(false); }
  }, [user, toast]);

  const setQuantity = useCallback(async (productId, quantity) => {
    if (quantity < 1) return remove(productId);
    setBusy(true);
    try {
      if (user) { const { data } = await api.put(`/cart/${productId}`, { quantity }); applyServer(data.cart); }
      else {
        const list = load();
        const line = list.find((i) => i.product._id === productId);
        if (line) line.quantity = Math.min(quantity, line.product.stock, MAX_QTY);
        guestWrite(list);
      }
    } catch (e) { toast(errorMessage(e), 'error'); } finally { setBusy(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, toast]);

  const remove = useCallback(async (productId) => {
    setBusy(true);
    try {
      if (user) { const { data } = await api.delete(`/cart/${productId}`); applyServer(data.cart); }
      else guestWrite(load().filter((i) => i.product._id !== productId));
    } catch (e) { toast(errorMessage(e), 'error'); } finally { setBusy(false); }
  }, [user, toast]);

  const refresh = useCallback(async () => {
    if (!user) return;
    const { data } = await api.get('/cart');
    applyServer(data.cart);
  }, [user]);

  const clearLocal = useCallback(() => { if (!user) guestWrite([]); else setItems([]); }, [user]);

  const value = useMemo(() => {
    const live = items.filter((i) => !i.outOfStock);
    return {
      items,
      busy,
      count: items.reduce((n, i) => n + i.quantity, 0),
      subtotal: live.reduce((s, i) => s + i.product.price * i.quantity, 0),
      hasProblems: items.some((i) => i.outOfStock || i.exceedsStock),
      add, setQuantity, remove, refresh, clearLocal,
    };
  }, [items, busy, add, setQuantity, remove, refresh, clearLocal]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
