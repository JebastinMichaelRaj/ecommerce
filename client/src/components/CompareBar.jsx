import { Link, useLocation } from 'react-router-dom';
import { usePrefs } from '../context/PrefsContext';

/** Sticky bar that appears once two or more products are selected for comparison. */
export default function CompareBar() {
  const { compare, clearCompare } = usePrefs();
  const { pathname } = useLocation();
  if (compare.length < 2 || pathname === '/compare') return null;
  return (
    <div className="compare-bar" role="region" aria-label="Product comparison">
      <span>{compare.length} products selected</span>
      <span className="row">
        <button type="button" className="btn btn-ghost btn-sm" style={{ color: 'inherit' }} onClick={clearCompare}>Clear</button>
        <Link to="/compare" className="btn btn-accent btn-sm">Compare now</Link>
      </span>
    </div>
  );
}
