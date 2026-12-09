import { NavLink, Outlet } from 'react-router-dom';

const LINKS = [['/admin', 'Overview', true], ['/admin/products', 'Products'], ['/admin/orders', 'Orders'], ['/admin/users', 'Customers'], ['/admin/coupons', 'Coupons']];

/** Layout for every /admin page: side navigation + the page outlet. */
export default function AdminPanel() {
  return (
    <div className="container admin">
      <nav className="admin-nav" aria-label="Admin">
        {LINKS.map(([to, label, end]) => (<NavLink key={to} to={to} end={end}>{label}</NavLink>))}
      </nav>
      <section><Outlet /></section>
    </div>
  );
}
