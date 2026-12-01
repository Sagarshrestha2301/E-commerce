# 03 --- Backend API Specification

**Project:** Single-brand fashion e-commerce platform for Nepal\
**Document status:** Draft for review --- Version 0.1\
**Depends on:** `01-database-design.md`,
`02-business-state-machines.md`\
**API style:** REST over HTTPS, JSON\
**Base path:** `/api/v1`\
**Backend runtime:** Next.js Route Handlers with modular TypeScript
services\
**API documentation format:** OpenAPI 3.1 (to be generated/maintained as
implementation proceeds)

------------------------------------------------------------------------

## 1. Purpose and scope

This document defines the API contract for the customer storefront,
customer account, admin dashboard, payment providers and operational
workflows.

It specifies: - API conventions and resource identifiers. -
Authentication, sessions, authorization and CSRF protection. -
Request/response envelopes and error format. - Pagination, filtering,
sorting and idempotency. - Public catalog and search endpoints. -
Guest/authenticated cart and wishlist endpoints. - OTP authentication
and account endpoints. - Checkout, order and payment endpoints. -
eSewa/Khalti callback/verification endpoints. - Inventory, products,
staff, shipment, return and refund admin endpoints. - Notifications,
complaints, reviews, reports and settings. - Validation, security,
logging and testing requirements.

This is a contract-level specification. Exact request schemas and
provider-specific payloads must be formalized in OpenAPI and validated
against current provider documentation before implementation.

## 2. API architecture

### 2.1 Request flow

``` mermaid
flowchart TD
    A[Storefront / Admin UI] --> B[Next.js Route Handler]
    B --> C[Authentication and CSRF]
    C --> D[Request validation]
    D --> E[Authorization / permission check]
    E --> F[Domain service]
    F --> G[Prisma / PostgreSQL]
    F --> H[Outbox / Background job]
    H --> I[Provider adapter / worker]
    I --> J[eSewa / Khalti / SMS / Courier]
```

Route handlers should remain thin: 1. Parse and validate request. 2.
Authenticate the session if required. 3. Enforce permission and resource
ownership. 4. Call a domain service. 5. Map domain result/errors to HTTP
response. 6. Return a stable response contract.

Business rules belong in services, not React components or route-handler
conditionals.

### 2.2 Modular backend boundaries

Recommended TypeScript modules: - `auth` - `users` - `catalog` -
`cart` - `wishlist` - `checkout` - `orders` - `payments` - `inventory` -
`shipments` - `returns` - `refunds` - `promotions` - `reviews` -
`complaints` - `notifications` - `staff` - `reports` - `settings` -
`audit` - `shared` (validation, errors, money, IDs, logging,
idempotency, permissions)

Each module owns its domain services and validation schemas.
Cross-module operations use explicit service interfaces rather than
direct route-to-route HTTP calls.

------------------------------------------------------------------------

## 3. Global API conventions

### 3.1 Base URL and versioning

All application endpoints use:

`/api/v1`

Example production URL:

`https://store.example/api/v1/catalog/products`

The hostname is illustrative and is not a confirmed project domain.

Breaking API contract changes require a new version or an explicitly
managed compatibility strategy. Additive optional response fields are
generally non-breaking.

### 3.2 Content type

Requests and responses use:

`Content-Type: application/json`

Exceptions: - Image/file uploads may use signed object-storage upload
URLs or multipart endpoints. - Provider callbacks must follow the
provider's documented content type and signature scheme. - PDF document
endpoints return `application/pdf`.

### 3.3 Naming

-   JSON fields: `camelCase`.
-   Resource paths: lowercase plural nouns.
-   Path IDs: opaque public IDs (UUID or another non-guessable
    identifier), not internal database identity values.
-   Timestamps: ISO 8601 with timezone, preferably UTC.
-   Money: integer paisa plus currency code.
-   Booleans: JSON booleans.
-   Empty collections: `[]`, not `null`, where the field is a
    collection.

Example money object:

``` json
{
  "amountPaisa": 150000,
  "currency": "NPR",
  "formatted": "NPR 1,500.00"
}
```

`formatted` is presentation convenience only. Calculations use
`amountPaisa`.

### 3.4 Success response

For a resource response:

``` json
{
  "data": {
    "id": "opaque-public-id",
    "status": "active"
  }
}
```

For a collection:

``` json
{
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 0,
    "totalPages": 0
  }
}
```

For a successful command with no response body, use `204 No Content`.

### 3.5 Error response

All application errors use:

``` json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request could not be processed.",
    "details": [
      {
        "field": "quantity",
        "code": "MIN_VALUE",
        "message": "Quantity must be at least 1."
      }
    ],
    "requestId": "request-correlation-id"
  }
}
```

Do not expose SQL errors, stack traces, secrets, internal file paths or
provider credentials.

### 3.6 HTTP status conventions

  -----------------------------------------------------------------------
  Status                              Use
  ----------------------------------- -----------------------------------
  `200`                               Successful read or command with
                                      response

  `201`                               Resource created

  `202`                               Accepted for asynchronous
                                      processing

  `204`                               Successful operation with no body

  `400`                               Malformed request or invalid query
                                      syntax

  `401`                               Missing/invalid authentication

  `403`                               Authenticated but not authorized

  `404`                               Resource does not exist or is not
                                      visible to caller

  `409`                               State conflict, duplicate operation
                                      or insufficient stock

  `422`                               Valid JSON but business/field
                                      validation failed

  `429`                               Rate limit exceeded

  `500`                               Unexpected internal failure

  `502`/`503`                         Upstream provider unavailable or
                                      gateway failure where appropriate
  -----------------------------------------------------------------------

Use `404` rather than revealing another customer's private resource
exists. Use `409` for current-state conflicts such as insufficient stock
or an order already handed to the courier.

------------------------------------------------------------------------

## 4. Authentication and session security

### 4.1 Authentication model

-   Phone OTP authentication.
-   SMS provider sends OTP.
-   Successful verification creates an authenticated session.
-   Session token is stored in a Secure, HttpOnly cookie.
-   Database stores only a hash of the session token.
-   Login is required for checkout, order history, wishlist and customer
    account operations.
-   Guests may browse catalog and manage a guest cart.

### 4.2 Cookie requirements

