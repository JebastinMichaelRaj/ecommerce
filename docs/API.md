# API reference

Base URL: `/api`. JSON in/out. Authenticated routes need `Authorization: Bearer <accessToken>`. Errors look like `{ "message": "...", "code"?: "...", "details"?: [{ "field", "message" }] }`.

## Auth
| Method | Path | Notes |
|---|---|---|
| POST | /auth/register | `{ firstName, lastName, email, password, confirmPassword }` → `{ user, accessToken }`, sets refresh cookie |
| POST | /auth/login | `{ email, password, rememberMe? }` |
| POST | /auth/refresh-token | uses the httpOnly cookie; rotates it |
| POST | /auth/logout | revokes the refresh token |
| POST | /auth/forgot-password | `{ email }`, always 200 |
| POST | /auth/reset-password/:token | `{ password, confirmPassword }`, token valid 1 h |
| GET | /auth/me | current user |

## Products
| Method | Path | Notes |
|---|---|---|
| GET | /products | `q, category, brand, color, minPrice, maxPrice, rating, inStock, featured, deals, ids, sort(relevance\|newest\|price_asc\|price_desc\|popular\|rating), page, limit` → `{ products, page, pages, total }` |
| GET | /products/suggest?q= | autocomplete |
| GET | /products/categories | categories with counts, brands, colours |
| GET | /products/recommendations?ids= | picks based on recently viewed ids |
| GET | /products/:id · /:id/related | |
| GET/POST | /products/:id/reviews | POST: `{ rating 1-5, title?, reviewText }` (auth, one per user, verified if purchased) |
| POST | /reviews/:reviewId/helpful | toggle helpful vote (auth) |
| POST | /products/:id/notify | email me when back in stock (auth) |

## Cart (auth)
GET `/cart` · POST `/cart` `{ productId, quantity }` · PUT `/cart/:productId` `{ quantity }` · DELETE `/cart/:productId` · DELETE `/cart` · POST `/cart/merge` `{ items: [{ productId, quantity }] }`

## Orders & payments (auth)
| Method | Path | Notes |
|---|---|---|
| POST | /orders/quote | `{ code? }` → server-computed totals |
| POST | /orders/coupon/validate | `{ code }` |
| POST | /orders | `{ shippingAddress, billingAddress?, couponCode? }` → `{ order, razorpay }` (pending until paid) |
| POST | /orders/verify-payment | `{ razorpay_order_id, razorpay_payment_id, razorpay_signature }` |
| POST | /orders/:id/retry-payment | reopen payment for an unpaid order |
| GET | /orders · /orders/:id | |
| PUT | /orders/:id/cancel | within `CANCEL_WINDOW_HOURS`; refunds if paid |
| POST | /orders/:id/reorder | adds available items to cart |
| POST | /orders/:id/return | `{ reason }`, delivered orders within `RETURN_WINDOW_DAYS` |
| POST | /payments/webhook | Razorpay → server, signature verified over the raw body |

## Users (auth)
PUT `/users/me` · GET/POST `/users/wishlist` · DELETE `/users/wishlist/:productId` · POST/DELETE `/users/wishlist/share` · GET `/users/wishlist/shared/:token` (public)

## Admin (role = admin)
`GET /admin/analytics?period=daily|weekly|monthly` · products: `GET/POST /admin/products`, `PUT/DELETE /admin/products/:id`, `GET /admin/products/low-stock`, `GET /admin/products/export`, `POST /admin/products/import` (multipart `file`), `POST /admin/products/images` (multipart `images`) · orders: `GET /admin/orders`, `GET /admin/orders/:id`, `PUT /admin/orders/:id/status` `{ status, trackingNumber?, note? }`, `PUT /admin/orders/:id/return` `{ status, adminNote? }` · users: `GET /admin/users`, `GET /admin/users/:id/activity`, `PUT /admin/users/:id/block` `{ blocked }` · coupons: `GET/POST /admin/coupons`, `PUT/DELETE /admin/coupons/:id`
