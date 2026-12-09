import { Link } from 'react-router-dom';
import useTitle from '../utils/useTitle';

export default function NotFound() {
  useTitle('Page not found');
  return (<div className="container empty"><h2>That page isn't here</h2><p className="muted">The link may be old or mistyped.</p><Link className="btn" to="/">Back to the shop</Link></div>);
}