Recommended session cookie: - `HttpOnly` - `Secure` in production -
`SameSite=Lax` unless a documented cross-site flow requires another
setting - `Path=/` - No broad `Domain` attribute unless subdomain
sharing is required - Appropriate expiry/max-age

Rotate sessions after authentication and privilege changes. Revoke the
current session on logout, account deactivation or suspected compromise.

### 4.3 CSRF

Because browser authentication uses cookies, protect state-changing
requests: - Use an appropriate CSRF token/origin validation strategy. -
Validate `Origin`/`Referer` against allowed application origins where
appropriate. - Do not treat `SameSite` as the only CSRF defense. -
Require CSRF protection for authenticated state-changing operations.

Provider callbacks are not browser-session requests; authenticate them
using provider-specific signatures/tokens and strict request validation.

### 4.4 OTP endpoints

  ---------------------------------------------------------------------------
  Method            Endpoint              Auth              Purpose
  ----------------- --------------------- ----------------- -----------------
  `POST`            `/auth/otp/request`   Public            Request an OTP

  `POST`            `/auth/otp/verify`    Public            Verify OTP and
                                                            create session

  `POST`            `/auth/logout`        Customer/staff    Revoke current
                                                            session

  `GET`             `/auth/session`       Customer/staff    Return current
                                                            session/user
                                                            summary
  ---------------------------------------------------------------------------

Request OTP:

``` json
{
  "phone": "+97798XXXXXXXX",
  "purpose": "login"
}
```

Response:

``` json
{
  "data": {
    "challengeId": "opaque-challenge-id",
    "expiresAt": "2026-12-01T05:00:00Z",
    "resendAvailableAt": "2026-12-01T04:59:30Z"
  }
}
```

Verify OTP:

``` json
{
  "challengeId": "opaque-challenge-id",
  "code": "123456"
}
```

Response includes the authenticated user summary; session cookie is set
through `Set-Cookie` and the token is not returned in JSON.

Security requirements: - Rate limit by phone, IP/device signals and
challenge. - Limit attempts and resend frequency. - Store OTP hash
only. - Short expiry and one-time use. - Avoid revealing whether a phone
number already has an account. - Do not log OTP values. - SMS provider
failures must not create a valid challenge that was never sent.

Exact rate thresholds are configuration decisions and should be tuned
using abuse monitoring.

------------------------------------------------------------------------

## 5. Public catalog endpoints

These endpoints are available without login.

  Method   Endpoint                     Purpose
  -------- ---------------------------- -------------------------
  `GET`    `/catalog/products`          List active products
  `GET`    `/catalog/products/{slug}`   Product detail
  `GET`    `/catalog/categories`        Category tree/list
  `GET`    `/catalog/audiences`         Audience segments
  `GET`    `/catalog/filters`           Available filter values
  `GET`    `/catalog/search`            Search catalog

### 5.1 Product listing query

Example:

`GET /catalog/products?category=tops&audience=women&size=M&color=black&material=cotton&minPrice=100000&maxPrice=500000&sort=newest&page=1&limit=24`

Supported query parameters: - `category` - `audience` - `size` -
`color` - `material` - `minPrice` and `maxPrice` in paisa - `inStock` -
`sort`: `newest`, `price_asc`, `price_desc`, `popular` - `page` -
`limit`

The API must: - Return only active/published products. - Validate sort
fields against an allowlist. - Enforce a maximum page size (recommended
100). - Avoid exposing physical inventory counts. - Return purchasable
variant availability in a safe form. - Apply filters to actual variant
availability, not merely product option labels.

### 5.2 Product detail response example

``` json
{
  "data": {
    "id": "product-public-id",
    "slug": "linen-shirt",
    "name": "Linen Shirt",
    "description": "Product description.",
    "audiences": ["Women", "Unisex"],
    "categories": [
      { "id": "category-id", "name": "Tops", "slug": "tops" }
    ],
    "price": {
      "amountPaisa": 350000,
      "currency": "NPR"
    },
    "images": [
      {
        "url": "https://cdn.example/image-placeholder.webp",
        "altText": "Front view of linen shirt",
        "sortOrder": 1
      }
    ],
    "details": {
      "fabric": "Linen blend",
      "fit": "Relaxed",
      "careInstructions": "Follow garment label.",
      "measurements": "See size guide.",
      "manufacturer": null,
      "countryOfOrigin": null,
      "warranty": null
    },
    "variants": [
      {
        "id": "variant-public-id",
        "sku": "LINEN-SHIRT-BLK-M",
        "options": {
          "size": "M",
          "color": "Black",
          "material": "Linen blend"
        },
        "price": {
          "amountPaisa": 350000,
          "currency": "NPR"
        },
        "availability": "in_stock"
      }
    ]
  }
}
```

The example URL and product data are illustrative only. Do not expose
storage credentials or internal storage keys in public responses.

### 5.3 Search

`GET /catalog/search?q=linen&page=1&limit=24`

Requirements: - Minimum/maximum query length. - Escape/parameterize
search input. - Do not allow arbitrary SQL sort or filter expressions. -
Return the same safe product-card shape as listing. - Add search
analytics only if privacy and retention are defined.

------------------------------------------------------------------------

## 6. Cart and wishlist endpoints

### 6.1 Cart

  Method     Endpoint                 Auth             Purpose
  ---------- ------------------------ ---------------- ------------------------------
  `GET`      `/cart`                  Guest/customer   Read current cart
  `POST`     `/cart/items`            Guest/customer   Add variant
  `PATCH`    `/cart/items/{itemId}`   Guest/customer   Change quantity
  `DELETE`   `/cart/items/{itemId}`   Guest/customer   Remove item
  `DELETE`   `/cart/items`            Guest/customer   Clear cart
  `POST`     `/cart/merge`            Customer         Merge guest cart after login

Guest cart identity is established by the secure guest-cart cookie, not
by a client-supplied cart ID. Authenticated cart identity is derived
from the session user.

Add item request:

``` json
{
  "variantId": "variant-public-id",
  "quantity": 2
}
```

Update quantity request:

``` json
{
  "quantity": 3
}
```

Cart response includes: - Product and selected variant display
details. - Current indicative unit price. - Quantity. - Availability
warning. - Cart subtotal estimate. - Currency.

