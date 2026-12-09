import { Component } from 'react';

export default class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) { console.error(error); } // hook point for Sentry.captureException(error)
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="container empty">
        <h2>This page hit a snag</h2>
        <p className="muted">Reload to try again. If it keeps happening, email help@hearthandhand.example.</p>
        <button type="button" className="btn" onClick={() => window.location.assign('/')}>Back to the shop</button>
      </div>
    );
  }
}
