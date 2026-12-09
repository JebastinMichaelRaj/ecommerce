import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { money, img } from '../utils/format';

/** The list of cart lines (used by the cart page). Quantity edits sync to the server for signed-in users. */
export default function Cart() {
  const { items, setQuantity, remove, busy } = useCart();
  return (
    <div>
      {items.map(({ product, quantity, outOfStock, exceedsStock }) => (
        <div className="cart-line" key={product._id}>
          <Link to={`/products/${product._id}`}><img src={img(product)} alt="" width="110" height="110" loading="lazy" /></Link>
          <div>
            <Link to={`/products/${product._id}`} style={{ fontWeight: 600 }}>{product.name}</Link>
            <div className="muted">{money(product.price)} each</div>
            {outOfStock && <div className="error-text" role="alert">Out of stock. It won't be included in your order.</div>}
            {!outOfStock && exceedsStock && <div className="error-text" role="alert">Only {product.stock} left. Lower the quantity to continue.</div>}
            <div className="line-actions">
              <div className="qty" role="group" aria-label={`Quantity of ${product.name}`}>
                <button type="button" aria-label="Decrease quantity" disabled={busy || quantity <= 1} onClick={() => setQuantity(product._id, quantity - 1)}>−</button>
                <output aria-live="polite">{quantity}</output>
                <button type="button" aria-label="Increase quantity" disabled={busy || outOfStock || quantity >= Math.min(product.stock, 10)} onClick={() => setQuantity(product._id, quantity + 1)}>+</button>
              </div>
              <button type="button" className="link-btn" onClick={() => remove(product._id)}>Remove</button>
            </div>
          </div>
          <div className="price" style={{ textAlign: 'right' }}>{outOfStock ? '—' : money(product.price * quantity)}</div>
        </div>
      ))}
    </div>
  );
}
