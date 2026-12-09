import { memo } from 'react';
import { Link } from 'react-router-dom';
import Stars from './Stars';
import { HeartIcon } from './Icons';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { usePrefs } from '../context/PrefsContext';
import { money, discountPct, img } from '../utils/format';

function ProductCard({ product }) {
  const { add, busy } = useCart();
  const wishlist = useWishlist();
  const { compare, toggleCompare } = usePrefs();
  const out = product.stock < 1;
  const pct = discountPct(product);
  const wished = wishlist.has(product._id);

  return (
    <article className="pcard">
      <Link to={`/products/${product._id}`} className="pcard-media" aria-label={product.name}>
        <img src={img(product)} alt="" loading="lazy" decoding="async" width="400" height="400" />
        {product.images?.[1] && <img src={product.images[1]} alt="" loading="lazy" decoding="async" width="400" height="400" />}
        <span className="pcard-flags">
          {pct > 0 && !out && <span className="flag">{pct}% off</span>}
          {out && <span className="flag flag-dark">Sold out</span>}
          {!out && product.stock <= 5 && <span className="flag flag-dark">Only {product.stock} left</span>}
        </span>
      </Link>
      <button type="button" className="heart" aria-pressed={wished} aria-label={wished ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`} onClick={() => wishlist.toggle(product)}>
        <HeartIcon filled={wished} />
      </button>
      <div className="pcard-body">
        {product.brand && <span className="muted" style={{ fontSize: '.85rem' }}>{product.brand}</span>}
        <Link to={`/products/${product._id}`} className="pcard-title">{product.name}</Link>
        {product.reviewCount > 0 ? <Stars value={product.rating} count={product.reviewCount} /> : <span className="hint">No reviews yet</span>}
        <div className="price">{money(product.price)}{product.comparePrice > product.price && <s>{money(product.comparePrice)}</s>}</div>
        <div className="pcard-actions">
          <button type="button" className="btn btn-outline btn-sm" disabled={out || busy} onClick={() => add(product, 1)}>{out ? 'Out of stock' : 'Add to cart'}</button>
          <label className="check compare-toggle">
            <input type="checkbox" checked={compare.includes(product._id)} onChange={() => toggleCompare(product._id)} />
            Compare
          </label>
        </div>
      </div>
    </article>
  );
}

export default memo(ProductCard);

export function ProductGridSkeleton({ n = 8 }) {
  return (<div className="grid" aria-hidden="true">{Array.from({ length: n }, (_, i) => (<div key={i}><div className="skeleton" style={{ aspectRatio: '1' }} /><div className="skeleton" style={{ height: 16, marginTop: 12, width: '80%' }} /><div className="skeleton" style={{ height: 16, marginTop: 8, width: '40%' }} /></div>))}</div>);
}
