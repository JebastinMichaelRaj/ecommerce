import axios from 'axios';

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api', withCredentials: true });

let accessToken = null;
export const setAccessToken = (t) => { accessToken = t; };

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

// One shared refresh request, so a burst of 401s triggers a single refresh.
let refreshing = null;
export function refreshSession() {
  if (!refreshing) {
    refreshing = axios
      .post(`${api.defaults.baseURL}/auth/refresh-token`, null, { withCredentials: true })
      .then((r) => { setAccessToken(r.data.accessToken); return r.data; })
      .finally(() => { refreshing = null; });
  }
  return refreshing;
}

const isAuthCall = (url = '') => /\/auth\/(login|register|refresh-token|logout)/.test(url);

api.interceptors.response.use(
  (r) => r,
  async (error) => {
    const { config, response } = error;
    if (response?.status === 401 && config && !config._retried && !isAuthCall(config.url) && response.data?.code !== 'UNAUTHENTICATED') {
      config._retried = true;
      try {
        await refreshSession();
        config.headers.Authorization = `Bearer ${accessToken}`;
        return api(config);
      } catch {
        setAccessToken(null);
        window.dispatchEvent(new Event('auth:expired'));
      }
    }
    if (response?.status === 403 && response.data?.code === 'BLOCKED') window.dispatchEvent(new Event('auth:expired'));
    return Promise.reject(error);
  }
);

export default api;
