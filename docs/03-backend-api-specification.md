# 03 Backend API Specification

**Project:** Single-brand fashion e-commerce platform for Nepal
**Document status:** Draft for review, version 0.2 (revises 0.1)
**Depends on:** 01 Database ERD and PostgreSQL Schema (v0.2), 02 Business State Machines
**API style:** REST over HTTPS, JSON
**Base path:** `/api/v1`
**Backend runtime:** Next.js Route Handlers with modular TypeScript services
**Machine-readable contract:** OpenAPI 3.1. A starter file, `openapi.yaml`, accompanies this document.

Appendix A lists every change from 0.1 and why. Document 02 was not available while revising this version, so state names and transition rules here follow document 01 and must be checked against 02.

---

## 1. Purpose and scope

This document defines the API contract for the customer storefront, customer account, admin dashboard, payment providers and operational workflows.

It specifies conventions and identifiers, authentication and CSRF, response and error formats, pagination and idempotency, public catalog and delivery endpoints, cart and wishlist, OTP login and account, checkout, orders and payments, provider return and webhook routes, admin endpoints for products, inventory, orders, payments, refunds, shipments, returns, staff and settings, plus validation, security and testing requirements.

It is a contract-level specification. Exact schemas belong in OpenAPI. Provider-specific payloads and verification must be taken from current eSewa and Khalti documentation before implementation.

---

## 2. API architecture

### 2.1 Request flow

```mermaid
flowchart TD
    A[Storefront / Admin UI] --> B[Next.js Route Handler]
    B --> C[Session, MFA and CSRF checks]
    C --> D[Request validation]
    D --> E[Authorization and ownership check]
    E --> F[Domain service]
    F --> G[Prisma / PostgreSQL]
    F --> H[background_jobs table]
    H --> I[Worker]
    I --> J[eSewa / Khalti / SMS / Courier]
```

Route handlers stay thin:

1. Parse and validate the request.
2. Authenticate the session if required.
3. Enforce permission and resource ownership.
4. Call a domain service.
5. Map the result or domain error to an HTTP response.
6. Return the stable response contract.

Business rules belong in services. The worker that runs reservation expiry and background jobs is an open infrastructure decision (document 01, section 11). A serverless route handler is not a place to run it.

Provider webhooks and return routes verify signatures over the exact bytes received. Read the raw body with `request.text()` first and parse it afterwards. Parsing and re-serializing JSON can change the bytes and break signature checks.

### 2.2 Modular backend boundaries

`auth`, `users`, `catalog`, `delivery`, `cart`, `wishlist`, `checkout`, `orders`, `payments`, `inventory`, `shipments`, `returns`, `refunds`, `promotions`, `reviews`, `complaints`, `notifications`, `staff`, `reports`, `settings`, `audit`, and `shared` (validation, errors, money, IDs, logging, idempotency, permissions).

Each module owns its services and validation schemas. Modules call each other through explicit service interfaces, never route to route over HTTP.

---

## 3. Global conventions

### 3.1 Base URL and versioning

All endpoints live under `/api/v1`. Breaking contract changes need a new version or a managed compatibility plan. Adding optional response fields is not breaking.

### 3.2 Content type

Requests and responses use `application/json`. Exceptions: signed object-storage uploads, provider callbacks (follow the provider's format), and PDF endpoints (`application/pdf`).

### 3.3 Naming and identifiers

- JSON fields: `camelCase`. Paths: lowercase plural nouns.
- Path IDs are the `public_id` UUIDs from document 01, never internal identity numbers. A malformed UUID returns `404`, not `500`.
- Reference data with no public ID is addressed by its unique `code`: delivery zones, couriers, roles, and option values (sizes, colours, materials, audiences).
- Cart lines are addressed by `variantId`, because a cart holds one line per variant.
- Timestamps: ISO 8601 with offset, UTC. Money: integers.
- Collections are `[]`, never `null`.

Money:

```json
{ "amountPaisa": 150000, "currency": "NPR", "formatted": "NPR 1,500.00" }
```

`amountPaisa` is a JSON integer (never a string, never a float) within the safe integer range. `formatted` is for display only. Requests send `amountPaisa` and `currency` only.

### 3.4 Success responses

Resource: `{ "data": { ... } }`. Collection: `{ "data": [ ... ], "meta": { "page": 1, "limit": 20, "total": 0, "totalPages": 0 } }`. A command with no body returns `204`.

### 3.5 Error response

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request could not be processed.",
    "details": [
      { "field": "quantity", "code": "MIN_VALUE", "message": "Quantity must be at least 1." }
    ],
    "requestId": "request-correlation-id"
  }
}
```

Every response, success or error, also carries an `X-Request-Id` header with the same ID. Never expose SQL errors, stack traces, secrets, file paths or provider credentials. Error messages say what happened and what the customer can do next.

### 3.6 HTTP status conventions

| Status | Use |
|---|---|
| `200` | Success with a body |
| `201` | Resource created |
| `202` | Accepted for asynchronous processing |
| `204` | Success with no body |
| `303` | Redirect after a provider return route |
| `400` | Malformed request, bad query syntax, missing required header |
| `401` | Missing or invalid authentication |
| `403` | Authenticated but not allowed (permission, CSRF, MFA) |
| `404` | Not found, malformed ID, or not visible to the caller |
| `409` | State conflict, duplicate operation, insufficient stock, price changed |
| `413` | Body too large |
| `422` | Well-formed request that fails field or business-rule validation |
| `429` | Rate limit exceeded, with `Retry-After` |
| `500` | Unexpected failure |
| `502`, `503` | Provider or gateway unavailable |

Use `404` instead of revealing that another customer's resource exists. Section 21 maps each error code to one status.

### 3.7 Caching

Public catalog, delivery and store-config `GET` responses set `Cache-Control: public, s-maxage=<n>, stale-while-revalidate=<m>` so a CDN can serve them, with values chosen per route. Every authenticated, cart, order, payment and admin response sets `Cache-Control: private, no-store`. A `GET` never changes state.

---

## 4. Authentication and session security

### 4.1 Model

- Phone OTP authentication, with the SMS provider behind an adapter.
- Successful verification creates a session. The token is in a cookie, and the database stores only its hash.
- Login is required for checkout, orders, wishlist and account operations. Guests browse and keep a guest cart.
- Verifying an OTP for a phone number with no account creates the account. Login and sign-up are the same flow, which also avoids revealing whether a number is registered.

### 4.2 Cookies

| Cookie | Purpose | Attributes |
|---|---|---|
| `__Host-session` | Session token | `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`, no `Domain` |
| `__Host-cart` | Guest cart token | Same attributes, separate expiry |

The `__Host-` prefix makes browsers refuse the cookie unless it is `Secure`, has `Path=/` and has no `Domain`, which blocks subdomain overwrites. In local development over plain HTTP, use un-prefixed names behind a config switch. Rotate the session on login and on any privilege change. Revoke it on logout, deactivation or suspected compromise.

### 4.3 CSRF

Every state-changing request (`POST`, `PATCH`, `PUT`, `DELETE`) on a cookie-authenticated route is protected. This includes guest cart routes, because the guest cart is also cookie-authenticated.

1. **Origin check.** Compare `Origin` to the allowed origin list. If `Origin` is absent, compare `Referer`. If both are absent, reject.
2. **Token.** `GET /auth/csrf` returns a token bound to the session or guest cookie. The client sends it in `X-CSRF-Token` on every mutation. Reject a missing or wrong token with `403 CSRF_FAILED`.
3. `SameSite=Lax` is an additional layer, not the defense.

Provider callbacks are exempt from the cookie and CSRF checks. They authenticate with the provider's signature or a server-to-server lookup (section 9.2).

### 4.4 Customer OTP endpoints

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/auth/csrf` | Public | Get CSRF token |
| `POST` | `/auth/otp/request` | Public | Request an OTP |
| `POST` | `/auth/otp/verify` | Public | Verify OTP, create session (and account if new) |
| `POST` | `/auth/logout` | Session | Revoke current session |
| `GET` | `/auth/session` | Session | Current session and user summary |