Cart totals are estimates. Checkout recalculates all values on the
server.

### 6.2 Cart merge

`POST /cart/merge`

-   Requires authenticated session and guest-cart cookie.
-   Merge by variant.
-   Revalidate active product/variant and quantity limits.
-   Apply a documented conflict rule when combined quantities exceed
    availability or per-order limits.
-   Execute transactionally.
-   Rotate/clear guest token after successful merge.
-   Idempotent behavior required.

### 6.3 Wishlist

  Method     Endpoint                        Auth       Purpose
  ---------- ------------------------------- ---------- ------------------------------
  `GET`      `/wishlist`                     Customer   List saved variants/products
  `POST`     `/wishlist/items`               Customer   Add variant
  `DELETE`   `/wishlist/items/{variantId}`   Customer   Remove variant

Wishlist is customer-specific. Every request must enforce ownership.

------------------------------------------------------------------------

## 7. Customer profile and address endpoints

  -------------------------------------------------------------------------------------------------
  Method            Endpoint                                    Auth              Purpose
  ----------------- ------------------------------------------- ----------------- -----------------
  `GET`             `/users/me`                                 Customer          Read profile

  `PATCH`           `/users/me`                                 Customer          Update editable
                                                                                  profile fields

  `POST`            `/users/me/deactivation`                    Customer          Request account
                                                                                  deactivation

  `GET`             `/users/me/addresses`                       Customer          List addresses

  `POST`            `/users/me/addresses`                       Customer          Create address

  `GET`             `/users/me/addresses/{addressId}`           Customer          Read owned
                                                                                  address

  `PATCH`           `/users/me/addresses/{addressId}`           Customer          Update owned
                                                                                  address

  `DELETE`          `/users/me/addresses/{addressId}`           Customer          Delete owned
                                                                                  address

  `POST`            `/users/me/addresses/{addressId}/default`   Customer          Set default
                                                                                  address
  -------------------------------------------------------------------------------------------------

Address fields: - `recipientName` - `phone` - `province` - `district` -
`municipality` - `wardNumber` - `streetAddress` - `landmark` -
`deliveryNotes` - `label`

Validate phone and required address fields. Do not assume every Nepal
address fits a rigid postal-code format.

Profile deactivation must revoke sessions and prevent further login.
Retention/anonymization of order and financial records must follow the
approved legal/accounting policy; deactivation must not delete required
financial history.

------------------------------------------------------------------------

## 8. Checkout and order endpoints

### 8.1 Checkout quote

  -------------------------------------------------------------------------
  Method            Endpoint            Auth              Purpose
  ----------------- ------------------- ----------------- -----------------
  `POST`            `/checkout/quote`   Customer          Calculate current
                                                          checkout quote

  -------------------------------------------------------------------------

Request:

``` json
{
  "addressId": "address-public-id",
  "deliveryZoneId": "delivery-zone-public-id",
  "couponCode": "OPTIONAL-CODE",
  "paymentMethod": "esewa"
}
```

Response:

``` json
{
  "data": {
    "currency": "NPR",
    "items": [
      {
        "variantId": "variant-public-id",
        "quantity": 2,
        "unitPricePaisa": 350000,
        "lineTotalPaisa": 700000
      }
    ],
    "subtotalPaisa": 700000,
    "discountPaisa": 0,
    "deliveryFeePaisa": 10000,
    "taxPaisa": 0,
    "grandTotalPaisa": 710000,
    "expiresAt": "2026-12-01T05:05:00Z"
  }
}
```

All amounts are illustrative. The tax fields and formula must match the
final accountant-approved pricing model. A quote is temporary and must
be recalculated at order creation.

### 8.2 Place order

  --------------------------------------------------------------------------
  Method            Endpoint             Auth              Purpose
  ----------------- -------------------- ----------------- -----------------
  `POST`            `/checkout/orders`   Customer          Create order and
                                                           reserve stock

  --------------------------------------------------------------------------

Required header:

`Idempotency-Key: <high-entropy-client-generated-key>`

Request:

``` json
{
  "addressId": "address-public-id",
  "deliveryZoneId": "delivery-zone-public-id",
  "couponCode": "OPTIONAL-CODE",
  "paymentMethod": "cod",
  "customerNote": "Optional delivery note."
}
```

The server must: 1. Load current cart. 2. Validate user/address
ownership. 3. Recalculate price, discount, tax and delivery fee. 4.
Validate variant activity and quantity. 5. Reserve all inventory
atomically. 6. Create order and immutable snapshots. 7. Create payment
record. 8. For COD, create a customer confirmation request. 9. Persist
idempotency result. 10. Return the order summary.

Response:

``` json
{
  "data": {
    "orderId": "order-public-id",
    "orderNumber": "ORD-EXAMPLE",
    "status": "pending",
    "payment": {
      "method": "cod",
      "status": "pending"
    },
    "grandTotal": {
      "amountPaisa": 710000,
      "currency": "NPR"
    },
    "nextAction": "confirm_cod"
  }
}
```

The example order number is illustrative, not a committed format.

### 8.3 Orders

  ---------------------------------------------------------------------------------------
  Method            Endpoint                          Auth              Purpose
  ----------------- --------------------------------- ----------------- -----------------
  `GET`             `/orders`                         Customer          List own orders

  `GET`             `/orders/{orderId}`               Customer          Read own order

  `POST`            `/orders/{orderId}/cancel`        Customer          Request
                                                                        cancellation if
                                                                        eligible

  `POST`            `/orders/{orderId}/confirm-cod`   Customer          Confirm COD order

  `GET`             `/orders/{orderId}/tracking`      Customer          Read safe
                                                                        tracking timeline
  ---------------------------------------------------------------------------------------

Customer order response should include: - Order number and
customer-facing status. - Item snapshots and quantities. -
Price/discount/delivery/tax totals. - Delivery address snapshot. -
Payment method and safe payment status. - Shipment tracking events
suitable for customers. - Return/exchange eligibility and current
request status.

Never return another user's order. Use `404` for inaccessible order IDs.

### 8.4 Cancellation

`POST /orders/{orderId}/cancel`

Request:

``` json
{
  "reason": "Changed my mind"
}
```

