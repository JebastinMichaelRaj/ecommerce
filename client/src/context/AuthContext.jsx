import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as auth from '../services/auth';
import api from '../services/api';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let live = true;
    auth.restore().then((u) => { if (live) { setUser(u); setReady(true); } });
    return () => { live = false; };
  }, []);

  // The API client fires this when a refresh fails or the account is blocked.
  useEffect(() => {
    const onExpired = () => { auth.clearLocalSession(); setUser(null); };
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, []);

  const login = useCallback(async (email, password, rememberMe) => { const u = await auth.login(email, password, rememberMe); setUser(u); return u; }, []);
  const register = useCallback(async (payload) => { const u = await auth.register(payload); setUser(u); return u; }, []);
  const logout = useCallback(async () => { await auth.logout(); setUser(null); }, []);
  const updateProfile = useCallback(async (payload) => { const { data } = await api.put('/users/me', payload); setUser(data.user); return data.user; }, []);

  const value = useMemo(() => ({ user, ready, isAdmin: user?.role === 'admin', login, register, logout, updateProfile }), [user, ready, login, register, logout, updateProfile]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