Request:

```json
{ "phone": "+97798XXXXXXXX", "purpose": "login" }
```

Response:

```json
{ "data": { "challengeId": "opaque-challenge-id", "expiresAt": "2026-12-01T05:00:00Z", "resendAvailableAt": "2026-12-01T04:59:30Z" } }
```

Verify: `{ "challengeId": "...", "code": "123456" }`. The response carries the user summary and an `isNewAccount` flag. The session token goes in `Set-Cookie` only, never in JSON.

The database also defines `account_recovery` and `phone_change` purposes. No endpoints exist for them yet. Phone change needs its own design, because it moves the account's identity.

Rules:

- Rate limit by phone, IP and challenge. Cap resends and attempts. Cap SMS sends per day to limit SMS cost abuse.
- Store a keyed HMAC of the code, never the code. Short expiry, one use.
- Every failure (wrong code, expired, already used, too many attempts) returns the same `OTP_INVALID` error, so the response is not an oracle. Request responses look the same for known and unknown numbers.
- Never log OTP values.
- If the SMS provider fails, do not leave a valid challenge that was never sent.

Thresholds are configuration, tuned from abuse monitoring.

### 4.5 Staff sign-in and second factor

Staff accounts sign in with phone OTP and then must complete a second factor. A SIM swap alone must not open the admin panel.

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `POST` | `/auth/mfa/challenge` | Staff session | Start second-factor check |
| `POST` | `/auth/mfa/verify` | Staff session | Complete it and mark the session `mfaVerified` |

Every `/admin` route requires a session with `mfaVerified = true`, otherwise `403 MFA_REQUIRED`. The method (authenticator app or passkey) is an open decision, and the table that stores factors will be added to document 01 once it is chosen. Resetting a staff member's second factor needs `staff.manage`, is audited, and revokes their sessions.

---

## 5. Public endpoints

No login is required.

### 5.1 Catalog

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/catalog/products` | List active products |
| `GET` | `/catalog/products/{slug}` | Product detail |
| `GET` | `/catalog/products/{slug}/reviews` | Published reviews |
| `GET` | `/catalog/categories` | Category tree |
| `GET` | `/catalog/audiences` | Audience segments |
| `GET` | `/catalog/filters` | Available filter values |
| `GET` | `/catalog/search` | Search |

Listing example:

`GET /catalog/products?category=tops&audience=women&size=M&color=black&material=cotton&minPrice=100000&maxPrice=500000&sort=newest&page=1&limit=24`

Parameters: `category`, `audience`, `size`, `color`, `material` (all by `code` or `slug`), `minPrice` and `maxPrice` in paisa, `inStock`, `sort`, `page`, `limit`. `sort` is one of `newest`, `price_asc`, `price_desc`, `popular`. `popular` must be defined before implementation, for example units sold in delivered orders over the last 30 days. Until defined, leave it out.

The API must return only active, published products, validate sort against an allowlist, cap `limit` at 100, filter on real variant availability rather than option labels, and never expose physical stock counts.

Availability is one of `in_stock`, `low_stock` or `out_of_stock`. `low_stock` appears when available quantity is at or below the `low_stock_threshold` setting. Reservations count against availability. Show real stock only; no invented scarcity.

Product card (used in listing and search):

```json
{
  "id": "product-public-id",
  "slug": "linen-shirt",
  "name": "Linen Shirt",
  "price": { "amountPaisa": 350000, "currency": "NPR" },
  "compareAtPrice": { "amountPaisa": 420000, "currency": "NPR" },
  "priceRange": false,
  "image": { "url": "https://cdn.example/a.webp", "altText": "Front view of linen shirt", "width": 800, "height": 1000 },
  "availability": "in_stock",
  "badges": ["sale"]
}
```

`compareAtPrice` is present only when the product has a higher compare-at price, so the storefront can show a real discount. `priceRange` is true when variant prices differ, and the card then shows "from" the lowest price.

Product detail adds description, audiences, categories, all images (each with `url`, `altText`, `width`, `height`, `sortOrder`), a `details` object (fabric, fit, care, measurements, manufacturer, country of origin, warranty), and `variants`:

```json
{
  "id": "variant-public-id",
  "sku": "LINEN-SHIRT-BLK-M",
  "options": { "size": "M", "color": "Black", "material": "Linen blend" },
  "price": { "amountPaisa": 350000, "currency": "NPR" },
  "availability": "in_stock"
}
```

Image URLs are generated from storage keys. Never expose storage keys or credentials. Search needs minimum and maximum query length, parameterized input, no client-supplied sort or filter expressions, and the same card shape as listing.

### 5.2 Delivery

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/delivery/zones` | Serviceable zones with fee and estimated days |

The storefront shows the delivery window and fee before checkout (the service strip and the product page both need them). Each zone returns `code`, `name`, `province`, `district`, `municipality`, `deliveryFee`, `estimatedMinDays`, `estimatedMaxDays`. Only active, serviceable zones are listed.

### 5.3 Store configuration

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/store/config` | Public subset of settings |

Returns only values the storefront must display: support phone and hours, COD availability, exchange window in days, currency and tax-inclusive display. It exposes an explicit allowlist of keys, never the whole `store_settings` table. The phone number appears in the service strip and footer from this one source, which also keeps it consistent across pages.

---

## 6. Cart and wishlist

### 6.1 Cart

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/cart` | Guest or customer | Read current cart |
| `POST` | `/cart/items` | Guest or customer | Add a variant |
| `PATCH` | `/cart/items/{variantId}` | Guest or customer | Set quantity |
| `DELETE` | `/cart/items/{variantId}` | Guest or customer | Remove a line |
| `DELETE` | `/cart/items` | Guest or customer | Clear cart |
| `POST` | `/cart/merge` | Customer | Merge guest cart after login |

Guest identity comes only from the `__Host-cart` cookie. Customer identity comes only from the session. A client-supplied cart ID is never accepted.