Server validates cancellation is still allowed before courier handover.
If a payment was captured, create a refund workflow. The response
reports cancellation and refund status separately.

### 8.5 COD confirmation

`POST /orders/{orderId}/confirm-cod`

Request:

``` json
{
  "confirmation": true
}
```

The server validates the order is COD, still awaiting confirmation, and
has not expired. Confirmation and expiry must be serialized so only one
wins.

------------------------------------------------------------------------

## 9. Payment endpoints

### 9.1 Customer payment endpoints

  ----------------------------------------------------------------------------------------
  Method            Endpoint                           Auth              Purpose
  ----------------- ---------------------------------- ----------------- -----------------
  `POST`            `/payments/{paymentId}/attempts`   Customer          Start a new
                                                                         online payment
                                                                         attempt

  `GET`             `/payments/{paymentId}`            Customer          Read own payment
                                                                         status

  `GET`             `/payments/attempts/{attemptId}`   Customer          Read own attempt
                                                                         status
  ----------------------------------------------------------------------------------------

Payment attempt request:

``` json
{
  "returnUrl": "https://store.example/checkout/payment-result"
}
```

The return URL must be allowlisted or generated by the server. Do not
allow arbitrary open redirects.

Response may include a provider checkout URL or provider-specific safe
initiation data. Never expose secret signing keys or credentials.

### 9.2 Provider callbacks and verification

  -------------------------------------------------------------------------------------
  Method            Endpoint                      Auth                Purpose
  ----------------- ----------------------------- ------------------- -----------------
  `POST`            `/payments/webhooks/esewa`    Provider            Receive eSewa
                                                  verification        event/callback if
                                                                      applicable

  `POST`            `/payments/webhooks/khalti`   Provider            Receive Khalti
                                                  verification        event/callback if
                                                                      applicable

  `GET`/`POST`      Provider-specific             Provider-specific   Verify
                    verification route                                transaction where
                                                                      required by
                                                                      provider
  -------------------------------------------------------------------------------------

The exact method, route, payload and verification flow must be confirmed
from current official provider documentation. These endpoint names are
internal proposed routes, not claims about provider callback
requirements.

Webhook processing: - Validate signature/token or perform provider
server-to-server lookup as documented. - Store provider event with
unique event/transaction key. - Validate order reference, amount and
currency. - Lock payment/attempt rows. - Apply one valid transition. -
Record duplicate/late/mismatched events for reconciliation. - Return the
response required by the provider.

Do not trust the browser return page to set payment state.

### 9.3 Payment status mapping

The customer UI should receive normalized internal states: - `pending` -
`paid` - `failed` - `expired` - `partially_refunded` - `refunded`

Do not leak provider-specific internal error messages. Provide a safe
user-facing message and a support reference.

------------------------------------------------------------------------

## 10. Customer returns, reviews, notifications and complaints

### 10.1 Returns and exchanges

  ------------------------------------------------------------------------------------
  Method            Endpoint                       Auth              Purpose
  ----------------- ------------------------------ ----------------- -----------------
  `GET`             `/returns`                     Customer          List own
                                                                     return/exchange
                                                                     requests

  `POST`            `/orders/{orderId}/returns`    Customer          Create
                                                                     return/exchange
                                                                     request

  `GET`             `/returns/{returnId}`          Customer          Read own request

  `POST`            `/returns/{returnId}/cancel`   Customer          Cancel request if
                                                                     allowed
  ------------------------------------------------------------------------------------

Request:

``` json
{
  "type": "size_exchange",
  "items": [
    {
      "orderItemId": "order-item-public-id",
      "quantity": 1,
      "requestedVariantId": "replacement-variant-public-id"
    }
  ],
  "reason": "The size is too small."
}
```

The replacement variant field is required for exchange requests and
omitted for a refund/return request unless the final policy requires it.

Server validates: - Ownership. - Delivered state. - Three-day voluntary
exchange window, subject to legal exceptions. - Remaining eligible
quantity. - Product/variant and replacement stock rules. -
Duplicate/open request policy.

### 10.2 Reviews

  -------------------------------------------------------------------------------------------------
  Method            Endpoint                                  Auth              Purpose
  ----------------- ----------------------------------------- ----------------- -------------------
  `GET`             `/catalog/products/{productId}/reviews`   Public            List published
                                                                                reviews

  `POST`            `/reviews`                                Customer          Submit
                                                                                verified-purchase
                                                                                review

  `PATCH`           `/reviews/{reviewId}`                     Customer          Edit own review
                                                                                subject to policy
  -------------------------------------------------------------------------------------------------

Request:

``` json
{
  "orderItemId": "order-item-public-id",
  "rating": 5,
  "title": "Great fit",
  "body": "The fabric and fit were as described."
}
```

Server verifies the order item belongs to the user and meets the
verified-purchase eligibility rule. Review moderation status is not
user-controlled.

### 10.3 Notifications

  ----------------------------------------------------------------------------------------------
  Method            Endpoint                                 Auth              Purpose
  ----------------- ---------------------------------------- ----------------- -----------------
  `GET`             `/notifications`                         Customer          List own
                                                                               notifications

  `POST`            `/notifications/{notificationId}/read`   Customer          Mark one as read

  `POST`            `/notifications/read-all`                Customer          Mark all as read
  ----------------------------------------------------------------------------------------------

### 10.4 Complaints

  -----------------------------------------------------------------------------------
  Method            Endpoint                      Auth              Purpose
  ----------------- ----------------------------- ----------------- -----------------
  `POST`            `/complaints`                 Public/customer   Submit complaint

  `GET`             `/complaints/{complaintId}`   Customer          Read own
                                                                    complaint if
                                                                    associated
  -----------------------------------------------------------------------------------

Request:

``` json
{
  "orderNumber": "ORD-EXAMPLE",
  "contactPhone": "+97798XXXXXXXX",
  "subject": "Delivery issue",
  "message": "Please contact me about the delivery."
}
```

Add abuse controls, rate limits and validation. Do not expose complaint
details to unrelated customers.

------------------------------------------------------------------------

# Part B --- Admin API

## 11. Admin authorization

Every admin route requires: 1. Valid authenticated session. 2. Active
user. 3. Staff/owner role as appropriate. 4. Explicit permission check
for the operation. 5. Resource-level validation and audit record.

