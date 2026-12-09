import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../utils/format';
import useTitle from '../utils/useTitle';

export default function Login() {
  useTitle('Sign in');
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || '/';
  const [form, setForm] = useState({ email: '', password: '', rememberMe: true });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={from} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try { await login(form.email.trim(), form.password, form.rememberMe); navigate(from, { replace: true }); }
    catch (ex) { setError(errorMessage(ex)); } finally { setBusy(false); }
  };

  return (
    <div className="container auth-wrap">
      <div className="panel">
        <h1 style={{ fontSize: '2rem' }}>Welcome back</h1>
        {location.state?.from && <p className="muted">Sign in to continue.</p>}
        {error && <div className="alert" role="alert">{error}</div>}
        <form onSubmit={submit} noValidate>
          <div className="field"><label htmlFor="email">Email</label><input id="email" type="email" className="input" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div className="field"><label htmlFor="password">Password</label><input id="password" type="password" className="input" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
          <div className="row-between" style={{ marginBottom: 16 }}>
            <label className="check"><input type="checkbox" checked={form.rememberMe} onChange={(e) => setForm({ ...form, rememberMe: e.target.checked })} />Keep me signed in</label>
            <Link to="/forgot-password">Forgot password?</Link>
          </div>
          <button className="btn btn-block" disabled={busy || !form.email || !form.password}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
        <p style={{ marginTop: 16, marginBottom: 0 }}>New here? <Link to="/register" state={location.state}>Create an account</Link></p>
      </div>
    </div>
  );
}