Add: `{ "variantId": "variant-public-id", "quantity": 2 }`. Update: `{ "quantity": 3 }`. Adding a variant already in the cart increases its quantity. Quantity is capped by `max_qty_per_line` and by available stock, and a cap breach returns `422` with the allowed maximum.

The cart response carries product and variant display details, current unit price, quantity, a per-line availability warning, a subtotal estimate and the currency. Totals are estimates. Checkout recalculates everything.

### 6.2 Merge

`POST /cart/merge` requires a session and the guest cookie. It merges by variant, revalidates active status and limits, applies a documented rule when combined quantity exceeds a limit (clamp to the limit and report the clamp), runs in one transaction, marks the guest cart `merged`, and clears the guest cookie. Repeating it is safe.

### 6.3 Wishlist

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/wishlist` | Customer | List saved variants |
| `POST` | `/wishlist/items` | Customer | Add a variant |
| `DELETE` | `/wishlist/items/{variantId}` | Customer | Remove |

---

## 7. Customer profile and addresses

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/users/me` | Read profile |
| `PATCH` | `/users/me` | Update editable fields (display name, email) |
| `POST` | `/users/me/deactivation` | Request deactivation |
| `GET` | `/users/me/addresses` | List addresses |
| `POST` | `/users/me/addresses` | Create address |
| `GET` | `/users/me/addresses/{addressId}` | Read |
| `PATCH` | `/users/me/addresses/{addressId}` | Update |
| `DELETE` | `/users/me/addresses/{addressId}` | Delete |
| `POST` | `/users/me/addresses/{addressId}/default` | Set default |

Address fields: `label`, `recipientName`, `phone`, `province`, `district`, `municipality`, `wardNumber`, `streetAddress`, `landmark`, `deliveryNotes`. Phone must be E.164. The server resolves the delivery zone from the province, district and municipality and returns it as `deliveryZone` (or `null` with `serviceable: false`). The client never sends a zone. Do not assume every Nepali address fits a rigid postal-code format.

Deactivation revokes sessions and blocks login. It never deletes financial history. Retention and anonymization follow the approved policy (document 01).

---

## 8. Checkout and orders

### 8.1 Quote

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `POST` | `/checkout/quote` | Customer | Calculate the current quote |

```json
{ "addressId": "address-public-id", "couponCode": "OPTIONAL", "paymentMethod": "esewa" }
```

The delivery fee comes from the zone of the chosen address. The client does not send a zone, because a client-chosen zone would let a customer pick the cheapest fee.

```json
{
  "data": {
    "currency": "NPR",
    "taxInclusive": true,
    "items": [
      { "variantId": "variant-public-id", "name": "Linen Shirt", "quantity": 2, "unitPricePaisa": 350000, "lineTotalPaisa": 700000 }
    ],
    "subtotalPaisa": 700000,
    "discountPaisa": 0,
    "deliveryFeePaisa": 10000,
    "taxPaisa": 0,
    "grandTotalPaisa": 710000,
    "deliveryZone": { "code": "ktm-valley", "estimatedMinDays": 1, "estimatedMaxDays": 3 },
    "warnings": [],
    "expiresAt": "2026-12-01T05:05:00Z"
  }
}
```

All amounts are illustrative. `taxInclusive` and the tax fields follow the accountant-approved model, matching `orders.tax_inclusive` in document 01. A quote is temporary. `warnings` lists items whose price or availability changed.

### 8.2 Place order

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `POST` | `/checkout/orders` | Customer | Create order and reserve stock |

Required header: `Idempotency-Key`.

```json
{
  "addressId": "address-public-id",
  "couponCode": "OPTIONAL",
  "paymentMethod": "cod",
  "customerNote": "Optional delivery note.",
  "expectedGrandTotalPaisa": 710000
}
```

`expectedGrandTotalPaisa` is the total the customer saw. If the recalculated total differs, the server creates nothing and returns `409 PRICE_CHANGED` with a fresh quote in `details`. The customer never pays an amount they did not see.

The server, in one transaction:

1. Loads the cart and verifies address ownership.
2. Resolves the delivery zone from the address and rejects an unserviceable one with `422`.
3. Recalculates prices, discount, tax and delivery fee.
4. Validates that each variant and product is active and quantities are allowed.
5. Reserves stock for every variant with the guarded update (document 01, section 7.1). Any failure rolls back everything with `409 INSUFFICIENT_STOCK`.
6. Creates the order, line snapshots, address snapshot, reservations, payment and status history, and consumes the coupon.
7. Marks the cart `converted`.
8. Stores the idempotency result.

```json
{
  "data": {
    "orderId": "order-public-id",
    "orderNumber": "ORD-EXAMPLE",
    "status": "pending",
    "payment": { "id": "payment-public-id", "method": "cod", "status": "pending" },
    "grandTotal": { "amountPaisa": 710000, "currency": "NPR" },
    "reservationExpiresAt": "2026-12-01T09:00:00Z",
    "nextAction": "confirm_cod"
  }
}
```

`nextAction` is `confirm_cod` for COD or `pay_online` for eSewa and Khalti, and the client uses `payment.id` to start a payment attempt. `reservationExpiresAt` lets the UI show how long the hold lasts. The order number format is illustrative.

### 8.3 Orders

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/orders` | Customer | List own orders |
| `GET` | `/orders/{orderId}` | Customer | Read own order |
| `POST` | `/orders/{orderId}/cancel` | Customer | Cancel if eligible |
| `POST` | `/orders/{orderId}/confirm-cod` | Customer | Confirm a COD order |
| `GET` | `/orders/{orderId}/tracking` | Customer | Customer-safe tracking timeline |

The order response includes the customer-facing status, line snapshots with `orderItemId` (needed to start a return or review), totals, the address snapshot, payment method and safe status, tracking events, `returnEligibleUntil` (delivery time plus the exchange window) and any return request status. It never includes internal notes. Inaccessible IDs return `404`.

### 8.4 Cancellation

`POST /orders/{orderId}/cancel` with `{ "reason": "Changed my mind" }`. Allowed until courier handover. If a payment was captured, a refund is created through the refund workflow, and the response reports the order status and refund status separately. The order records `cancellationCode: customer`.

### 8.5 COD confirmation

`POST /orders/{orderId}/confirm-cod`, no body. Valid only for an unexpired COD order awaiting confirmation. Confirmation and reservation expiry both use a guarded update on the order and reservation state, so exactly one wins. The loser receives `409 ORDER_STATE_CONFLICT`. Staff can also confirm by phone through `/admin/orders/{orderId}/confirm`, and both paths end in the same transition.

---

## 9. Payments

### 9.1 Customer payment endpoints

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `POST` | `/payments/{paymentId}/attempts` | Customer | Start an online payment attempt |
| `GET` | `/payments/{paymentId}` | Customer | Read own payment status |
| `GET` | `/payments/attempts/{attemptId}` | Customer | Read an attempt (for polling) |

`POST .../attempts` requires `Idempotency-Key` and has no body. The server builds the provider return URL from configuration and the attempt ID, and the client cannot supply a URL, which removes any open-redirect risk. It is valid only for an online, unpaid payment on an unexpired order, otherwise `409 PAYMENT_STATE_CONFLICT`.

The response contains the attempt ID and a safe `checkout` object that tells the client how to send the customer to the provider (a redirect URL, or a form to submit, depending on what each provider requires). Never include signing keys or secrets.

Switching a placed order from online to COD, or the reverse, is not supported at launch. A failed or abandoned online payment can be retried until the reservation expires, or the order can be cancelled.

### 9.2 Provider return and webhook routes

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/payments/providers/{provider}/return` | Provider flow | Browser lands here after paying |
| `POST` | `/payments/providers/{provider}/webhook` | Provider signature | Server-to-server notification, if the provider sends one |