Hiding a button in the UI is not authorization.

Suggested permissions:

  Permission                              Scope
  --------------------------------------- ----------------------------
  `dashboard.read`                        Admin dashboard
  `products.read` / `products.write`      Catalog management
  `categories.manage`                     Categories and audience
  `inventory.read` / `inventory.adjust`   Stock
  `orders.read` / `orders.manage`         Order operations
  `payments.read`                         Payment records
  `payments.refund`                       Refund initiation/approval
  `shipments.read` / `shipments.manage`   Courier and tracking
  `returns.read` / `returns.manage`       Returns/exchanges
  `customers.read` / `customers.manage`   Customer support
  `promotions.manage`                     Coupons and campaigns
  `reviews.manage`                        Review moderation
  `complaints.manage`                     Complaints
  `staff.manage`                          Staff and role assignment
  `reports.read`                          Reports
  `settings.manage`                       Store settings
  `audit.read`                            Audit history

The owner role receives all required permissions by seed/configuration.
Staff permissions are configurable.

## 12. Admin dashboard endpoints

  Method   Endpoint                                 Purpose
  -------- ---------------------------------------- -----------------------------
  `GET`    `/admin/dashboard/summary`               KPI cards
  `GET`    `/admin/dashboard/revenue-series`        Revenue trend
  `GET`    `/admin/dashboard/recent-orders`         Recent orders
  `GET`    `/admin/dashboard/top-products`          Best sellers
  `GET`    `/admin/dashboard/payment-breakdown`     Payment methods
  `GET`    `/admin/dashboard/courier-performance`   Delivery metrics
  `GET`    `/admin/dashboard/cod-summary`           COD pending/settled summary

Dashboard query parameters: - `from` - `to` - `timezone` - Optional
`groupBy` from allowlisted values

Define report metric semantics carefully: - Placed order value is not
necessarily recognized revenue. - Online paid value differs from
delivered sales. - COD customer collection differs from courier
remittance. - Refunds reduce net sales according to the chosen
accounting convention.

## 13. Admin product and category endpoints

  ----------------------------------------------------------------------------------------
  Method                  Endpoint                                 Purpose
  ----------------------- ---------------------------------------- -----------------------
  `GET`                   `/admin/products`                        List products

  `POST`                  `/admin/products`                        Create product

  `GET`                   `/admin/products/{productId}`            Read product

  `PATCH`                 `/admin/products/{productId}`            Update product

  `POST`                  `/admin/products/{productId}/publish`    Publish product

  `POST`                  `/admin/products/{productId}/archive`    Archive product

  `POST`                  `/admin/products/{productId}/variants`   Create variant

  `PATCH`                 `/admin/variants/{variantId}`            Update variant

  `POST`                  `/admin/products/{productId}/images`     Attach image metadata

  `DELETE`                `/admin/images/{imageId}`                Remove image if safe

  `GET`                   `/admin/categories`                      List categories

  `POST`                  `/admin/categories`                      Create category

  `PATCH`                 `/admin/categories/{categoryId}`         Update category
  ----------------------------------------------------------------------------------------

Product creation and variant creation must validate: - Unique
slug/SKU. - Unique product option combination, including nullable
dimensions. - Nonnegative prices. - Valid option references. - Image
storage ownership. - Product publish requirements. - No destructive
changes to historical order snapshots.

### 13.1 Image upload flow

Preferred: 1. `POST /admin/uploads/image-intents` requests a signed
upload URL. 2. Server validates MIME type, maximum size and allowed
image formats. 3. Browser uploads directly to object storage. 4.
`POST /admin/products/{productId}/images` attaches the verified storage
key and metadata.

Do not accept arbitrary external image URLs as trusted storage objects.
Validate object ownership and ensure the uploaded object is actually
present before attaching it.

------------------------------------------------------------------------

## 14. Admin order endpoints

  ----------------------------------------------------------------------------------------------
  Method                  Endpoint                                       Purpose
  ----------------------- ---------------------------------------------- -----------------------
  `GET`                   `/admin/orders`                                List/filter orders

  `GET`                   `/admin/orders/{orderId}`                      Full order detail

  `POST`                  `/admin/orders/{orderId}/confirm`              Confirm eligible order

  `POST`                  `/admin/orders/{orderId}/start-processing`     Begin fulfillment

  `POST`                  `/admin/orders/{orderId}/mark-packed`          Mark packed

  `POST`                  `/admin/orders/{orderId}/ready-for-dispatch`   Mark dispatch-ready

  `POST`                  `/admin/orders/{orderId}/cancel`               Staff cancellation

  `GET`                   `/admin/orders/{orderId}/invoice`              Generate/download
                                                                         invoice PDF

  `GET`                   `/admin/orders/{orderId}/packing-slip`         Generate/download
                                                                         packing slip PDF

  `GET`                   `/admin/orders/{orderId}/history`              Read internal history
  ----------------------------------------------------------------------------------------------

Order list filters: - `status` - `paymentStatus` - `paymentMethod` -
`courierId` - `from`, `to` - `q` (order number, phone or customer search
with permission) - `page`, `limit` - `sort` allowlist

Every state command calls the state-machine domain service. Do not
expose a generic endpoint that accepts any target status.

Invoice and packing-slip endpoints must: - Enforce staff permissions. -
Use immutable order snapshots. - Return `application/pdf`. - Follow
applicable tax/invoice requirements after accountant/legal review. -
Record document generation/access if required by audit policy.

------------------------------------------------------------------------

## 15. Admin inventory endpoints

  -------------------------------------------------------------------------------------------------
  Method                  Endpoint                                          Purpose
  ----------------------- ------------------------------------------------- -----------------------
  `GET`                   `/admin/inventory`                                List variant stock

  `GET`                   `/admin/inventory/{variantId}`                    Stock detail

  `POST`                  `/admin/inventory/{variantId}/adjustments`        Adjust stock

  `GET`                   `/admin/inventory/{variantId}/movements`          Stock movement history

  `GET`                   `/admin/inventory/reservations`                   Reservation list

  `GET`                   `/admin/inventory/reservations/{reservationId}`   Reservation detail
  -------------------------------------------------------------------------------------------------

Adjustment request:

``` json
{
  "quantityDelta": 10,
  "reason": "New stock received",
  "reference": "SUPPLIER-DELIVERY-REF"
}
```

Required: - `inventory.adjust` permission. - Idempotency key. - Nonzero
quantity delta. - Server-side validation that the adjustment will not
violate stock constraints. - Stock movement and audit record in the same
transaction.

Never expose a generic `PATCH inventory.quantity` operation.

------------------------------------------------------------------------

## 16. Admin payment, refund and COD endpoints

  ---------------------------------------------------------------------------------------------------
  Method                  Endpoint                                            Purpose
  ----------------------- --------------------------------------------------- -----------------------
  `GET`                   `/admin/payments`                                   Search payments

  `GET`                   `/admin/payments/{paymentId}`                       Payment detail

  `GET`                   `/admin/payments/{paymentId}/attempts`              Attempts

  `POST`                  `/admin/payments/{paymentId}/reconcile`             Trigger/review
                                                                              reconciliation

  `GET`                   `/admin/refunds`                                    Refund list

  `POST`                  `/admin/payments/{paymentId}/refunds`               Create partial/full
                                                                              refund

  `GET`                   `/admin/refunds/{refundId}`                         Refund detail

  `POST`                  `/admin/refunds/{refundId}/retry`                   Retry failed refund
                                                                              after review

  `GET`                   `/admin/cod-settlements`                            COD settlement list

  `POST`                  `/admin/cod-settlements/{settlementId}/reconcile`   Reconcile courier
                                                                              remittance
  ---------------------------------------------------------------------------------------------------

Refund request:

``` json
{
  "amountPaisa": 150000,
  "reason": "One item returned",
  "returnRequestId": "return-public-id"
}
```

Requirements: - `payments.refund` permission. - Idempotency key. - Lock
payment and calculate remaining refundable amount. - Reject
over-refund. - Use original payment method where supported. - For COD,
use bank-transfer workflow and store transfer reference. - Refund state
only becomes completed after authoritative success confirmation.

------------------------------------------------------------------------

## 17. Admin shipment and return endpoints

### 17.1 Shipments

  ---------------------------------------------------------------------------------------------------
  Method                  Endpoint                                            Purpose
  ----------------------- --------------------------------------------------- -----------------------
  `GET`                   `/admin/shipments`                                  List shipments

  `POST`                  `/admin/orders/{orderId}/shipments`                 Assign courier/create
                                                                              shipment

  `GET`                   `/admin/shipments/{shipmentId}`                     Shipment detail

  `POST`                  `/admin/shipments/{shipmentId}/book`                Record manual/API
                                                                              booking

  `POST`                  `/admin/shipments/{shipmentId}/handover`            Record physical courier
                                                                              handover

  `POST`                  `/admin/shipments/{shipmentId}/events`              Record tracking event

  `POST`                  `/admin/shipments/{shipmentId}/delivery-attempts`   Record delivery attempt
  ---------------------------------------------------------------------------------------------------

Shipment create request:

``` json
{
  "courierId": "courier-public-id",
  "trackingNumber": "OPTIONAL-TRACKING-REF",
  "shippingFeePaisa": 10000,
  "codAmountPaisa": 710000
}
```

Handover command: - Must validate order is `ready_for_dispatch`. - Must
validate payment/COD requirements. - Must validate active reservation. -
Must atomically consume reservation, reduce on-hand stock, record stock
movement and mark order/shipment handover. - Must be idempotent.

### 17.2 Returns and exchanges

  ---------------------------------------------------------------------------------------------
  Method                  Endpoint                                      Purpose
  ----------------------- --------------------------------------------- -----------------------
  `GET`                   `/admin/returns`                              List requests

  `GET`                   `/admin/returns/{returnId}`                   Detail

  `POST`                  `/admin/returns/{returnId}/approve`           Approve

  `POST`                  `/admin/returns/{returnId}/reject`            Reject

  `POST`                  `/admin/returns/{returnId}/receive`           Record received items

  `POST`                  `/admin/returns/{returnId}/inspect`           Record inspection
                                                                        outcome

  `POST`                  `/admin/returns/{returnId}/create-exchange`   Create linked
                                                                        replacement fulfillment

  `POST`                  `/admin/returns/{returnId}/create-refund`     Create refund
  ---------------------------------------------------------------------------------------------

Every command validates current return state and item quantities.
Inspection must record resellable/damaged/defective/unknown outcomes and
prevent duplicate stock movements.

The `/create-exchange` endpoint depends on finalizing the linked
replacement-order model before implementation.

------------------------------------------------------------------------

## 18. Admin customer, promotion, review and support endpoints

### 18.1 Customers

  ----------------------------------------------------------------------------------------
  Method                  Endpoint                                 Purpose
  ----------------------- ---------------------------------------- -----------------------
  `GET`                   `/admin/customers`                       Search customers

  `GET`                   `/admin/customers/{customerId}`          Customer detail

  `GET`                   `/admin/customers/{customerId}/orders`   Customer order history
  ----------------------------------------------------------------------------------------

Only authorized staff may access customer contact/address data. Avoid
exposing unnecessary personal data in broad list responses.

### 18.2 Promotions and coupons

  Method    Endpoint                                 Purpose
  --------- ---------------------------------------- ---------------
  `GET`     `/admin/coupons`                         List coupons
  `POST`    `/admin/coupons`                         Create coupon
  `GET`     `/admin/coupons/{couponId}`              Detail
  `PATCH`   `/admin/coupons/{couponId}`              Update
  `POST`    `/admin/coupons/{couponId}/deactivate`   Deactivate

Separate free-delivery campaigns may require `/admin/promotions`
endpoints and explicit promotion eligibility rules. Do not assume every
campaign is a coupon code.

### 18.3 Reviews and complaints

  Method   Endpoint                                    Purpose
  -------- ------------------------------------------- ------------------
  `GET`    `/admin/reviews`                            Moderation queue
  `POST`   `/admin/reviews/{reviewId}/publish`         Publish
  `POST`   `/admin/reviews/{reviewId}/reject`          Reject
  `GET`    `/admin/complaints`                         Complaint queue
  `GET`    `/admin/complaints/{complaintId}`           Complaint detail
  `POST`   `/admin/complaints/{complaintId}/resolve`   Resolve

