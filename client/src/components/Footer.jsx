import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <div className="logo" style={{ marginBottom: 10 }}>Hearth &amp; Hand</div>
            <p style={{ opacity: .85, maxWidth: '36ch' }}>Everyday things for the kitchen, the desk and the road, chosen because they last.</p>
            <p style={{ opacity: .85, marginBottom: 0 }}>help@hearthandhand.example<br />Mon–Sat, 10am–6pm IST</p>
          </div>
          <div><h4>Shop</h4><ul><li><Link to="/products?category=Kitchen">Kitchen</Link></li><li><Link to="/products?category=Home">Home</Link></li><li><Link to="/products?category=Stationery">Stationery</Link></li><li><Link to="/products?category=Bags">Bags</Link></li><li><Link to="/products?category=Wellness">Wellness</Link></li></ul></div>
          <div><h4>Account</h4><ul><li><Link to="/orders">Orders &amp; returns</Link></li><li><Link to="/wishlist">Wishlist</Link></li><li><Link to="/compare">Compare</Link></li><li><Link to="/login">Sign in</Link></li></ul></div>
          <div><h4>Good to know</h4><ul><li>Free shipping over ₹999</li><li>Cancel within 24 hours</li><li>7-day returns</li><li>Secure payments by Razorpay</li></ul></div>
        </div>
        <div className="copyright">© {new Date().getFullYear()} Hearth &amp; Hand. A portfolio project: no real orders are fulfilled.</div>
      </div>
    </footer>
  );
}