`{provider}` is `esewa` or `khalti`. These are internal route names. Whether each provider sends a webhook, what its payload looks like, and how to verify it must be confirmed from the current official documentation.

Flow:

1. The customer's browser returns to `/return` with provider parameters.
2. The server treats those parameters as untrusted. It verifies the result with the provider's signature check or a server-to-server lookup, as the provider documents.
3. It records the provider event in `payment_provider_events`. A duplicate (same provider and dedupe key) is acknowledged and ignored.
4. It locks the payment and attempt, validates order reference, amount and currency, and applies one allowed transition in a single transaction.
5. It responds `303` to the storefront result page with the attempt ID. That page polls `GET /payments/attempts/{attemptId}`.

Late, duplicate and mismatched events are stored for reconciliation. The browser return page must never set payment state by itself. These routes use raw-body reading, are excluded from CSRF, and rate limit generously by IP.

### 9.3 Status values for the customer

`pending`, `paid`, `failed`, `expired`, `partially_refunded`, `refunded`. Return a safe message and a support reference, never provider error text.

---

## 10. Returns, reviews, notifications, complaints

### 10.1 Returns and exchanges

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/returns` | Customer | List own requests |
| `POST` | `/orders/{orderId}/returns` | Customer | Create return or exchange request |
| `GET` | `/returns/{returnId}` | Customer | Read own request, including return-leg tracking |
| `POST` | `/returns/{returnId}/cancel` | Customer | Cancel if allowed |

```json
{
  "type": "size_exchange",
  "items": [
    { "orderItemId": "order-item-public-id", "quantity": 1, "requestedVariantId": "replacement-variant-public-id" }
  ],
  "reason": "The size is too small."
}
```

`requestedVariantId` is required for exchange items and rejected for refund items. The server checks ownership, delivered state, the exchange window, remaining eligible quantity (with the guarded update on `return_committed_qty`), that the replacement variant belongs to the same product and is in stock, and the policy on duplicate open requests. The voluntary window is store policy and does not reduce mandatory consumer rights.

### 10.2 Reviews

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `POST` | `/reviews` | Customer | Submit a verified-purchase review |
| `PATCH` | `/reviews/{reviewId}` | Customer | Edit own review, per policy |

Body: `orderItemId`, `rating` (1 to 5), `title`, `body`. The server verifies the order item belongs to the user and the order is delivered. The reviewed product comes from the order item, never from the client. Moderation status is not user-controlled. New reviews start `pending`.

### 10.3 Notifications

`GET /notifications`, `POST /notifications/{notificationId}/read`, `POST /notifications/read-all`. All customer-scoped.

### 10.4 Complaints

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `POST` | `/complaints` | Public or customer | Submit complaint |
| `GET` | `/complaints/{complaintId}` | Customer | Read own complaint |

Body: `orderNumber` (optional), `contactPhone`, `subject`, `message`. Rate limit and validate it. A public submission is linked to an order only if the order number belongs to the logged-in user, otherwise the order number is stored as plain text. Complaint details are never exposed to unrelated users.

---

# Part B: Admin API

## 11. Admin authorization

Every `/admin` route requires, in order:

1. A valid session for an active user.
2. `mfaVerified = true` on that session.
3. A staff or owner role.
4. The explicit permission for the operation.
5. Resource-level validation, and an audit record for every mutation.

Hiding a button is not authorization.

| Permission | Scope |
|---|---|
| `dashboard.read` | Dashboard |
| `products.read`, `products.write` | Products, variants, images, options |
| `categories.manage` | Categories and audiences |
| `delivery.manage` | Delivery zones and couriers |
| `inventory.read`, `inventory.adjust` | Stock |
| `orders.read`, `orders.manage` | Orders |
| `payments.read` | Payment records |
| `payments.refund` | Refund initiation |
| `shipments.read`, `shipments.manage` | Shipments |
| `returns.read`, `returns.manage` | Returns and exchanges |
| `customers.read`, `customers.manage` | Customer support |
| `promotions.manage` | Coupons |
| `reviews.manage` | Review moderation |
| `complaints.manage` | Complaints |
| `staff.manage` | Staff, roles, second-factor reset |
| `reports.read` | Reports |
| `settings.manage` | Store settings |
| `audit.read` | Audit history |

The owner role gets all of them by seed. Staff permissions are configurable.

## 12. Dashboard

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/admin/dashboard/summary` | KPI cards |
| `GET` | `/admin/dashboard/revenue-series` | Revenue trend |
| `GET` | `/admin/dashboard/recent-orders` | Recent orders |
| `GET` | `/admin/dashboard/top-products` | Best sellers |
| `GET` | `/admin/dashboard/payment-breakdown` | Payment methods |
| `GET` | `/admin/dashboard/courier-performance` | Delivery metrics |
| `GET` | `/admin/dashboard/cod-summary` | COD pending and settled |

Parameters: `from`, `to`, `timezone` (default `Asia/Kathmandu`), `groupBy` from an allowlist. Metric definitions must be written down: placed value is not revenue, online paid is not delivered sales, COD collected by the courier is not COD remitted to you, and refunds reduce net sales under the chosen accounting convention.

## 13. Admin catalog, options and delivery setup

| Method | Endpoint | Purpose |
|---|---|---|
| `GET`, `POST` | `/admin/products` | List, create |
| `GET`, `PATCH` | `/admin/products/{productId}` | Read, update |
| `POST` | `/admin/products/{productId}/publish` | Publish |
| `POST` | `/admin/products/{productId}/archive` | Archive |
| `POST` | `/admin/products/{productId}/variants` | Create variant with initial stock |
| `PATCH` | `/admin/variants/{variantId}` | Update variant |
| `POST` | `/admin/products/{productId}/images` | Attach an uploaded image |
| `DELETE` | `/admin/images/{imageId}` | Remove image if safe |
| `GET`, `POST` | `/admin/categories` | List, create |
| `PATCH` | `/admin/categories/{categoryId}` | Update, deactivate |
| `GET`, `POST` | `/admin/options/{type}` | List, create option values (`type`: `sizes`, `colors`, `materials`) |
| `PATCH` | `/admin/options/{type}/{code}` | Update, deactivate |
| `GET`, `POST` | `/admin/audiences` | List, create audience segments |
| `GET`, `POST` | `/admin/delivery-zones` | List, create zones |
| `PATCH` | `/admin/delivery-zones/{code}` | Update fee, estimate, serviceability |
| `GET` | `/admin/couriers` | List couriers |
| `PATCH` | `/admin/couriers/{code}` | Activate or deactivate |

