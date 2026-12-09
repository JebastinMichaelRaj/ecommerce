# Hearth & Hand: full-stack e-commerce

A complete store: browse, search, filter, cart, wishlist, Razorpay checkout, order tracking, reviews, coupons, returns and an admin dashboard.

| Layer | Stack |
|---|---|
| Frontend | React 18 (hooks, Context API), React Router 6, Vite, plain CSS3 (mobile-first, dark mode), Recharts, PWA shell |
| Backend | Node.js, Express 4, REST, Zod validation, Winston logging |
| Database | MongoDB (Mongoose 8), text + compound indexes |
| Auth | JWT access token (15 min) + rotating JWT refresh token in an httpOnly cookie, bcrypt (cost 12) |
| Payments | **Razorpay** (Orders API, signature verification, webhook, refunds). Test mode out of the box |
| Deploy | Vercel (client), Render or Railway (API), MongoDB Atlas |

> **Currency/tax:** prices are in INR with 18% GST added at checkout (configurable via `TAX_RATE`).

## 1. Run it locally

Prerequisites: Node 20+, a MongoDB (local, or a free Atlas cluster), a free Razorpay account (test keys).

```bash
# API
cd server
cp .env.example .env        # fill MONGODB_URI, JWT secrets, Razorpay keys
npm install
npm run seed                # admin user + 24 products + 2 coupons (add --reset to wipe first)
npm run dev                 # http://localhost:5000

# Client (new terminal)
cd client
npm install
npm run dev                 # http://localhost:5173  (proxies /api to :5000)
```

Seeded admin: `admin@hearthandhand.example` / `Admin@12345` (change `SEED_ADMIN_*` in `.env` before seeding anywhere public).
Coupons to try: `WELCOME10`, `FLAT200`.

Razorpay test payments: use UPI id `success@razorpay` or Razorpay's test card numbers from their docs. Emails are printed to the API console when `SMTP_HOST` is empty.

### Environment variables (server)
See `server/.env.example`; every variable is commented. The required ones are `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` (the server refuses to start without them, and refuses placeholder secrets in production). The client needs none.

## 2. How the important parts work

- **Prices are never trusted from the browser.** Checkout reads the server-side cart, prices from the database, applies the coupon and computes shipping/GST (`server/utils/pricing.js`).
- **Payment flow:** `POST /api/orders` creates a *pending* order + Razorpay order → Razorpay popup → `POST /api/orders/verify-payment` checks the HMAC signature → `finalizePaidOrder()`. The **webhook** (`/api/payments/webhook`, raw-body signature check) runs the same function, so the order is completed even if the customer closes the tab. It is idempotent: the order is claimed atomically, stock can only be deducted once.
- **Stock** is deducted only after verified payment, with conditional atomic updates (`stock >= qty`), inside a MongoDB transaction when the deployment supports it (Atlas does) and with manual compensation when it doesn't. If an item sells out while the customer is paying, the order is cancelled and refunded automatically.
- **Cancel / refund:** customers can cancel within `CANCEL_WINDOW_HOURS`; admins any time before delivery. Stock is restored and paid orders are refunded through Razorpay.
- **Auth:** refresh tokens are stored hashed, rotated on every use, and reuse of an old token signs the user out everywhere. Reset tokens are random, stored hashed, valid 1 hour. Login and forgot-password responses don't reveal whether an email exists.
- **Search:** weighted MongoDB text index for relevance ranking, prefix autocomplete, and a typo-tolerant (edit-distance) fallback when nothing matches. Recent searches are kept in the browser.
- **Security:** helmet, CORS allow-list with credentials, rate limits (stricter on auth), `express-mongo-sanitize` plus Zod schemas (operator objects are rejected), regex escaping on user search input, upload type/size limits.

## 3. Deploy