### 18.4 Staff and roles

  -------------------------------------------------------------------------------------
  Method                  Endpoint                              Purpose
  ----------------------- ------------------------------------- -----------------------
  `GET`                   `/admin/staff`                        List staff

  `POST`                  `/admin/staff`                        Invite/create staff
                                                                access

  `GET`                   `/admin/staff/{userId}`               Staff detail

  `PATCH`                 `/admin/staff/{userId}`               Update staff
                                                                profile/status

  `PUT`                   `/admin/staff/{userId}/roles`         Assign roles

  `GET`                   `/admin/roles`                        List roles

  `POST`                  `/admin/roles`                        Create custom role

  `PATCH`                 `/admin/roles/{roleId}`               Update role

  `PUT`                   `/admin/roles/{roleId}/permissions`   Replace role
                                                                permissions
  -------------------------------------------------------------------------------------

Prevent an owner from accidentally removing the final active owner
unless a deliberate ownership-transfer process is completed. Audit all
staff/permission changes.

### 18.5 Reports, settings and audit

  Method    Endpoint                           Purpose
  --------- ---------------------------------- ------------------------------
  `GET`     `/admin/reports/sales`             Sales report
  `GET`     `/admin/reports/revenue`           Revenue report
  `GET`     `/admin/reports/refunds`           Refund report
  `GET`     `/admin/reports/inventory`         Inventory report
  `GET`     `/admin/reports/couriers`          Courier report
  `GET`     `/admin/reports/cod-settlements`   COD settlement report
  `GET`     `/admin/reports/products`          Product performance
  `GET`     `/admin/settings`                  Read settings
  `PATCH`   `/admin/settings`                  Update settings
  `GET`     `/admin/audit-logs`                Read staff/system audit logs

Reports must have documented date boundaries, timezone, status inclusion
and refund treatment. Settings writes must validate known keys and types
rather than accepting arbitrary configuration.

------------------------------------------------------------------------

## 19. Pagination, filtering and sorting

### 19.1 Offset pagination

Initial standard:

`?page=1&limit=20`

Response:

``` json
{
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 245,
    "totalPages": 13
  }
}
```

Rules: - Default page: 1. - Default limit: 20. - Maximum limit: 100
unless a route has a smaller cap. - Reject negative/non-integer
values. - Sort fields are allowlisted. - Always use a deterministic
tie-breaker (e.g. ID) to prevent unstable ordering.

Cursor pagination may be introduced for large/high-churn event feeds and
audit logs.

### 19.2 Date filtering

Use ISO 8601 timestamps with explicit timezone: - `from` - `to`

Define whether `to` is inclusive or exclusive. Recommended: half-open
interval `[from, to)` to avoid boundary overlap.

------------------------------------------------------------------------

## 20. Idempotency requirements

Require `Idempotency-Key` for: - `POST /checkout/orders` - Online
payment attempt creation - Refund creation and retry where duplicate
initiation is unsafe - Inventory adjustment - Courier booking/handover
commands - Exchange fulfillment creation - Other financially or
operationally consequential commands

Server behavior: 1. Scope key by user/service and operation. 2. Store
request fingerprint. 3. If same key and same request fingerprint
repeats, return original result. 4. If same key is reused with a
different payload, return `409 IDEMPOTENCY_KEY_REUSED`. 5. Persist
resource/result association. 6. Apply a retention period and cleanup
policy. 7. Ensure database transaction includes the idempotency record
and business mutation where possible.

Provider event uniqueness is separate from client idempotency keys.

------------------------------------------------------------------------

## 21. Validation and domain errors

Use a runtime schema validator such as Zod at every external boundary.

Validation layers: 1. Syntax/type validation. 2. Field constraints
(length, range, format). 3. Resource existence and ownership. 4.
Permission checks. 5. Current-state transition checks. 6. Cross-resource
business invariants. 7. Transactional database constraints.

Recommended domain error codes:

  Code                            Meaning
  ------------------------------- --------------------------------------------
  `VALIDATION_ERROR`              Invalid input
  `UNAUTHENTICATED`               Session required
  `FORBIDDEN`                     Permission missing
  `RESOURCE_NOT_FOUND`            Resource not visible/found
  `INSUFFICIENT_STOCK`            Requested stock unavailable
  `ORDER_STATE_CONFLICT`          Order cannot transition from current state
  `PAYMENT_STATE_CONFLICT`        Payment operation not valid now
  `PAYMENT_VERIFICATION_FAILED`   Provider result not valid
  `REFUND_LIMIT_EXCEEDED`         Refund exceeds refundable balance
  `RETURN_NOT_ELIGIBLE`           Return/exchange policy not satisfied
  `IDEMPOTENCY_KEY_REUSED`        Key reused with different payload
  `RATE_LIMITED`                  Request rate exceeded
  `UPSTREAM_PROVIDER_ERROR`       Provider unavailable/failure

Error messages must be safe for customers. Detailed internal/provider
diagnostics belong in protected logs.

------------------------------------------------------------------------

## 22. Rate limits and abuse protection

Apply rate limits to: - OTP request and verification. - Login/session
endpoints. - Search endpoints. - Public complaints. - Cart mutation. -
Payment initiation. - Review submission. - Admin login and sensitive
operations.

Use a combination of account/phone, IP, session and device signals as
appropriate. Avoid relying on IP alone. Return `429` with a safe retry
hint. Do not reveal whether a phone number is registered.

Use additional abuse controls for: - Repeated payment initiation. -
Coupon brute force. - Guest cart token guessing. - Automated product
scraping. - Review spam. - Excessive address/complaint creation.

------------------------------------------------------------------------

## 23. File upload and document APIs

### 23.1 Image upload

Use signed upload intents to object storage: - Restrict MIME types and
file size. - Verify extension and actual content. - Generate storage
keys server-side. - Do not trust user-provided filenames. - Strip
unnecessary metadata where appropriate. - Validate uploaded object
before attaching it to product. - Use image processing/CDN
transformations outside the core checkout request.

### 23.2 PDF documents

Admin invoice/packing-slip endpoints return PDFs. Generate documents
from immutable order snapshots. Ensure invoices satisfy applicable Nepal
tax and e-commerce requirements after professional review.