Create variant accepts `initialStock`. The variant and its `inventory` row are created in one transaction, with a `purchase_receipt` stock movement when `initialStock > 0`.

Validation: unique slug and SKU, unique option combination including empty options, non-negative prices, `compareAt` at least the base price, valid option references, publish only with at least one active variant and at least one image, and no edits that touch historical order snapshots. Archived options and zones stay referenced by history and are deactivated, never deleted.

### 13.1 Image upload flow

1. `POST /admin/uploads/image-intents` with `{ "contentType": "image/webp", "sizeBytes": 123456 }` validates type and size against an allowlist and returns a signed upload URL and a server-generated `storageKey`.
2. The browser uploads directly to object storage.
3. `POST /admin/products/{productId}/images` with `{ "storageKey", "altText", "variantId?", "isPrimary?" }`. The server confirms the object exists, was issued to this staff member, sniffs the real content type, enforces the size cap, and reads `width` and `height` from the file. A missing or blank `altText` returns `422`.

Never accept external image URLs, and never trust client filenames or client-reported dimensions.

## 14. Admin orders

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/admin/orders` | List and filter |
| `GET` | `/admin/orders/{orderId}` | Full detail |
| `POST` | `/admin/orders/{orderId}/confirm` | Confirm (including COD confirmed by phone) |
| `POST` | `/admin/orders/{orderId}/start-processing` | Begin fulfilment |
| `POST` | `/admin/orders/{orderId}/mark-packed` | Mark packed |
| `POST` | `/admin/orders/{orderId}/ready-for-dispatch` | Mark dispatch-ready |
| `POST` | `/admin/orders/{orderId}/cancel` | Staff cancellation |
| `GET` | `/admin/orders/{orderId}/invoice` | Invoice PDF |
| `GET` | `/admin/orders/{orderId}/packing-slip` | Packing slip PDF |
| `GET` | `/admin/orders/{orderId}/history` | Internal status history |

Filters: `status`, `paymentStatus`, `paymentMethod`, `courierCode`, `from`, `to`, `q` (order number, phone or name, gated by `customers.read`), `page`, `limit`, `sort` from an allowlist.

Every status change is a named command that calls the state machine. There is no endpoint that accepts an arbitrary target status. Cancel requires a `cancellationCode` of `staff` and a reason. Delivered, completed and returned states are reached through shipment events and return handling, not by direct commands. Completion after the return window is done by a scheduled job.

Invoice and packing-slip endpoints enforce permissions, use order snapshots, return `application/pdf`, and follow tax and invoice requirements confirmed with the accountant.

## 15. Admin inventory

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/admin/inventory` | List variant stock |
| `GET` | `/admin/inventory/{variantId}` | Stock detail |
| `POST` | `/admin/inventory/{variantId}/adjustments` | Adjust stock |
| `GET` | `/admin/inventory/{variantId}/movements` | Movement history |
| `GET` | `/admin/inventory/reservations` | Reservations |
| `GET` | `/admin/inventory/reservations/{reservationId}` | Reservation detail |
| `GET` | `/admin/inventory/drift` | Rows from `inventory_reservation_drift` |

Adjustment: `{ "quantityDelta": 10, "movementType": "purchase_receipt", "reason": "New stock received", "reference": "SUPPLIER-REF" }`. Requires `inventory.adjust`, an idempotency key, a nonzero delta and an allowed `movementType` (`purchase_receipt`, `damage`, `loss`, `adjustment`). The adjustment, its stock movement and its audit record commit together, and a negative delta that would push on-hand below reserved is rejected with `409`. There is no endpoint that sets a quantity directly.

## 16. Admin payments, refunds, COD

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/admin/payments` | Search payments |
| `GET` | `/admin/payments/{paymentId}` | Detail |
| `GET` | `/admin/payments/{paymentId}/attempts` | Attempts |
| `POST` | `/admin/payments/{paymentId}/verify` | Re-check status with the provider's lookup |
| `GET` | `/admin/refunds` | Refund list |
| `POST` | `/admin/payments/{paymentId}/refunds` | Create partial or full refund |
| `GET` | `/admin/refunds/{refundId}` | Detail |
| `POST` | `/admin/refunds/{refundId}/complete` | Record completion with a reference |
| `POST` | `/admin/refunds/{refundId}/fail` | Record failure |
| `POST` | `/admin/refunds/{refundId}/cancel` | Cancel a pending refund |
| `POST` | `/admin/refunds/{refundId}/retry` | Retry after review |
| `GET` | `/admin/cod-settlements` | COD settlement list |
| `POST` | `/admin/cod-settlements/{settlementId}/reconcile` | Record remittance |
| `POST` | `/admin/cod-settlements/{settlementId}/dispute` | Mark disputed |

Refund request:

```json
{
  "amountPaisa": 150000,
  "reason": "One item returned",
  "returnRequestId": "return-public-id",
  "payout": { "accountHolder": "Name", "bankName": "Bank", "accountNumber": "0000000000000" }
}
```

Rules:

- Requires `payments.refund` and an idempotency key.
- The server picks the method from the payment: COD uses a bank transfer, online uses the original payment method where the provider supports refunds, otherwise it falls back to a manual transfer with the same completion flow.
- `payout` is required for COD and ignored for online. The server encrypts the account number, stores only that and the last four digits, and returns only the last four digits afterwards. It is purged once the refund completes.
- Over-refund is prevented by the guarded update on `payments.refund_committed_paisa` (document 01, section 7.5). A breach returns `409 REFUND_LIMIT_EXCEEDED`.
- `complete` takes `{ "bankReference": "..." }` or `{ "providerRefundId": "..." }`. A refund is `completed` only after authoritative confirmation. When a refund fails or is cancelled, its amount is subtracted from `refund_committed_paisa` in the same transaction.

COD reconcile takes `{ "receivedAmountPaisa", "courierReference", "note" }`. Couriers usually remit in batches, so one `courierReference` can appear on many settlements.

## 17. Admin shipments and returns

### 17.1 Shipments

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/admin/shipments` | List |
| `POST` | `/admin/orders/{orderId}/shipments` | Create outbound shipment |
| `GET` | `/admin/shipments/{shipmentId}` | Detail |
| `POST` | `/admin/shipments/{shipmentId}/book` | Record booking (manual or API) |
| `POST` | `/admin/shipments/{shipmentId}/handover` | Record physical handover |
| `POST` | `/admin/shipments/{shipmentId}/events` | Record tracking event |
| `POST` | `/admin/shipments/{shipmentId}/delivery-attempts` | Record delivery attempt |
| `POST` | `/admin/shipments/{shipmentId}/cancel` | Cancel before handover |

Create: `{ "courierCode": "pathao", "trackingNumber": "OPTIONAL", "shippingFeePaisa": 10000 }`. The COD amount is never sent by the client. The server derives it from the order's COD payment, and it is `0` for prepaid orders.

