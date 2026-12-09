import api, { setAccessToken, refreshSession } from './api';

const FLAG = 'hh_session';
const remember = () => { try { localStorage.setItem(FLAG, '1'); } catch { /* storage unavailable */ } };
const forget = () => { try { localStorage.removeItem(FLAG); } catch { /* storage unavailable */ } };
const hasSession = () => { try { return localStorage.getItem(FLAG) === '1'; } catch { return false; } };

export async function login(email, password, rememberMe) {
  const { data } = await api.post('/auth/login', { email, password, rememberMe });
  setAccessToken(data.accessToken);
  remember();
  return data.user;
}

export async function register(payload) {
  const { data } = await api.post('/auth/register', payload);
  setAccessToken(data.accessToken);
  remember();
  return data.user;
}

export async function logout() {
  try { await api.post('/auth/logout'); } catch { /* cookie may already be gone */ }
  setAccessToken(null);
  forget();
}

/** Restores a session on page load. Skips the network call entirely when we know there is no session. */
export async function restore() {
  if (!hasSession()) return null;
  try {
    const data = await refreshSession();
    return data.user;
  } catch {
    forget();
    return null;
  }
}

export const forgotPassword = (email) => api.post('/auth/forgot-password', { email });
export const resetPassword = (token, password, confirmPassword) => api.post(`/auth/reset-password/${token}`, { password, confirmPassword });
export const clearLocalSession = () => { setAccessToken(null); forget(); };