------------------------------------------------------------------------

## 24. API security checklist

-   [ ] HTTPS only in production.
-   [ ] Secure HttpOnly session cookies.
-   [ ] Session token hashes stored in DB.
-   [ ] CSRF protection on cookie-authenticated mutations.
-   [ ] OTP rate limits and one-time challenge verification.
-   [ ] Server-side RBAC for every admin operation.
-   [ ] Resource ownership checks for every customer resource.
-   [ ] No internal numeric IDs exposed unnecessarily.
-   [ ] Parameterized database access.
-   [ ] Zod/runtime validation for all external input.
-   [ ] Server-calculated checkout totals.
-   [ ] Provider signature/server verification for payment events.
-   [ ] Idempotency for consequential commands.
-   [ ] No secret/OTP/session token logging.
-   [ ] Safe error responses.
-   [ ] Upload validation and signed storage URLs.
-   [ ] Audit logs for staff and financial actions.
-   [ ] CORS restricted to known origins if cross-origin access is used.
-   [ ] Security headers and appropriate content security policy.
-   [ ] Dependency and secret scanning in CI.

------------------------------------------------------------------------

## 25. OpenAPI and contract testing

Use OpenAPI 3.1 as the machine-readable contract.

Recommended implementation process: 1. Define reusable schemas for
`Money`, `ErrorResponse`, `PaginationMeta`, IDs and timestamps. 2.
Define request/response schemas for each endpoint. 3. Add authentication
and permission requirements. 4. Document error codes and idempotency
headers. 5. Generate or validate TypeScript types from the contract
where practical. 6. Run contract tests to ensure route responses match
the documented schemas. 7. Keep provider callback schemas in separate
provider adapter specifications based on official documentation.

Do not hand-maintain multiple conflicting sources of truth for the same
request/response shape.

------------------------------------------------------------------------

## 26. API testing strategy

### 26.1 Unit tests

-   Validation schemas.
-   Permission policies.
-   State transition authorization.
-   Price/discount/tax calculation.
-   Pagination and filter allowlists.
-   Idempotency fingerprint logic.

### 26.2 Integration tests

Use a real PostgreSQL test database for: - Checkout and inventory
transaction. - Reservation expiry. - Cancellation/handover races. -
Payment callback idempotency. - Refund concurrency. - Return quantity
validation. - Staff permission changes. - Customer resource ownership.

### 26.3 API tests

For each endpoint, cover: - Valid request. - Missing/invalid
authentication. - Missing permission. - Invalid body/query/path. -
Resource not found. - Resource owned by another customer. - Invalid
current state. - Duplicate/idempotent request. - Provider failure where
applicable. - Safe response shape and HTTP status.

### 26.4 Critical security tests

-   Customer A cannot read/update Customer B's address, cart, order,
    return or notification.
-   Staff without `payments.refund` cannot issue refunds.
-   Client cannot submit a different product price or delivery fee to
    change checkout total.
-   Guest cannot turn a guessed cart ID into cart ownership.
-   Forged provider callback cannot mark payment paid.
-   Duplicate callback cannot duplicate financial transition.
-   Admin API cannot bypass order state machine by submitting arbitrary
    status.
-   Upload endpoint cannot attach an object belonging to another
    user/store.
-   CSRF request from an untrusted origin is rejected.

------------------------------------------------------------------------

## 27. Implementation sequencing

Implement API modules in dependency order:

1.  Shared foundations: errors, IDs, money, validation, logging,
    permissions, session and idempotency.
2.  Auth and user/address APIs.
3.  Catalog and admin product APIs.
4.  Inventory and cart APIs.
5.  Checkout and order APIs.
6.  Payment adapters and callbacks.
7.  Shipment/courier APIs.
8.  Returns, exchanges and refunds.
9.  Notifications, reviews and complaints.
10. Staff, reports, settings and audit endpoints.

Build and test domain services before wiring every frontend screen to
them.

------------------------------------------------------------------------

## 28. Open decisions

  -----------------------------------------------------------------------
  Decision                Current direction       Status
  ----------------------- ----------------------- -----------------------
  API host/domain         Same Next.js            Open
                          application origin      
                          preferred               

  API schema source       OpenAPI 3.1             Proposed

  OTP SMS provider        Adapter interface;      Open
                          provider not selected   

  eSewa                   Must follow current     Open
  callback/verification   official docs           

  Khalti                  Must follow current     Open
  callback/verification   official docs           

  Guest cart cookie       Secure cookie; exact    Open
  name/expiry             policy to decide        

  Rate limits             Configurable, tune from Open
                          abuse/security review   

  Pagination              Offset initially;       Proposed
                          cursor for high-volume  
                          feeds if needed         

  File storage            Signed upload to        Open
                          S3-compatible storage   

  Tax/price breakdown     Accountant-approved     Open
                          calculation             

  Exchange replacement    Depends on linked       Open
  API                     replacement-order model 

  Invoice                 Must satisfy local      Open
  numbering/fields        accounting requirements 
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 29. Approval checklist

-   [ ] REST conventions and base path are clear.
-   [ ] Authentication/session and CSRF requirements are sufficient.
-   [ ] Guest cart identity is secure.
-   [ ] Public catalog endpoints expose only safe data.
-   [ ] Checkout totals are server-calculated.
-   [ ] Checkout is idempotent and transactionally reserves stock.
-   [ ] Customer endpoints enforce ownership.
-   [ ] Payment callbacks cannot be forged or replayed.
-   [ ] Admin endpoints use explicit permissions.
-   [ ] State changes are domain commands, not arbitrary status updates.
-   [ ] Refund and inventory endpoints are idempotent and
    concurrency-safe.
-   [ ] Courier handover and return inspection have explicit commands.
-   [ ] PDF, upload, report and audit endpoints are covered.
-   [ ] Error format, pagination, filtering and rate limiting are
    consistent.
-   [ ] Open provider/tax/exchange decisions are visible.

## 30. Approval status

**Status: Draft --- not approved for implementation yet.**

Review endpoint coverage, permissions and request/response conventions.
Provider-specific payment schemas must be added only after checking
current official eSewa/Khalti integration documentation. Once approved,
proceed to **04 --- Frontend Page Structure and Admin Dashboard
Modules**.