Handover must validate the order is `ready_for_dispatch`, payment or COD requirements are met, and an active reservation exists. In one transaction it consumes the reservation, reduces on-hand stock, records a `sale` movement, and marks the order and shipment. It is idempotent.

A delivery attempt with outcome `delivered` sets the shipment and order to delivered, stamps `delivered_at` (which starts the exchange window), marks a COD payment `paid`, and creates the COD settlement row, all in one transaction. The exact transitions are defined in document 02.

### 17.2 Returns and exchanges

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/admin/returns` | List |
| `GET` | `/admin/returns/{returnId}` | Detail |
| `POST` | `/admin/returns/{returnId}/approve` | Approve |
| `POST` | `/admin/returns/{returnId}/reject` | Reject |
| `POST` | `/admin/returns/{returnId}/shipments` | Create return or exchange shipment leg |
| `POST` | `/admin/returns/{returnId}/receive` | Record received items |
| `POST` | `/admin/returns/{returnId}/inspect` | Record inspection outcomes |
| `POST` | `/admin/returns/{returnId}/fulfil-exchange` | Send the replacement variant |
| `POST` | `/admin/returns/{returnId}/create-refund` | Start a refund |

`POST .../shipments` takes `{ "direction": "return" | "exchange", "courierCode", "trackingNumber?", "shippingFeePaisa" }`. Free exchange delivery is an `exchange` shipment whose cost is recorded against the store.

Proposed default for exchange: fulfil the replacement as an `exchange` shipment on the same order, with stock movements `exchange_in` for the returned item and `exchange_out` for the replacement, rather than creating a second order. This matches the tables in document 01. Confirm it in document 02 before implementation. `fulfil-exchange` replaces 0.1's `create-exchange` and does not depend on a separate replacement-order model.

Every command validates return state and quantities. Inspection records `resellable`, `damaged`, `defective` or `unknown` per item, and a guard prevents the same stock movement being created twice.

## 18. Admin customers, coupons, reviews, complaints, staff, reports, settings, audit

### 18.1 Customers

`GET /admin/customers`, `GET /admin/customers/{customerId}`, `GET /admin/customers/{customerId}/orders`. Only staff with `customers.read` see contact and address data, and list responses omit data the list does not need.

### 18.2 Coupons

| Method | Endpoint | Purpose |
|---|---|---|
| `GET`, `POST` | `/admin/coupons` | List, create |
| `GET`, `PATCH` | `/admin/coupons/{couponId}` | Read, update |
| `POST` | `/admin/coupons/{couponId}/deactivate` | Deactivate |

Codes are normalized to upper case. Free-delivery campaigns and stacking need a separate `promotions` design, not extra coupon fields.

### 18.3 Reviews and complaints

`GET /admin/reviews`, `POST /admin/reviews/{reviewId}/publish`, `POST /admin/reviews/{reviewId}/reject`, `GET /admin/complaints`, `GET /admin/complaints/{complaintId}`, `POST /admin/complaints/{complaintId}/resolve`.

### 18.4 Staff and roles

| Method | Endpoint | Purpose |
|---|---|---|
| `GET`, `POST` | `/admin/staff` | List, create staff access |
| `GET`, `PATCH` | `/admin/staff/{userId}` | Detail, update status |
| `PUT` | `/admin/staff/{userId}/roles` | Assign roles |
| `POST` | `/admin/staff/{userId}/mfa/reset` | Reset second factor |
| `GET`, `POST` | `/admin/roles` | List, create custom role |
| `PATCH` | `/admin/roles/{roleCode}` | Update role |
| `PUT` | `/admin/roles/{roleCode}/permissions` | Replace permissions |

Creating staff attaches a role to a phone number. The person enrols their second factor at first sign-in. The last active owner cannot be removed or demoted except through a deliberate ownership transfer. All staff and permission changes are audited. System roles are read-only.

### 18.5 Reports, settings, audit

`GET /admin/reports/{sales|revenue|refunds|inventory|couriers|cod-settlements|products}`, `GET` and `PATCH /admin/settings`, `GET /admin/audit-logs`.

Reports document their date boundaries (half-open), timezone, included statuses and refund treatment. Settings writes accept only known keys with typed values: `reservation_minutes_cod`, `reservation_minutes_online`, `exchange_window_days`, `guest_cart_days`, `max_qty_per_line`, `low_stock_threshold`, plus support contact values. A separate allowlist decides which keys `GET /store/config` may expose.

---

## 19. Pagination, filtering, sorting

Offset pagination to start: `?page=1&limit=20`, default limit 20, maximum 100 (lower for heavy routes). Reject non-integer or negative values. Sort fields are allowlisted, with a unique tie-breaker (for example the ID) so ordering is stable. `total` costs a count query on large tables, so heavy lists such as audit logs and shipment events use cursor pagination (`?cursor=...&limit=...`) and omit `total`.

Date filters use ISO 8601 with timezone and a half-open interval, `from` inclusive and `to` exclusive, to avoid double counting at boundaries.

---

## 20. Idempotency

`Idempotency-Key` is required on `POST /checkout/orders`, `POST /payments/{paymentId}/attempts`, `POST /cart/merge`, refund create, complete and retry, inventory adjustments, shipment booking and handover, return shipment and exchange commands, and other financial or operational commands.

Rules:

1. A missing key returns `400 IDEMPOTENCY_KEY_REQUIRED`. Keys are 16 to 64 characters, and a UUID v4 is recommended.
2. The scope includes the user and the operation, for example `checkout:<user public id>`. One user's key can never collide with another's.
3. The first request writes an `idempotency_records` row with `status = in_progress`, in the same transaction as the business change where possible.
4. Same key and same request fingerprint: return the stored result. If the first request is still running, return `409 REQUEST_IN_PROGRESS`.
5. Same key and a different payload: `409 IDEMPOTENCY_KEY_REUSED`.
6. Records expire after a retention period (suggested 24 hours), and cleanup is a scheduled job.

Provider event deduplication is separate and uses `payment_provider_events`.

---

## 21. Validation and domain errors

Use a runtime schema validator such as Zod at every boundary. Validate in layers: syntax and types, field constraints, resource existence and ownership, permissions, current-state checks, cross-resource rules, and finally database constraints (document 01, section 2.7).

| Code | Status | Meaning |
|---|---|---|
| `MALFORMED_REQUEST` | 400 | Unparseable body or query |
| `IDEMPOTENCY_KEY_REQUIRED` | 400 | Header missing |
| `UNAUTHENTICATED` | 401 | Session required |
| `FORBIDDEN` | 403 | Permission missing |
| `CSRF_FAILED` | 403 | Origin or token check failed |
| `MFA_REQUIRED` | 403 | Staff second factor not completed |
| `RESOURCE_NOT_FOUND` | 404 | Not found, malformed ID, or not visible |
| `INSUFFICIENT_STOCK` | 409 | Not enough stock |
| `PRICE_CHANGED` | 409 | Recalculated total differs from what the customer saw |
| `ORDER_STATE_CONFLICT` | 409 | Order cannot make this transition now |
| `PAYMENT_STATE_CONFLICT` | 409 | Payment operation not valid now |
| `REFUND_LIMIT_EXCEEDED` | 409 | Exceeds refundable balance |
| `REQUEST_IN_PROGRESS` | 409 | Same idempotency key still running |
| `IDEMPOTENCY_KEY_REUSED` | 409 | Same key, different payload |
| `PAYLOAD_TOO_LARGE` | 413 | Body over the cap |
| `VALIDATION_ERROR` | 422 | Invalid field values |
| `OTP_INVALID` | 422 | Wrong, expired, used or locked OTP (deliberately one code) |
| `RETURN_NOT_ELIGIBLE` | 422 | Return or exchange policy not met |
| `PAYMENT_VERIFICATION_FAILED` | 422 | Provider result not valid |
| `RATE_LIMITED` | 429 | Too many requests |
| `INTERNAL_ERROR` | 500 | Unexpected failure |
| `UPSTREAM_PROVIDER_ERROR` | 502 | Provider failure |
| `SERVICE_UNAVAILABLE` | 503 | Temporarily unavailable |

Provider and internal diagnostics go to protected logs, not to responses.

---

## 22. Rate limits and abuse protection

Apply limits to OTP request and verify, session endpoints, search, public complaints, cart mutation, payment initiation, review submission, coupon validation (brute force), and admin sign-in and sensitive operations. Combine phone or account, IP, session and device signals. Do not rely on IP alone. Return `429` with `Retry-After`. Never reveal whether a phone is registered.

The limiter needs a shared store. An in-memory counter does not work across serverless instances or multiple processes. The store (Redis, PostgreSQL, or a platform feature) is an open decision tied to the hosting decision in document 01.

Further abuse controls: repeated payment initiation, guest cart token guessing (tokens are high-entropy and checked by hash), scraping, review spam, excessive address or complaint creation.

---

## 23. Uploads and documents

Uploads use signed intents (section 13.1): restrict MIME type and size, verify actual content, generate keys server-side, strip unnecessary metadata, verify the object before attaching, and run image transformations outside the request path.

PDFs come from immutable order snapshots. Invoices must satisfy Nepal tax and e-commerce requirements after professional review.

---

## 24. API security checklist

- [ ] HTTPS only in production.
- [ ] `__Host-` session cookie, `HttpOnly`, `Secure`, `SameSite=Lax`.
- [ ] Session token hashes in the database.
- [ ] Origin check and CSRF token on every cookie-authenticated mutation, including guest cart.
- [ ] OTP: keyed hash, one failure code, rate limits, SMS caps.
- [ ] Staff second factor enforced on every `/admin` route.
- [ ] Server-side permission check on every admin operation.
- [ ] Ownership check on every customer resource.
- [ ] Only public IDs exposed.
- [ ] Parameterized queries only.
- [ ] Runtime validation on all external input.
- [ ] Totals, delivery fee and COD amount calculated server-side.
- [ ] Provider signature or lookup, raw-body reading, dedupe on every payment event.
- [ ] Idempotency on consequential commands.
- [ ] No secrets, OTPs, tokens or full bank numbers in logs or audit data.
- [ ] Bank account numbers encrypted and purged after completion.
- [ ] Safe errors with request IDs.
- [ ] Upload validation and signed URLs.
- [ ] Audit logs for staff and financial actions.
- [ ] CORS limited to known origins, if used at all.
- [ ] Security headers and a content security policy.
- [ ] Dependency and secret scanning in CI.

---

## 25. OpenAPI and contract testing

OpenAPI 3.1 is the machine-readable contract. A starter file, `openapi.yaml`, accompanies this document and defines the shared components (`Money`, `Error`, `PaginationMeta`, the idempotency header, the cookie and CSRF schemes) and a first set of paths: auth, catalog listing, cart, checkout quote, place order and payment attempts. It was validated against the OpenAPI 3.1 schema. It is a starting point, not a complete contract.

Process:

1. Keep one source of truth for each request and response shape. Either generate OpenAPI from the Zod schemas or generate Zod from OpenAPI, but do not hand-maintain both.
2. Add the remaining paths as each module is built.
3. Document error codes, auth requirements and idempotency headers on every operation.
4. Generate TypeScript types from the contract for the frontend where practical.
5. Run contract tests that fail when a route's response stops matching its schema.
6. Keep provider callback schemas in provider adapter specifications based on official documentation.

---

## 26. Testing

### 26.1 Unit

Validation schemas, permission policies, price, discount and tax calculation (both tax modes), pagination and filter allowlists, idempotency fingerprinting, CSRF origin matching.

### 26.2 Integration (real PostgreSQL)

Checkout with the reservation race (two requests for the last unit, one succeeds), reservation expiry against COD confirmation, cancellation against handover, duplicate payment callbacks, concurrent refunds, return quantity limits, staff permission changes, customer ownership, loading the schema DDL into an empty database.

### 26.3 Per-endpoint cases

Valid request, missing or invalid authentication, missing permission, missing MFA (admin), invalid body, query or path, not found, another customer's resource, wrong state, repeated idempotent request, missing idempotency key, provider failure, safe response shape and status.

### 26.4 Security tests

- Customer A cannot read or change Customer B's address, cart, order, return or notification.
- Staff without `payments.refund` cannot issue refunds.
- A client cannot alter price, delivery fee or COD amount (including by supplying a zone or amount in a request).
- A stale `expectedGrandTotalPaisa` produces `PRICE_CHANGED` and creates no order.
- A guest cannot gain ownership by guessing a cart ID.
- A forged provider callback cannot mark a payment paid, and a replayed one changes nothing.
- A modified body fails signature verification because the raw body is used.
- The admin API cannot reach a state by submitting an arbitrary status.
- A staff session without a completed second factor gets `MFA_REQUIRED` on every admin route.
- An upload cannot attach an object issued to someone else, and cannot attach an image without alt text.
- A request from an untrusted `Origin`, or with a missing or wrong CSRF token, is rejected.
- OTP failures are indistinguishable between wrong, expired and used codes.
- Two concurrent requests with the same idempotency key create one order.

---

## 27. Implementation sequencing

1. Shared foundations: errors, IDs, money, validation, logging, permissions, session, CSRF, idempotency, rate limiting.
2. Auth, MFA for staff, user and address APIs.
3. Catalog, delivery, store config and admin catalog APIs.
4. Inventory and cart.
5. Checkout and orders.
6. Payment adapters, return and webhook routes.
7. Shipments and couriers.
8. Returns, exchanges and refunds.
9. Notifications, reviews and complaints.
10. Staff, reports, settings and audit.

Build and test domain services before wiring each frontend screen to them.

---

## 28. Open decisions

| Decision | Current direction | Status |
|---|---|---|
| API host | Same Next.js origin | Open |
| OpenAPI source | Starter file provided, one source of truth to choose | Proposed |
| SMS provider | Adapter interface, none selected | Open |
| eSewa and Khalti flows | Follow current official documentation, including whether webhooks exist and whether refund APIs exist | Open |
| Staff second factor method | Authenticator app or passkey | Open |
| Rate limit store | Shared store required | Open, tied to hosting |
| Worker hosting | See document 01, section 11 | Open |
| Cookie lifetimes | Session and guest cart | Open |
| Refund approval | Whether large refunds need a second person (threshold setting) | Open |
| Switching payment method after order | Not supported at launch | Proposed |
| Exchange fulfilment | Shipment leg on the same order, no replacement order | Proposed, confirm in 02 |
| `popular` sort definition | Needs a written definition | Open |
| Search for Nepali text | Product names and search in Devanagari | Open |
| Product content language | English only, or Nepali and English | Open |
| Customer data export and deletion endpoints | Required by policy, not yet specified | Open |
| Tax and price breakdown | Accountant-approved | Open |
| File storage | Signed upload to S3-compatible storage | Open |
| Invoice numbering and fields | Local accounting rules | Open |
| Pagination | Offset, cursor for large feeds | Proposed |

---

## 29. Approval checklist

- [ ] Conventions, base path and ID rules are clear and match document 01.
- [ ] Session, CSRF and staff second-factor rules are sufficient.
- [ ] Guest cart identity is secure and CSRF-protected.
- [ ] Public endpoints expose only safe data.
- [ ] No client input can change price, delivery fee or COD amount.
- [ ] Checkout is idempotent, transactional and returns `PRICE_CHANGED` on mismatch.
- [ ] Customer endpoints enforce ownership.
- [ ] Payment return and webhook routes cannot be forged or replayed.
- [ ] Admin routes require MFA and explicit permissions.
- [ ] State changes are named commands.
- [ ] Refund, inventory and return endpoints are idempotent and race-safe.
- [ ] Handover, delivery, return and COD settlement commands are explicit.
- [ ] Upload, PDF, report, settings and audit endpoints are covered.
- [ ] Errors, pagination and rate limits are consistent, with a mapped status per code.
- [ ] Open provider, tax and exchange decisions are visible.

## 30. Approval status

**Status: Draft v0.2. Not approved for implementation.**

Review endpoint coverage, permissions and conventions. Check state names and exchange handling against document 02. Add provider-specific payment schemas only after reading the current official eSewa and Khalti documentation. Then proceed to **04 Frontend Page Structure and Admin Dashboard Modules**.

---

## Appendix A. Changes from version 0.1

| # | Change | Reason |
|---|---|---|
| 1 | Removed `deliveryZoneId` from quote and place-order requests. The zone is derived from the address. | A client-chosen zone lets a customer pick the cheapest fee, contradicting the doc's own rule that clients cannot change totals. |
| 2 | Added `expectedGrandTotalPaisa` and the `PRICE_CHANGED` error. | A quote can go stale. The customer must never pay a total they did not see. |
| 3 | Place-order response now includes `payment.id`, `reservationExpiresAt` and `nextAction` values for both COD and online. | 0.1 gave the client no payment ID to start an online attempt, and no hold timer. |
| 4 | Cart lines addressed by `variantId`, not `itemId`. | `cart_items` has no public ID in document 01, and one line per variant is enforced. |
| 5 | Order lines, payment attempts and coupons now have public IDs (added to document 01 as change 29). Roles, zones, couriers and options are addressed by `code`. | 0.1 used path IDs for tables that had no public ID, against its own opaque-ID rule. |
| 6 | Review list path uses `{slug}`, not `{productId}`. | Every other catalog route uses the slug. |
| 7 | Removed client-supplied `returnUrl` from payment attempts. Server builds it. | Removes open-redirect risk instead of allowlisting it. |
| 8 | Split provider routes into a browser `return` route and a `webhook` route, with an explicit verify-then-redirect flow and raw-body rule. | 0.1 had only webhook-style routes, but payment results usually come back through the browser first. Signature checks fail if the body is re-serialized. |
| 9 | `/admin/payments/{id}/reconcile` replaced by `/verify`. Added refund `complete`, `fail`, `cancel`, and COD settlement `dispute`. | 0.1 had no way to finish a manual bank-transfer refund. |
| 10 | Refund request takes an encrypted `payout` block for COD. | Document 01 added `refund_payout_details`, and COD refunds need bank details. |
| 11 | Removed `codAmountPaisa` from shipment creation. The server derives it. | An admin-entered COD amount could disagree with the order. |
| 12 | Added return and exchange shipment legs (`/admin/returns/{id}/shipments`) and `fulfil-exchange`. | Document 01 now models these legs. 0.1's `create-exchange` depended on an undecided replacement-order model. |
| 13 | Added staff second factor: `MFA_REQUIRED`, `/auth/mfa/*`, staff MFA reset. | Phone OTP alone must not open the admin panel. Matches document 01. |
| 14 | CSRF made concrete: Origin check plus `X-CSRF-Token`, `GET /auth/csrf`, and guest cart included. `__Host-` cookie names. | 0.1 said "an appropriate strategy". |
| 15 | OTP verify creates the account when needed. All OTP failures return `OTP_INVALID`. | Avoids revealing registered numbers, and removes an oracle. |
| 16 | Added public `/delivery/zones` and `/store/config`. | The storefront shows delivery window, fee and phone from data, per the visual direction. |
| 17 | Product cards and detail now include `compareAtPrice`, `priceRange`, image `width` and `height`, and a defined `low_stock` rule. | Visible discounts, layout-shift prevention and honest stock cues. 0.1 had none of these. |
| 18 | Added admin endpoints for options, audiences, delivery zones and couriers, and `initialStock` on variant creation. | 0.1 had no way to manage fees or option values, and a variant would have had no inventory row. |
| 19 | Error codes mapped to one HTTP status each. Added `PRICE_CHANGED`, `REQUEST_IN_PROGRESS`, `IDEMPOTENCY_KEY_REQUIRED`, `CSRF_FAILED`, `MFA_REQUIRED`, `OTP_INVALID`, `MALFORMED_REQUEST`, `PAYLOAD_TOO_LARGE`, `INTERNAL_ERROR`, `SERVICE_UNAVAILABLE`. | 0.1 listed codes without statuses, and some documented behaviours had no code. |
| 20 | Idempotency aligned with document 01: key format, user scoping, `in_progress` handling, retention. | 0.1 left these unspecified. |
| 21 | Added caching rules, `X-Request-Id`, `Retry-After`, cursor pagination for large feeds, shared rate-limit store, malformed-UUID handling. | Missing operational details. |
| 22 | `confirm-cod` takes no body. | The `{ "confirmation": true }` body carried no information. |
| 23 | Inventory adjustments take a `movementType`, and a drift endpoint was added. | Adjustments must map to ledger types, and drift needs to be visible to staff. |
| 24 | Added `openapi.yaml` starter and expanded security and concurrency tests. | 0.1 required OpenAPI without providing a starting point, and its tests missed the new risks. |
| 25 | Dependency line now names the documents, not file names. | 0.1 referenced files that do not match the actual document titles. |