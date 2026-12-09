import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { resetPassword } from '../services/auth';
import { errorMessage, fieldErrors } from '../utils/format';
import { usePrefs } from '../context/PrefsContext';
import useTitle from '../utils/useTitle';

export default function ResetPassword() {
  useTitle('Choose a new password');
  const { token } = useParams();
  const navigate = useNavigate();
  const { toast } = usePrefs();
  const [form, setForm] = useState({ password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setErrors({});
    if (form.password !== form.confirmPassword) return setErrors({ confirmPassword: 'Passwords do not match.' });
    setBusy(true);
    try { await resetPassword(token, form.password, form.confirmPassword); toast('Password updated. Sign in with your new password.', 'success'); navigate('/login', { replace: true }); }
    catch (ex) { setErrors(fieldErrors(ex)); setError(errorMessage(ex)); } finally { setBusy(false); }
  };

  return (
    <div className="container auth-wrap">
      <div className="panel">
        <h1 style={{ fontSize: '2rem' }}>Choose a new password</h1>
        {error && <div className="alert" role="alert">{error} {/expired|invalid/i.test(error) && <Link to="/forgot-password">Request a new link</Link>}</div>}
        <form onSubmit={submit} noValidate>
          <div className="field"><label htmlFor="password">New password</label><input id="password" type="password" className="input" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} aria-invalid={!!errors.password} />{errors.password && <span className="error-text">{errors.password}</span>}<span className="hint">8+ characters with upper and lower case letters and a number.</span></div>
          <div className="field"><label htmlFor="confirm">Confirm password</label><input id="confirm" type="password" className="input" autoComplete="new-password" value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} aria-invalid={!!errors.confirmPassword} />{errors.confirmPassword && <span className="error-text">{errors.confirmPassword}</span>}</div>
          <button className="btn btn-block" disabled={busy || !form.password}>{busy ? 'Saving…' : 'Update password'}</button>
        </form>
      </div>
    </div>
  );
}