### MongoDB Atlas
1. Create a free cluster, a database user, and allow network access (Render/Railway IPs, or `0.0.0.0/0` for a demo).
2. Copy the connection string into `MONGODB_URI` (add the database name, e.g. `/hearth_and_hand`).
3. Run `npm run seed` once from your machine with that URI.

### Backend on Render (Railway is equivalent)
1. New **Web Service** from your GitHub repo, **root directory `server`**, build `npm install`, start `npm start`, health check path `/api/health`.
2. Environment: everything from `.env.example`, with `NODE_ENV=production`, `CLIENT_URL=https://<your-vercel-domain>`, strong JWT secrets, `RAZORPAY_*`, SMTP settings, `COOKIE_SAMESITE=lax`.
3. In Razorpay Dashboard → Webhooks add `https://<api-domain>/api/payments/webhook`, events `payment.captured`, `order.paid`, `payment.failed`, with the same secret as `RAZORPAY_WEBHOOK_SECRET`.

### Frontend on Vercel
1. Import the repo, **root directory `client`**, framework Vite.
2. Edit `client/vercel.json` and replace `YOUR-BACKEND.onrender.com` with your API host. This makes `/api` and `/uploads` same-origin through a Vercel rewrite, which keeps the httpOnly refresh cookie first-party (works in Safari and with third-party-cookie blocking).
3. Deploy. Leave `VITE_API_URL` empty. (If you must call the API domain directly, set `VITE_API_URL=https://api.example.com/api` and `COOKIE_SAMESITE=none`.)

### Going live checklist
- [ ] Production env vars set; secrets are random 48+ byte strings
- [ ] Atlas backups on, indexes built (the server calls `Model.init()` on boot)
- [ ] Razorpay **live** keys + live webhook (after KYC), then place a real small order and refund it
- [ ] SMTP provider configured and sender domain verified (SPF/DKIM)
- [ ] Product images: uploads written to Render's disk are **ephemeral**. For production use image URLs from a CDN/Cloudinary/S3 (the admin form accepts URLs), or attach a persistent disk
- [ ] Error monitoring: add Sentry (`ErrorBoundary.componentDidCatch` and the Express `errorHandler` are the hook points)
- [ ] Change the seeded admin password immediately

## 4. Feature map

Home with hero, categories, new arrivals, deals, recently viewed, personalised picks · listing with category/price/rating/stock/brand/colour filters, 6 sorts, pagination, URL-synced state · product page with zoom gallery, specs, stock, reviews (verified-purchase badge, helpful votes), related products, wishlist, back-in-stock email, compare · cart (guest localStorage ↔ account sync, stock warnings) · wishlist with shareable link · register/login/remember-me/logout/forgot+reset password · checkout with shipping/billing, coupons, Razorpay · order history, live-polling tracking timeline, cancel, reorder, return request · admin: analytics (revenue, orders by day/week/month, top sellers, customer growth), products (CRUD, image upload, CSV import/export, low-stock), orders (status, tracking number, cancel, returns), customers (block/unblock, activity), coupons · dark mode · PWA (manifest + service worker) · email notifications (confirmation, status, refund, reset, back-in-stock).

Deliberate choices: Vite instead of Create React App (CRA is deprecated), so the entry file is `main.jsx`; `Cart.jsx` is the line-item list and the page is `pages/CartPage.jsx`; `PUT/DELETE /api/cart/:itemId` takes the **product id** as `itemId`.

## 5. Tests
```bash
cd server
npm test                    # unit tests: pricing, coupons, search, schemas, tokens (no DB needed)
npm run test:integration    # end-to-end API flow on an in-memory MongoDB (downloads mongod on first run)
```
Manual QA checklist: `docs/TESTING.md`. API reference: `docs/API.md`.

## 6. Project layout
```
client/  src/{components,pages,pages/admin,context,services,utils}  public/{manifest,sw.js}  vercel.json
server/  config/ controllers/ middleware/ models/ routes/ services/ utils/ scripts/seed.js tests/
docs/    API.md  TESTING.md
```
