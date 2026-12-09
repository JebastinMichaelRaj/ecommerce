import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { errorMessage, fieldErrors } from '../utils/format';
import useTitle from '../utils/useTitle';

const rules = [
  ['At least 8 characters', (p) => p.length >= 8],
  ['A lowercase letter', (p) => /[a-z]/.test(p)],
  ['An uppercase letter', (p) => /[A-Z]/.test(p)],
  ['A number', (p) => /\d/.test(p)],
];

export default function Register() {
  useTitle('Create account');
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || '/';
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={from} replace />;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const strong = rules.every(([, ok]) => ok(form.password));

  const submit = async (e) => {
    e.preventDefault();
    const local = {};
    if (!form.firstName.trim()) local.firstName = 'Enter your first name.';
    if (!form.lastName.trim()) local.lastName = 'Enter your last name.';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) local.email = 'Enter a valid email address.';
    if (!strong) local.password = 'Choose a stronger password.';
    if (form.password !== form.confirmPassword) local.confirmPassword = 'Passwords do not match.';
    setErrors(local);
    if (Object.keys(local).length) return;
    setError('');
    setBusy(true);
    try { await register({ ...form, firstName: form.firstName.trim(), lastName: form.lastName.trim(), email: form.email.trim() }); navigate(from, { replace: true }); }
    catch (ex) { setErrors(fieldErrors(ex)); setError(errorMessage(ex)); } finally { setBusy(false); }
  };

  const field = (k, label, type = 'text', extra = {}) => (
    <div className="field"><label htmlFor={k}>{label}</label><input id={k} type={type} className="input" value={form[k]} onChange={set(k)} aria-invalid={!!errors[k]} aria-describedby={errors[k] ? `${k}-e` : undefined} {...extra} />{errors[k] && <span className="error-text" id={`${k}-e`}>{errors[k]}</span>}</div>
  );

  return (
    <div className="container auth-wrap">
      <div className="panel">
        <h1 style={{ fontSize: '2rem' }}>Create your account</h1>
        {error && <div className="alert" role="alert">{error}</div>}
        <form onSubmit={submit} noValidate>
          <div className="form-grid cols-2">{field('firstName', 'First name', 'text', { autoComplete: 'given-name' })}{field('lastName', 'Last name', 'text', { autoComplete: 'family-name' })}</div>
          {field('email', 'Email', 'email', { autoComplete: 'email' })}
          {field('password', 'Password', 'password', { autoComplete: 'new-password' })}
          <ul className="hint" style={{ margin: '-6px 0 14px', paddingLeft: 18 }} aria-label="Password requirements">{rules.map(([label, ok]) => <li key={label} style={{ color: ok(form.password) ? 'var(--success)' : undefined }}>{ok(form.password) ? '✓ ' : ''}{label}</li>)}</ul>
          {field('confirmPassword', 'Confirm password', 'password', { autoComplete: 'new-password' })}
          <button className="btn btn-block" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
        </form>
        <p style={{ marginTop: 16, marginBottom: 0 }}>Already have an account? <Link to="/login" state={location.state}>Sign in</Link></p>
      </div>
    </div>
  );
}
