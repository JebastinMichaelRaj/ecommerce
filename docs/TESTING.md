# Manual test checklist

**Setup:** seed the DB, run both apps, use Razorpay test mode (UPI `success@razorpay`; to see a failure use `failure@razorpay`).

## Purchase flow
- [ ] Guest adds 2 items → cart persists after refresh
- [ ] Sign in → guest cart merges into the account cart
- [ ] Quantity can't exceed stock or 10; sold-out items are flagged in the cart
- [ ] Checkout rejects empty/invalid address fields with inline messages
- [ ] `WELCOME10` applies on > ₹500; an expired/unknown code shows a reason
- [ ] Successful payment → confirmation page, email logged/sent, cart empty, stock reduced once
- [ ] Close the Razorpay popup → order stays "Awaiting payment", "Complete payment" works from the order page
- [ ] Failed payment (`failure@razorpay`) shows an error and nothing is deducted
- [ ] Webhook delivered (Razorpay dashboard → webhook logs) returns 200 and does not double-deduct stock

## Orders
- [ ] Cancel within 24 h → stock restored, status Cancelled, refund shown
- [ ] Admin marks Shipped (tracking number required) → customer page updates within 30 s, email sent
- [ ] Mark Delivered → customer can request a return; admin approve → received → refund + restock
- [ ] Reorder adds available items to cart

## Accounts & security
- [ ] Weak password rejected on both client and server; duplicate email → 409
- [ ] Forgot password → link works once, expires after 1 h, old sessions are signed out
- [ ] Access token expiry is transparent (wait 15 min or shorten `accessTtl`): no logout, request is retried
- [ ] Blocked user is signed out and can't log in
- [ ] `/admin` redirects non-admins; `/api/admin/*` returns 403 for normal users
- [ ] Login with `{"email":{"$gt":""}}` is rejected (400)

## Catalogue
- [ ] Search "skilet" (typo) finds the skillet; autocomplete shows thumbnails; recent searches appear on focus
- [ ] Each filter and sort works and survives refresh/back button; pagination keeps filters
- [ ] Review: one per user, verified badge only for purchasers, helpful vote toggles
- [ ] Out-of-stock product → "Email me when it's back"; restocking in admin sends the email
- [ ] Wishlist share link works in a private window; "Turn off sharing" kills it
- [ ] Compare 2-4 products; 5th is refused

## Admin
- [ ] Create/edit/delete product, upload images, CSV export → edit → import round-trip
- [ ] Coupon create/pause/delete; usage count increases after a paid order
- [ ] Dashboard charts render for each period

## Responsive / cross-browser
- [ ] 360, 480, 768, 1024, 1440 px widths: no horizontal scroll, hamburger menu on < 1024
- [ ] Chrome, Firefox, Safari (iOS) and Edge; dark mode toggle persists
- [ ] Keyboard only: skip link, search combobox arrows/Enter, modals reachable, visible focus
