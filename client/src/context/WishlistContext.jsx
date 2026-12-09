import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from './AuthContext';
import { usePrefs } from './PrefsContext';
import { errorMessage } from '../utils/format';

const WishlistContext = createContext(null);
export const useWishlist = () => useContext(WishlistContext);

export function WishlistProvider({ children }) {
  const { user } = useAuth();
  const { toast } = usePrefs();
  const navigate = useNavigate();
  const location = useLocation();
  const [ids, setIds] = useState([]);

  useEffect(() => {
    if (!user) { setIds([]); return; }
    api.get('/users/wishlist').then(({ data }) => setIds(data.products.map((p) => p._id))).catch(() => {});
  }, [user]);

  const toggle = useCallback(async (product) => {
    if (!user) {
      toast('Sign in to save items to your wishlist.');
      navigate('/login', { state: { from: location.pathname + location.search } });
      return;
    }
    const has = ids.includes(product._id);
    setIds((cur) => (has ? cur.filter((x) => x !== product._id) : [...cur, product._id])); // optimistic
    try {
      const { data } = has ? await api.delete(`/users/wishlist/${product._id}`) : await api.post('/users/wishlist', { productId: product._id });
      setIds(data.ids);
      toast(has ? 'Removed from your wishlist.' : 'Saved to your wishlist.', 'success');
    } catch (e) {
      setIds((cur) => (has ? [...cur, product._id] : cur.filter((x) => x !== product._id)));
      toast(errorMessage(e), 'error');
    }
  }, [user, ids, toast, navigate, location]);

  const value = useMemo(() => ({ ids, has: (id) => ids.includes(id), toggle, setIds }), [ids, toggle]);
  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}
