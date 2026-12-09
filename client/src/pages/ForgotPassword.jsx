import { useState } from 'react';
import { Link } from 'react-router-dom';
import { forgotPassword } from '../services/auth';
import { errorMessage } from '../utils/format';
import useTitle from '../utils/useTitle';

export default function ForgotPassword() {
  useTitle('Reset password');
  const [email, setEmail] = useState('');
  const [state, setState] = useState({ busy: false, done: false, error: '' });

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, done: false, error: '' });
    try { await forgotPassword(email.trim()); setState({ busy: false, done: true, error: '' }); }
    catch (ex) { setState({ busy: false, done: false, error: errorMessage(ex) }); }
  };

  return (
    <div className="container auth-wrap">
      <div className="panel">
        <h1 style={{ fontSize: '2rem' }}>Reset your password</h1>
        {state.done ? (
          <div className="alert alert-ok" role="status">If that email is registered, a reset link is on its way. It works for one hour.</div>
        ) : (
          <>
            <p className="muted">Enter your email and we'll send you a link to choose a new password.</p>
            {state.error && <div className="alert" role="alert">{state.error}</div>}
            <form onSubmit={submit}>
              <div className="field"><label htmlFor="email">Email</label><input id="email" type="email" className="input" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
              <button className="btn btn-block" disabled={state.busy || !email}>{state.busy ? 'Sending…' : 'Send reset link'}</button>
            </form>
          </>
        )}
        <p style={{ marginTop: 16, marginBottom: 0 }}><Link to="/login">Back to sign in</Link></p>
      </div>
    </div>
  );
}
