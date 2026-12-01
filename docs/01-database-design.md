# 01 --- Database ERD and PostgreSQL Schema

**Project:** Single-brand fashion e-commerce platform for Nepal\
**Document status:** Draft for review --- Version 0.1\
**Database:** PostgreSQL 16+\
**Application architecture:** Next.js App Router, TypeScript, modular
monolith\
**ORM direction:** Prisma is the proposed ORM; this SQL is the
relational source-of-truth design and may be translated into Prisma
models after approval.

------------------------------------------------------------------------

## 1. Purpose and scope

This document defines the first implementation-oriented database design
for the store. It covers:

-   Customer identity, phone OTP authentication, addresses and staff
    access control.
-   Product catalog, audience segments, categories, product options,
    variants and images.
-   Guest and authenticated carts, wishlists and saved addresses.
-   Variant-level stock, reservations, stock movements and expiry.
-   Orders, immutable order-line/address snapshots and order history.
-   eSewa, Khalti and COD payment records, attempts, provider events and
    partial/full refunds.
-   Courier shipments and delivery events.
-   Returns, size exchanges, reviews, coupons/promotions and customer
    complaints.
-   Notifications, audit logs, configuration and reporting support.

The schema is designed for a **single brand** and a **modular
monolith**. It does not introduce microservice-oriented database
boundaries.

### 1.1 Confirmed business rules represented here

1.  Customers may browse and add products to a cart without logging in;
    login is required at checkout.
2.  A product can have multiple variants. A variant is a particular
    size/colour/material combination.
3.  Inventory is tracked independently per variant.
4.  Stock is reserved when an order is created during checkout.
5.  Unconfirmed COD orders expire after a configurable period and
    release their reservations.
6.  Online unpaid orders also have a configurable reservation expiry.
7.  COD, eSewa and Khalti are supported at launch.
8.  Full and partial refunds are supported.
9.  COD refunds are paid by bank transfer; online refunds go to the
    original payment method where the provider supports it.
10. Admin selects Pathao or Nepal Can Move and initially books courier
    service manually.
11. Customer cancellation is allowed until courier handover.
12. Voluntary size exchange is available for three days after delivery,
    with free exchange delivery to the customer. This is a store policy
    and must not reduce any mandatory consumer rights.
13. Reviews are limited to verified purchasers.
14. Customers can maintain multiple delivery addresses.
15. Daily database backups and staff activity audit logs are required.

### 1.2 Important assumptions to review

-   Money is stored as integer **paisa**, not floating point.
    `NPR 1,500.00` is stored as `150000`.
-   Currency is stored explicitly even though the initial store currency
    is NPR.
-   Product base price is stored on the product; a variant may
    optionally override it. No wholesale/retail pricing tiers are
    assumed.
-   A guest cart is identified by a high-entropy browser token. Only a
    cryptographic hash of that token is stored in the database.
-   Order lines and delivery/billing addresses are snapshots. Later
    product or customer-address edits must not rewrite historical
    orders.
-   Product and variant records are archived rather than hard-deleted
    after they have been used in orders.
-   The schema allows multiple product images, even though the first
    content workflow may upload only one image per product.
-   Tax rates and invoice fields are configurable. A Nepal accountant
    should confirm the exact tax/invoice treatment before production.

------------------------------------------------------------------------

## 2. Design principles

### 2.1 Relational integrity

Use foreign keys for relationships, unique constraints for business
identifiers, check constraints for valid quantities and amounts, and
transactions for multi-record business operations.

### 2.2 Separate concepts that change independently

Do not collapse the following into one status field:

-   Order status
-   Payment status
-   Shipment/delivery status
-   Inventory reservation status
-   Return status
-   Refund status

For example, an order may be confirmed while its online payment is still
pending, or delivered while a partial refund is being processed.

### 2.3 Historical snapshots

At order creation, copy the relevant product name, SKU, selected
options, unit price, discount, tax, quantity, and delivery address into
order snapshot tables. Historical invoices must remain accurate even if
the catalog or customer's address changes later.

### 2.4 Concurrency and stock safety

A checkout must reserve stock atomically. The application must not
calculate availability in one request and later write a reservation
without protecting against concurrent checkouts.

Use a database transaction and a row lock or an atomic conditional
update against the inventory row. Reject checkout if the update cannot
reserve the requested quantity.

### 2.5 Money and time

-   Money: `BIGINT` integer paisa, with a currency code.
-   Time: `TIMESTAMPTZ`, stored and compared as UTC instants.
-   API timestamps: ISO 8601 with timezone.
-   Phone numbers: normalize to E.164 where possible; retain a display
    form only if needed.

### 2.6 Deletion and retention

Prefer `is_active`, `archived_at`, `deleted_at` or status transitions
over hard deletion for products, customers, staff and financial records.
Define retention and anonymization rules with legal/accounting advice
before launch.

------------------------------------------------------------------------

## 3. High-level ERD

The following Mermaid ERD shows the main entities and relationships. It
is a domain-level view; the SQL sections below define the columns and
constraints more precisely.

``` mermaid
erDiagram
    USERS ||--o{ USER_ADDRESSES : owns
    USERS ||--o{ OTP_CHALLENGES : requests
    USERS ||--o{ USER_SESSIONS : has
    USERS ||--o{ CARTS : owns
    USERS ||--o{ WISHLIST_ITEMS : saves
    USERS ||--o{ ORDERS : places
    USERS ||--o{ REVIEWS : writes

    ROLES ||--o{ USER_ROLES : assigned
    USERS ||--o{ USER_ROLES : receives
    ROLES ||--o{ ROLE_PERMISSIONS : grants
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : included

    PRODUCTS ||--o{ PRODUCT_VARIANTS : has
    PRODUCTS }o--o{ CATEGORIES : categorized
    PRODUCTS }o--o{ AUDIENCE_SEGMENTS : targets
    PRODUCTS ||--o{ PRODUCT_IMAGES : displays
    PRODUCT_VARIANTS }o--o| SIZE_OPTIONS : size
    PRODUCT_VARIANTS }o--o| COLOR_OPTIONS : colour
    PRODUCT_VARIANTS }o--o| MATERIAL_OPTIONS : material

    PRODUCT_VARIANTS ||--|| INVENTORY : stocked_as
    PRODUCT_VARIANTS ||--o{ STOCK_MOVEMENTS : changes
    PRODUCT_VARIANTS ||--o{ STOCK_RESERVATIONS : reserved
    ORDERS ||--o{ STOCK_RESERVATIONS : reserves

    CARTS ||--o{ CART_ITEMS : contains
    PRODUCT_VARIANTS ||--o{ CART_ITEMS : selected
    WISHLISTS ||--o{ WISHLIST_ITEMS : contains
    PRODUCT_VARIANTS ||--o{ WISHLIST_ITEMS : saved

    ORDERS ||--|{ ORDER_ITEMS : contains
    ORDERS ||--|| ORDER_ADDRESSES : snapshots
    ORDERS ||--o{ ORDER_STATUS_HISTORY : records
    ORDERS ||--o{ PAYMENTS : payable_by
    PAYMENTS ||--o{ PAYMENT_ATTEMPTS : attempts
    PAYMENTS ||--o{ REFUNDS : refunded_by
    PAYMENTS ||--o{ PAYMENT_PROVIDER_EVENTS : receives

    ORDERS ||--o{ SHIPMENTS : ships
    COURIERS ||--o{ SHIPMENTS : handles
    SHIPMENTS ||--o{ SHIPMENT_EVENTS : records
    SHIPMENTS ||--o{ DELIVERY_ATTEMPTS : attempts

    ORDERS ||--o{ RETURN_REQUESTS : may_have
    RETURN_REQUESTS ||--|{ RETURN_ITEMS : includes
    ORDER_ITEMS ||--o{ RETURN_ITEMS : refers_to
    RETURN_REQUESTS ||--o{ REFUNDS : may_trigger

    PRODUCTS ||--o{ REVIEWS : reviewed
    ORDER_ITEMS ||--o{ REVIEWS : verifies
    COUPONS ||--o{ COUPON_REDEMPTIONS : redeemed
    USERS ||--o{ COUPON_REDEMPTIONS : redeems

    USERS ||--o{ NOTIFICATIONS : receives
    USERS ||--o{ AUDIT_LOGS : performs
```

**ERD note:** A cart may belong to a user or to a guest token, but not
both as its primary owner at the same time. The SQL enforces exactly one
owner form.

------------------------------------------------------------------------

## 4. Domain model and relationship notes

### 4.1 Identity and access

-   `users`: customer and staff identities. A user can be a customer,
    staff member, owner, or more than one of these through roles.
-   `otp_challenges`: hashed OTP challenge data, expiry, attempt count
    and consumption state. Never store a plaintext OTP.
-   `user_sessions`: hashed session token, expiry, revocation and
    last-use metadata.
-   `user_addresses`: multiple addresses per user.
-   `roles`, `permissions`, `user_roles`, `role_permissions`:
    configurable role-based access control. Owner/staff distinctions are
    permission assignments, not hard-coded route assumptions.

### 4.2 Catalog

-   `products`: editorial/product-level information and base price.
-   `categories`: hierarchical product categories.
-   `audience_segments`: configurable labels such as Men, Women and
    Unisex.
-   `product_variants`: purchasable SKU with optional size, colour and
    material.
-   `size_options`, `color_options`, `material_options`: reusable option
    values.
-   `product_categories`, `product_audiences`: many-to-many
    relationships.
-   `product_images`: multiple images, ordering, alt text and optional
    variant association.

A product can exist before all variants are configured. A published
product should have at least one active, purchasable variant; enforce
this in the application/service layer or with a controlled publishing
transaction.

### 4.3 Shopping

-   `carts` and `cart_items`: guest and authenticated shopping carts.
-   `wishlists` and `wishlist_items`: customer saved items.
-   Cart prices are not authoritative. Checkout always reloads current
    product/variant prices and validates stock.

### 4.4 Inventory

-   `inventory`: one row per variant, containing physical on-hand and
    currently reserved quantities.
-   `stock_reservations`: order-linked quantities with expiry and
    lifecycle state.
-   `stock_movements`: immutable ledger of receipts, sales, returns,
    damage, corrections and reservation-related stock changes.

Invariant:

`available_qty = on_hand_qty - reserved_qty`

`on_hand_qty >= 0`, `reserved_qty >= 0`, and
`reserved_qty <= on_hand_qty`.

Reservation does not reduce physical `on_hand_qty`; dispatch/sale
reduces on-hand stock, while reservation release reduces reserved
quantity.

### 4.5 Orders and payments

-   `orders`: order-level totals and independent order status.
-   `order_items`: immutable purchase snapshots.
-   `order_addresses`: delivery and optional billing address snapshots.
-   `order_status_history`: append-only transition history.
-   `payments`: payment obligation/method and aggregate payment status.
-   `payment_attempts`: each attempt to pay using an online provider.
-   `payment_provider_events`: idempotently stored provider
    callback/webhook events.
-   `refunds`: partial or full refund records.

Do not assume one order always has one payment attempt. A customer may
retry an online payment. The order should have a clearly defined
active/accepted payment record and the system must prevent multiple
successful captures from being treated as one valid payment.

### 4.6 Delivery and after-sales

-   `couriers`: Pathao, Nepal Can Move and future providers.
-   `shipments`: courier assignment, tracking number and shipment
    status.
-   `shipment_events`: append-only tracking/event history.
-   `delivery_attempts`: failed or successful delivery attempts.
-   `return_requests` and `return_items`: customer request, review,
    inspection and outcome.
-   Refunds link to the originating payment and may also reference a
    return request.
-   Exchange fulfillment should be traceable. The initial schema records
    the return/exchange request; the detailed exchange-order workflow
    must be finalized in the state-machine document.

### 4.7 Promotions, reviews and support

-   `coupons`, `coupon_redemptions`: coupon definition and
    per-customer/order use.
-   `reviews`: verified-purchase review linked to the order item.
-   `complaints`: website-submitted customer complaints.
-   `notifications`: in-app notification records.
-   `audit_logs`: staff/admin action audit trail.

------------------------------------------------------------------------

## 5. PostgreSQL schema --- baseline DDL

This is a proposed baseline, not a migration to run blindly in
production. Review the document first; then generate versioned
migrations and Prisma models. The schema uses UUID public identifiers
for externally exposed resources and `BIGINT` internal identities where
convenient.

### 5.1 Extensions and common conventions

``` sql
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Use BIGINT integer paisa for all monetary values.
-- Keep currency explicit, e.g. 'NPR'.
-- Use TIMESTAMPTZ for instants.
```

### 5.2 Users, OTP, sessions and addresses

``` sql
CREATE TABLE users (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    public_id           UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    phone_e164          VARCHAR(20) NOT NULL UNIQUE,
    display_name        VARCHAR(120),
    email               VARCHAR(255),
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    deactivated_at      TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT users_phone_nonempty CHECK (length(phone_e164) >= 8)
);

CREATE UNIQUE INDEX users_email_unique_ci
    ON users (lower(email))
    WHERE email IS NOT NULL;

CREATE TABLE otp_challenges (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    public_id           UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    phone_e164          VARCHAR(20) NOT NULL,
    purpose             VARCHAR(30) NOT NULL
                        CHECK (purpose IN ('login', 'account_recovery', 'phone_change')),
    code_hash           TEXT NOT NULL,
    expires_at          TIMESTAMPTZ NOT NULL,
    consumed_at         TIMESTAMPTZ,
    failed_attempts     INTEGER NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0),
    max_attempts        INTEGER NOT NULL DEFAULT 5 CHECK (max_attempts > 0),
    requested_ip_hash   TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX otp_challenges_phone_created_idx
    ON otp_challenges (phone_e164, created_at DESC);

CREATE TABLE user_sessions (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    public_id           UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    user_id             BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash          TEXT NOT NULL UNIQUE,
    user_agent          TEXT,
    ip_hash             TEXT,
    expires_at          TIMESTAMPTZ NOT NULL,
    last_seen_at        TIMESTAMPTZ,
    revoked_at          TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX user_sessions_user_active_idx
    ON user_sessions (user_id, expires_at)
    WHERE revoked_at IS NULL;

CREATE TABLE user_addresses (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    public_id           UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    user_id             BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    label               VARCHAR(50),
    recipient_name      VARCHAR(120) NOT NULL,
    phone_e164          VARCHAR(20) NOT NULL,
    province            VARCHAR(100) NOT NULL,
    district            VARCHAR(100) NOT NULL,
    municipality        VARCHAR(120) NOT NULL,
    ward_number         VARCHAR(20),
    street_address      VARCHAR(255) NOT NULL,
    landmark            VARCHAR(255),
    delivery_notes      TEXT,
    is_default          BOOLEAN NOT NULL DEFAULT FALSE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX user_addresses_user_idx ON user_addresses(user_id);
CREATE UNIQUE INDEX user_addresses_one_default_idx
    ON user_addresses(user_id) WHERE is_default = TRUE;
```

### 5.3 Roles and permissions

``` sql
CREATE TABLE roles (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code            VARCHAR(60) NOT NULL UNIQUE,
    name            VARCHAR(100) NOT NULL,
    description     TEXT,
    is_system       BOOLEAN NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE permissions (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code            VARCHAR(100) NOT NULL UNIQUE,
    description     TEXT
);

CREATE TABLE user_roles (
    user_id         BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id         BIGINT NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
    assigned_by     BIGINT REFERENCES users(id) ON DELETE SET NULL,
    assigned_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, role_id)
);

CREATE TABLE role_permissions (
    role_id         BIGINT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id   BIGINT NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);
```

Seed initial roles such as `owner` and `staff`, and permissions such as
`orders.read`, `orders.manage`, `products.write`, `inventory.adjust`,
`payments.refund`, `staff.manage` and `reports.read`. Custom staff
permissions are represented by role-permission assignments. Consider a
user-specific permission override table only if real operational needs
require it.

### 5.4 Catalog and product options

``` sql
CREATE TABLE categories (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    public_id       UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    parent_id       BIGINT REFERENCES categories(id) ON DELETE RESTRICT,
    name            VARCHAR(100) NOT NULL,
    slug            VARCHAR(120) NOT NULL UNIQUE,
    description     TEXT,
    sort_order      INTEGER NOT NULL DEFAULT 0,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE audience_segments (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code            VARCHAR(40) NOT NULL UNIQUE,
    name            VARCHAR(80) NOT NULL,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE size_options (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code            VARCHAR(40) NOT NULL UNIQUE,
    label           VARCHAR(60) NOT NULL,
    sort_order      INTEGER NOT NULL DEFAULT 0,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE color_options (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code            VARCHAR(50) NOT NULL UNIQUE,
    name            VARCHAR(80) NOT NULL,
    hex_value       CHAR(7),
    sort_order      INTEGER NOT NULL DEFAULT 0,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT color_hex_format CHECK (
        hex_value IS NULL OR hex_value ~ '^#[0-9A-Fa-f]{6}$'
    )
);

CREATE TABLE material_options (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code            VARCHAR(60) NOT NULL UNIQUE,
    name            VARCHAR(100) NOT NULL,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE products (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    public_id           UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    name                VARCHAR(180) NOT NULL,
    slug                VARCHAR(200) NOT NULL UNIQUE,
    short_description   VARCHAR(500),
    description         TEXT,
    brand_label         VARCHAR(120),
    fabric_details      TEXT,
    fit_description     TEXT,
    care_instructions   TEXT,
    measurement_guide   TEXT,
    manufacturer        VARCHAR(180),
    country_of_origin   VARCHAR(100),
    warranty_details    TEXT,
    base_price_paisa    BIGINT NOT NULL CHECK (base_price_paisa >= 0),
    currency            CHAR(3) NOT NULL DEFAULT 'NPR',
    compare_at_paisa    BIGINT CHECK (compare_at_paisa IS NULL OR compare_at_paisa >= 0),
    status              VARCHAR(20) NOT NULL DEFAULT 'draft'
                        CHECK (status IN ('draft', 'active', 'archived')),
    published_at        TIMESTAMPTZ,
    archived_at         TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE product_categories (
    product_id      BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    category_id     BIGINT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    is_primary      BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (product_id, category_id)
);

CREATE UNIQUE INDEX product_one_primary_category_idx
    ON product_categories(product_id) WHERE is_primary = TRUE;

CREATE TABLE product_audiences (
    product_id          BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    audience_segment_id BIGINT NOT NULL REFERENCES audience_segments(id) ON DELETE RESTRICT,
    PRIMARY KEY (product_id, audience_segment_id)
);

CREATE TABLE product_variants (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    public_id           UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    product_id          BIGINT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    sku                 VARCHAR(80) NOT NULL UNIQUE,
    size_option_id      BIGINT REFERENCES size_options(id) ON DELETE RESTRICT,
    color_option_id     BIGINT REFERENCES color_options(id) ON DELETE RESTRICT,
    material_option_id  BIGINT REFERENCES material_options(id) ON DELETE RESTRICT,
    price_override_paisa BIGINT CHECK (
        price_override_paisa IS NULL OR price_override_paisa >= 0
    ),
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- PostgreSQL 15+ supports NULLS NOT DISTINCT so a product cannot
    -- have duplicate combinations, including combinations with NULL options.
    CONSTRAINT product_variant_combination_unique
        UNIQUE NULLS NOT DISTINCT
        (product_id, size_option_id, color_option_id, material_option_id)
);

CREATE INDEX product_variants_product_idx
    ON product_variants(product_id);

CREATE TABLE product_images (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    public_id           UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    product_id          BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    variant_id          BIGINT REFERENCES product_variants(id) ON DELETE CASCADE,
    storage_key         TEXT NOT NULL UNIQUE,
    image_url           TEXT,
    alt_text            VARCHAR(255),
    sort_order          INTEGER NOT NULL DEFAULT 0,
    is_primary          BOOLEAN NOT NULL DEFAULT FALSE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX product_images_product_order_idx
    ON product_images(product_id, sort_order);
CREATE UNIQUE INDEX product_one_primary_image_idx
    ON product_images(product_id)
    WHERE is_primary = TRUE AND variant_id IS NULL;
```

**Variant uniqueness note:** `UNIQUE NULLS NOT DISTINCT` requires
PostgreSQL 15 or later. If using an older version, implement an
expression-based unique index with a reserved sentinel value and a
constraint preventing that sentinel from being used as a real option ID.

**Image storage note:** Store object-storage keys as the canonical
reference. A persisted public URL can become stale if the storage
host/CDN changes. Prefer generating delivery URLs from the storage key.
The `image_url` column is optional and may be removed if the application
always generates URLs.

### 5.5 Carts and wishlists

``` sql
CREATE TABLE carts (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    public_id           UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    user_id             BIGINT REFERENCES users(id) ON DELETE CASCADE,
    guest_token_hash    TEXT UNIQUE,
    currency            CHAR(3) NOT NULL DEFAULT 'NPR',
    status              VARCHAR(20) NOT NULL DEFAULT 'active'
                        CHECK (status IN ('active', 'converted', 'abandoned', 'expired')),
    expires_at          TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT cart_exactly_one_owner CHECK (
        (user_id IS NOT NULL AND guest_token_hash IS NULL)
        OR
        (user_id IS NULL AND guest_token_hash IS NOT NULL)
    )
);

CREATE UNIQUE INDEX carts_one_active_per_user_idx
    ON carts(user_id) WHERE user_id IS NOT NULL AND status = 'active';

CREATE TABLE cart_items (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cart_id             BIGINT NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
    variant_id          BIGINT NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT,
    quantity            INTEGER NOT NULL CHECK (quantity > 0),
    added_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (cart_id, variant_id)
);

CREATE TABLE wishlists (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id         BIGINT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE wishlist_items (
    wishlist_id     BIGINT NOT NULL REFERENCES wishlists(id) ON DELETE CASCADE,
    variant_id      BIGINT NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (wishlist_id, variant_id)
);
```

Guest-cart token requirements: - Generate with a cryptographically
secure random generator. - Send only through a Secure, HttpOnly,
SameSite cookie. - Store only a one-way hash in `guest_token_hash`. -
Never accept a cart ID alone as proof of ownership. - On login, merge
guest cart into the authenticated user's cart in a transaction;
revalidate variant availability and quantity limits.

### 5.6 Inventory and reservations

``` sql
CREATE TABLE inventory (
    variant_id          BIGINT PRIMARY KEY REFERENCES product_variants(id) ON DELETE RESTRICT,
    on_hand_qty         INTEGER NOT NULL DEFAULT 0 CHECK (on_hand_qty >= 0),
    reserved_qty        INTEGER NOT NULL DEFAULT 0 CHECK (reserved_qty >= 0),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT inventory_reserved_not_over_on_hand
        CHECK (reserved_qty <= on_hand_qty)
);

CREATE TABLE stock_reservations (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    public_id           UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    order_id            BIGINT NOT NULL,
    variant_id          BIGINT NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT,
    quantity            INTEGER NOT NULL CHECK (quantity > 0),
    status              VARCHAR(20) NOT NULL
                        CHECK (status IN ('active', 'consumed', 'released', 'expired')),
    expires_at          TIMESTAMPTZ,
    consumed_at         TIMESTAMPTZ,
    released_at         TIMESTAMPTZ,
    release_reason      VARCHAR(40),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX stock_reservations_expiry_idx
    ON stock_reservations(expires_at)
    WHERE status = 'active';

CREATE INDEX stock_reservations_order_idx
    ON stock_reservations(order_id);

CREATE TABLE stock_movements (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    public_id           UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    variant_id          BIGINT NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT,
    movement_type       VARCHAR(30) NOT NULL
                        CHECK (movement_type IN (
                            'purchase_receipt', 'sale', 'customer_return',
                            'damage', 'loss', 'adjustment', 'exchange_out',
                            'exchange_in'
                        )),
    quantity_delta      INTEGER NOT NULL CHECK (quantity_delta <> 0),
    reference_type      VARCHAR(40),
    reference_id        BIGINT,
    note                TEXT,
    performed_by        BIGINT REFERENCES users(id) ON DELETE SET NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX stock_movements_variant_created_idx
    ON stock_movements(variant_id, created_at DESC);
```

**Important FK sequencing:** `stock_reservations.order_id` is added
after the `orders` table exists. Add the foreign key after creating
`orders`:

``` sql
ALTER TABLE stock_reservations
    ADD CONSTRAINT stock_reservations_order_fk
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE RESTRICT;
```

Reservation processing rules: 1. Start a database transaction. 2. Lock
inventory rows for all requested variants in a consistent sorted order,
or use conditional atomic updates. 3. Check
`on_hand_qty - reserved_qty >= requested_qty`. 4. Increment
`reserved_qty` and create reservation rows. 5. Create order and order
items in the same transaction. 6. Commit only if all requested variants
can be reserved. 7. On cancellation/expiry, change active reservations
once and decrement reserved quantity once. 8. On dispatch/sale,
decrement both on-hand and reserved quantities as part of a single
transaction, consume the reservation, and create a stock movement.

A scheduled worker must process expired reservations in batches using
row locking (for example, `FOR UPDATE SKIP LOCKED`) and idempotent state
transitions. Do not rely on a browser request or a long-running Next.js
request to expire reservations.

### 5.7 Orders and immutable snapshots

``` sql
CREATE TABLE orders (
    id                      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    public_id               UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    order_number            VARCHAR(40) NOT NULL UNIQUE,
    user_id                 BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    status                  VARCHAR(30) NOT NULL DEFAULT 'pending'
                            CHECK (status IN (
                                'pending', 'confirmed', 'processing', 'packed',
                                'ready_for_dispatch', 'shipped', 'delivered',
                                'completed', 'cancelled', 'delivery_failed',
                                'returned'
                            )),
    currency                CHAR(3) NOT NULL DEFAULT 'NPR',
    subtotal_paisa          BIGINT NOT NULL CHECK (subtotal_paisa >= 0),
    discount_paisa          BIGINT NOT NULL DEFAULT 0 CHECK (discount_paisa >= 0),
    delivery_fee_paisa      BIGINT NOT NULL DEFAULT 0 CHECK (delivery_fee_paisa >= 0),
    tax_paisa               BIGINT NOT NULL DEFAULT 0 CHECK (tax_paisa >= 0),
    grand_total_paisa       BIGINT NOT NULL CHECK (grand_total_paisa >= 0),
    customer_note           TEXT,
    cancellation_reason     TEXT,
    placed_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
    confirmed_at            TIMESTAMPTZ,
    courier_handover_at     TIMESTAMPTZ,
    delivered_at            TIMESTAMPTZ,
    cancelled_at            TIMESTAMPTZ,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT order_total_nonnegative CHECK (
        grand_total_paisa = subtotal_paisa - discount_paisa
                              + delivery_fee_paisa + tax_paisa
    )
);

CREATE INDEX orders_user_created_idx ON orders(user_id, created_at DESC);
CREATE INDEX orders_status_created_idx ON orders(status, created_at DESC);

CREATE TABLE order_items (
    id                      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id                BIGINT NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
    product_id              BIGINT REFERENCES products(id) ON DELETE SET NULL,
    variant_id              BIGINT REFERENCES product_variants(id) ON DELETE SET NULL,
    product_name_snapshot   VARCHAR(180) NOT NULL,
    sku_snapshot            VARCHAR(80) NOT NULL,
    size_snapshot           VARCHAR(60),
    color_snapshot          VARCHAR(80),
    material_snapshot       VARCHAR(100),
    quantity                INTEGER NOT NULL CHECK (quantity > 0),
    unit_price_paisa        BIGINT NOT NULL CHECK (unit_price_paisa >= 0),
    discount_paisa          BIGINT NOT NULL DEFAULT 0 CHECK (discount_paisa >= 0),
    tax_paisa               BIGINT NOT NULL DEFAULT 0 CHECK (tax_paisa >= 0),
    line_total_paisa        BIGINT NOT NULL CHECK (line_total_paisa >= 0),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX order_items_order_idx ON order_items(order_id);

CREATE TABLE order_addresses (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id            BIGINT NOT NULL UNIQUE REFERENCES orders(id) ON DELETE RESTRICT,
    recipient_name      VARCHAR(120) NOT NULL,
    phone_e164          VARCHAR(20) NOT NULL,
    province            VARCHAR(100) NOT NULL,
    district            VARCHAR(100) NOT NULL,
    municipality        VARCHAR(120) NOT NULL,
    ward_number         VARCHAR(20),
    street_address      VARCHAR(255) NOT NULL,
    landmark            VARCHAR(255),
    delivery_notes      TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE order_status_history (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id            BIGINT NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
    from_status         VARCHAR(30),
    to_status           VARCHAR(30) NOT NULL,
    reason              TEXT,
    changed_by          BIGINT REFERENCES users(id) ON DELETE SET NULL,
    source              VARCHAR(20) NOT NULL DEFAULT 'system'
                        CHECK (source IN ('customer', 'staff', 'system', 'provider')),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX order_status_history_order_idx
    ON order_status_history(order_id, created_at);
```

**Address snapshot:** This baseline uses one delivery address per order.
If billing addresses differ and are required for tax/accounting, add
`address_type` and allow one delivery plus one billing snapshot, or
create a separate `order_billing_addresses` table.

**Total calculation:** The check constraint assumes the displayed grand
total is exactly subtotal minus discount plus delivery plus tax. If tax
is already included in item prices, the pricing model and formula must
be revised before migrations are generated. Do not ship this arithmetic
until the accountant confirms the tax-inclusive pricing treatment.

### 5.8 Payments, attempts, provider events and refunds

``` sql
CREATE TABLE payments (
    id                      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    public_id               UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    order_id                BIGINT NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
    method                  VARCHAR(20) NOT NULL
                            CHECK (method IN ('cod', 'esewa', 'khalti')),
    status                  VARCHAR(25) NOT NULL DEFAULT 'pending'
                            CHECK (status IN (
                                'pending', 'authorized', 'paid', 'partially_refunded',
                                'refunded', 'failed', 'expired', 'cancelled'
                            )),
    amount_paisa            BIGINT NOT NULL CHECK (amount_paisa >= 0),
    currency                CHAR(3) NOT NULL DEFAULT 'NPR',
    provider_reference      VARCHAR(180),
    paid_at                 TIMESTAMPTZ,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX payments_order_idx ON payments(order_id);
CREATE UNIQUE INDEX payments_provider_reference_unique_idx
    ON payments(method, provider_reference)
    WHERE provider_reference IS NOT NULL;

CREATE TABLE payment_attempts (
    id                      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    payment_id              BIGINT NOT NULL REFERENCES payments(id) ON DELETE RESTRICT,
    attempt_number          INTEGER NOT NULL CHECK (attempt_number > 0),
    provider_transaction_id VARCHAR(180),
    status                  VARCHAR(25) NOT NULL
                            CHECK (status IN (
                                'initiated', 'pending', 'succeeded', 'failed',
                                'cancelled', 'expired'
                            )),
    amount_paisa            BIGINT NOT NULL CHECK (amount_paisa >= 0),
    currency                CHAR(3) NOT NULL DEFAULT 'NPR',
    request_reference       VARCHAR(180),
    failure_code            VARCHAR(100),
    failure_message         TEXT,
    initiated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at            TIMESTAMPTZ,
    UNIQUE (payment_id, attempt_number)
);

CREATE UNIQUE INDEX payment_attempt_provider_txn_unique_idx
    ON payment_attempts(provider_transaction_id)
    WHERE provider_transaction_id IS NOT NULL;

CREATE TABLE payment_provider_events (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    provider            VARCHAR(20) NOT NULL CHECK (provider IN ('esewa', 'khalti')),
    provider_event_id   VARCHAR(180) NOT NULL,
    event_type          VARCHAR(100) NOT NULL,
    payload             JSONB NOT NULL,
    signature_valid     BOOLEAN NOT NULL DEFAULT FALSE,
    processed_at        TIMESTAMPTZ,
    processing_error    TEXT,
    received_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (provider, provider_event_id)
);

CREATE TABLE refunds (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    public_id           UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    payment_id          BIGINT NOT NULL REFERENCES payments(id) ON DELETE RESTRICT,
    return_request_id   BIGINT,
    amount_paisa        BIGINT NOT NULL CHECK (amount_paisa > 0),
    currency            CHAR(3) NOT NULL DEFAULT 'NPR',
    method              VARCHAR(30) NOT NULL
                        CHECK (method IN ('original_payment', 'bank_transfer', 'manual')),
    status              VARCHAR(20) NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'cancelled')),
    provider_refund_id  VARCHAR(180),
    bank_reference      VARCHAR(180),
    reason              TEXT,
    initiated_by        BIGINT REFERENCES users(id) ON DELETE SET NULL,
    completed_at        TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX refunds_payment_idx ON refunds(payment_id);
```

Add the return-request foreign key after creating `return_requests`:

``` sql
ALTER TABLE refunds
    ADD CONSTRAINT refunds_return_request_fk
    FOREIGN KEY (return_request_id)
    REFERENCES return_requests(id)
    ON DELETE RESTRICT;
```

Refund invariant must be enforced in a transaction/service (and
optionally by a database trigger or a dedicated payment-balance ledger):

`sum(completed refunds) + sum(pending/processing refunds) + new refund <= captured amount`

The application must lock the payment row while creating a refund to
prevent two admins from concurrently refunding beyond the captured
amount. COD bank-transfer refunds should record the bank reference and
completion evidence. COD collection/settlement is operationally
different from online provider capture; see the COD settlement table
below.

### 5.9 Couriers, shipments and delivery attempts

``` sql
CREATE TABLE couriers (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code            VARCHAR(40) NOT NULL UNIQUE,
    name            VARCHAR(100) NOT NULL,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    booking_mode    VARCHAR(20) NOT NULL DEFAULT 'manual'
                    CHECK (booking_mode IN ('manual', 'api')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE shipments (
    id                      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    public_id               UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    order_id                BIGINT NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
    courier_id              BIGINT NOT NULL REFERENCES couriers(id) ON DELETE RESTRICT,
    tracking_number         VARCHAR(180),
    status                  VARCHAR(30) NOT NULL DEFAULT 'not_booked'
                            CHECK (status IN (
                                'not_booked', 'booking_pending', 'booked', 'picked_up',
                                'in_transit', 'out_for_delivery', 'delivered',
                                'delivery_failed', 'return_to_sender', 'returned_to_merchant',
                                'cancelled'
                            )),
    shipping_fee_paisa      BIGINT NOT NULL DEFAULT 0 CHECK (shipping_fee_paisa >= 0),
    cod_amount_paisa        BIGINT NOT NULL DEFAULT 0 CHECK (cod_amount_paisa >= 0),
    booked_at               TIMESTAMPTZ,
    handed_over_at          TIMESTAMPTZ,
    delivered_at            TIMESTAMPTZ,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX shipments_order_idx ON shipments(order_id);
CREATE UNIQUE INDEX shipments_courier_tracking_unique_idx
    ON shipments(courier_id, tracking_number)
    WHERE tracking_number IS NOT NULL;

CREATE TABLE shipment_events (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    shipment_id         BIGINT NOT NULL REFERENCES shipments(id) ON DELETE RESTRICT,
    event_code          VARCHAR(80) NOT NULL,
    description         TEXT,
    location_text       VARCHAR(255),
    source              VARCHAR(20) NOT NULL DEFAULT 'staff'
                        CHECK (source IN ('staff', 'courier_api', 'system')),
    occurred_at         TIMESTAMPTZ NOT NULL,
    recorded_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX shipment_events_shipment_time_idx
    ON shipment_events(shipment_id, occurred_at);

CREATE TABLE delivery_attempts (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    shipment_id         BIGINT NOT NULL REFERENCES shipments(id) ON DELETE RESTRICT,
    attempt_number      INTEGER NOT NULL CHECK (attempt_number > 0),
    outcome             VARCHAR(20) NOT NULL
                        CHECK (outcome IN ('delivered', 'failed', 'rescheduled')),
    failure_reason      TEXT,
    attempted_at        TIMESTAMPTZ NOT NULL,
    recorded_by         BIGINT REFERENCES users(id) ON DELETE SET NULL,
    UNIQUE (shipment_id, attempt_number)
);
```

### 5.10 Returns, exchanges and reviews

``` sql
CREATE TABLE return_requests (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    public_id           UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    order_id            BIGINT NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
    user_id             BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    request_type        VARCHAR(20) NOT NULL
                        CHECK (request_type IN ('return', 'size_exchange')),
    status              VARCHAR(25) NOT NULL DEFAULT 'requested'
                        CHECK (status IN (
                            'requested', 'under_review', 'approved', 'rejected',
                            'awaiting_item', 'received', 'inspected',
                            'exchange_processing', 'refund_processing',
                            'completed', 'cancelled'
                        )),
    customer_reason     TEXT NOT NULL,
    admin_note          TEXT,
    requested_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    reviewed_at         TIMESTAMPTZ,
    received_at         TIMESTAMPTZ,
    completed_at        TIMESTAMPTZ
);

CREATE INDEX return_requests_order_idx ON return_requests(order_id);
CREATE INDEX return_requests_user_idx ON return_requests(user_id, requested_at DESC);

CREATE TABLE return_items (
    id                      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    return_request_id       BIGINT NOT NULL REFERENCES return_requests(id) ON DELETE RESTRICT,
    order_item_id           BIGINT NOT NULL REFERENCES order_items(id) ON DELETE RESTRICT,
    quantity                INTEGER NOT NULL CHECK (quantity > 0),
    requested_resolution    VARCHAR(20) NOT NULL
                            CHECK (requested_resolution IN ('refund', 'exchange')),
    inspection_result       VARCHAR(20)
                            CHECK (inspection_result IN ('resellable', 'damaged', 'defective', 'unknown')),
    restock_quantity        INTEGER NOT NULL DEFAULT 0 CHECK (restock_quantity >= 0),
    admin_note              TEXT
);

CREATE TABLE reviews (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    public_id           UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    user_id             BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    product_id          BIGINT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    order_item_id       BIGINT NOT NULL REFERENCES order_items(id) ON DELETE RESTRICT,
    rating              SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    title               VARCHAR(160),
    body                TEXT,
    status              VARCHAR(20) NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending', 'published', 'rejected', 'hidden')),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, order_item_id)
);
```

Verified-purchase enforcement must be performed server-side: confirm
that the referenced order item belongs to the authenticated user, the
order was delivered, and the item is eligible for review. Do not trust a
client-provided `order_item_id` without checking ownership and delivery
state.

### 5.11 Coupons and redemptions

``` sql
CREATE TABLE coupons (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code                VARCHAR(60) NOT NULL UNIQUE,
    description         TEXT,
    discount_type       VARCHAR(20) NOT NULL
                        CHECK (discount_type IN ('fixed', 'percentage')),
    discount_value      BIGINT NOT NULL CHECK (discount_value > 0),
    max_discount_paisa  BIGINT CHECK (max_discount_paisa IS NULL OR max_discount_paisa >= 0),
    minimum_order_paisa BIGINT NOT NULL DEFAULT 0 CHECK (minimum_order_paisa >= 0),
    usage_limit_total   INTEGER CHECK (usage_limit_total IS NULL OR usage_limit_total > 0),
    usage_limit_user    INTEGER CHECK (usage_limit_user IS NULL OR usage_limit_user > 0),
    starts_at           TIMESTAMPTZ,
    ends_at             TIMESTAMPTZ,
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT coupon_valid_window CHECK (
        ends_at IS NULL OR starts_at IS NULL OR ends_at > starts_at
    )
);

CREATE TABLE coupon_redemptions (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    coupon_id           BIGINT NOT NULL REFERENCES coupons(id) ON DELETE RESTRICT,
    user_id             BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    order_id            BIGINT NOT NULL UNIQUE REFERENCES orders(id) ON DELETE RESTRICT,
    discount_paisa      BIGINT NOT NULL CHECK (discount_paisa >= 0),
    redeemed_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX coupon_redemptions_user_idx
    ON coupon_redemptions(coupon_id, user_id);
```

If promotions need product/category targeting, free-delivery campaigns,
stacking rules or campaign scheduling, add a separate `promotions`
domain with explicit eligibility rules. Do not overload coupons with
every marketing use case.

### 5.12 COD settlements

``` sql
CREATE TABLE cod_settlements (
    id                      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    public_id               UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    shipment_id             BIGINT NOT NULL UNIQUE REFERENCES shipments(id) ON DELETE RESTRICT,
    courier_id              BIGINT NOT NULL REFERENCES couriers(id) ON DELETE RESTRICT,
    expected_amount_paisa   BIGINT NOT NULL CHECK (expected_amount_paisa >= 0),
    received_amount_paisa   BIGINT CHECK (received_amount_paisa IS NULL OR received_amount_paisa >= 0),
    status                  VARCHAR(20) NOT NULL DEFAULT 'pending'
                            CHECK (status IN ('pending', 'reported', 'reconciled', 'disputed')),
    courier_reference       VARCHAR(180),
    received_at             TIMESTAMPTZ,
    reconciled_by           BIGINT REFERENCES users(id) ON DELETE SET NULL,
    reconciled_at           TIMESTAMPTZ,
    note                    TEXT,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### 5.13 Complaints, notifications and audit logs

``` sql
CREATE TABLE complaints (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    public_id           UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    user_id             BIGINT REFERENCES users(id) ON DELETE SET NULL,
    order_id            BIGINT REFERENCES orders(id) ON DELETE SET NULL,
    contact_phone       VARCHAR(20) NOT NULL,
    subject             VARCHAR(180) NOT NULL,
    message             TEXT NOT NULL,
    status              VARCHAR(20) NOT NULL DEFAULT 'open'
                        CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
    resolution_note     TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    resolved_at         TIMESTAMPTZ
);

CREATE TABLE notifications (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    public_id           UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    user_id             BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type                VARCHAR(60) NOT NULL,
    title               VARCHAR(180) NOT NULL,
    body                TEXT NOT NULL,
    data                JSONB,
    read_at             TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX notifications_user_unread_idx
    ON notifications(user_id, created_at DESC)
    WHERE read_at IS NULL;

CREATE TABLE audit_logs (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    actor_user_id       BIGINT REFERENCES users(id) ON DELETE SET NULL,
    action              VARCHAR(100) NOT NULL,
    entity_type         VARCHAR(80) NOT NULL,
    entity_id           VARCHAR(100) NOT NULL,
    before_data         JSONB,
    after_data          JSONB,
    request_id          VARCHAR(100),
    ip_hash             TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX audit_logs_entity_idx
    ON audit_logs(entity_type, entity_id, created_at DESC);
CREATE INDEX audit_logs_actor_idx
    ON audit_logs(actor_user_id, created_at DESC);
```

Audit log rules: - Never store OTPs, session tokens, passwords, payment
secrets or full sensitive provider credentials in audit payloads. -
Record actor, action, entity, timestamp and request/correlation ID. -
Restrict access to audit logs. - Consider append-only database
permissions for the application role and a separate privileged retention
process.

### 5.14 Idempotency keys and background jobs

``` sql
CREATE TABLE idempotency_records (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    scope               VARCHAR(100) NOT NULL,
    idempotency_key     VARCHAR(180) NOT NULL,
    request_hash        TEXT NOT NULL,
    response_status     INTEGER,
    response_body       JSONB,
    resource_type       VARCHAR(80),
    resource_id         VARCHAR(100),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at          TIMESTAMPTZ,
    UNIQUE (scope, idempotency_key)
);

CREATE TABLE background_jobs (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    job_type            VARCHAR(100) NOT NULL,
    payload             JSONB NOT NULL,
    status              VARCHAR(20) NOT NULL DEFAULT 'queued'
                        CHECK (status IN ('queued', 'running', 'succeeded', 'failed', 'cancelled')),
    attempts            INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    available_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    locked_at           TIMESTAMPTZ,
    locked_by           VARCHAR(120),
    last_error          TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at        TIMESTAMPTZ
);

CREATE INDEX background_jobs_ready_idx
    ON background_jobs(available_at, id)
    WHERE status = 'queued';
```

This simple job table is a starting option, not a requirement to build a
custom queue immediately. A managed scheduler or established
PostgreSQL-backed job library may be preferable. Whichever mechanism is
chosen must provide retries, visibility, idempotency and monitoring.

### 5.15 Delivery zones and settings

``` sql
CREATE TABLE delivery_zones (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code                VARCHAR(60) NOT NULL UNIQUE,
    name                VARCHAR(120) NOT NULL,
    province            VARCHAR(100),
    district            VARCHAR(100),
    municipality        VARCHAR(120),
    delivery_fee_paisa  BIGINT NOT NULL CHECK (delivery_fee_paisa >= 0),
    estimated_min_days  SMALLINT CHECK (estimated_min_days IS NULL OR estimated_min_days >= 0),
    estimated_max_days  SMALLINT CHECK (estimated_max_days IS NULL OR estimated_max_days >= 0),
    is_serviceable      BOOLEAN NOT NULL DEFAULT TRUE,
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT delivery_estimate_valid CHECK (
        estimated_min_days IS NULL OR estimated_max_days IS NULL
        OR estimated_max_days >= estimated_min_days
    )
);

CREATE TABLE store_settings (
    key             VARCHAR(100) PRIMARY KEY,
    value           JSONB NOT NULL,
    description     TEXT,
    updated_by      BIGINT REFERENCES users(id) ON DELETE SET NULL,
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

The `delivery_zones` table is a simple first model. If delivery pricing
depends on combinations of district, municipality, weight, courier or
campaign, replace/extend it with explicit zone rules rather than adding
opaque conditionals to application code.

------------------------------------------------------------------------

## 6. Important indexes and constraints not to overlook

In addition to the indexes in the DDL:

1.  Index every foreign key used for joins or deletion checks where
    PostgreSQL does not create one automatically.
2.  Add composite indexes for common admin order filters, such as
    `(status, created_at DESC)` and `(created_at DESC)`.
3.  Add product listing indexes based on the actual query plan; do not
    preemptively index every text field.
4.  Use a proper search strategy (PostgreSQL full-text search or a
    dedicated search service later) after measuring catalog needs.
5.  Add partial indexes for active/unexpired sessions, reservations and
    unread notifications.
6.  Ensure provider event IDs, provider transaction IDs, SKU, slug,
    order number, coupon code and tracking references have appropriate
    uniqueness.
7.  Validate that order item quantity and returned quantity cannot
    exceed purchased quantity. This cross-row rule needs transactional
    service logic or a carefully designed trigger.
8.  Validate that refunds cannot exceed the captured amount. This also
    needs transaction-level protection.
9.  Validate that a return request belongs to the order's customer and
    that the referenced item belongs to that order.
10. Validate that the selected courier supports the destination before
    booking.

------------------------------------------------------------------------

## 7. Critical transaction boundaries

### 7.1 Checkout and reservation

A single transaction should: - Lock and validate the cart and its
variants. - Recalculate all prices, discounts, tax and delivery fee on
the server. - Confirm that each variant is active and purchasable. -
Reserve all requested quantities atomically. - Create the order, order
item snapshots and address snapshot. - Create payment record and initial
order/payment history. - Record idempotency result. - Commit.

If any item cannot be reserved, roll back the entire checkout. Do not
create a partially reserved order.

### 7.2 Payment success callback

A provider callback handler should: - Verify the provider's
signature/authenticity using the provider's current integration
specification. - Store the event using a unique provider
event/transaction identifier. - Lock the relevant payment and attempt
rows. - Validate provider, order association, amount, currency and
transaction reference. - Ignore duplicate successful callbacks after
recording their duplicate receipt. - Transition payment/order only
through allowed business rules. - Commit the event result and business
state atomically.

Provider callback formats and verification algorithms must be taken from
current eSewa and Khalti documentation during integration; do not infer
them from this generic schema.

### 7.3 Reservation expiry

A worker should: - Select due active reservations with row locks and
`SKIP LOCKED`. - Recheck that the related order/payment/COD confirmation
state still permits expiry. - Mark each reservation expired exactly
once. - Decrement inventory reserved quantity exactly once. - Record the
release reason and corresponding audit/history event. - Commit in a
transaction.

### 7.4 Courier handover and inventory consumption

Before handover, validate order state, payment/COD requirements,
shipment readiness and active reservation. In one transaction, consume
reservation, decrement on-hand quantity, record stock movement and mark
courier handover. The exact point at which stock is treated as sold
should be confirmed in the state-machine document and accounting
workflow.

### 7.5 Refund

Lock the payment row, calculate already completed and pending/processing
refunds, verify the requested amount does not exceed the remaining
refundable balance, create refund record and then invoke the
provider/bank workflow. Provider success/failure is recorded separately
and idempotently.

------------------------------------------------------------------------

## 8. Data access and security requirements

-   Use parameterized queries/Prisma parameter binding; never
    concatenate untrusted SQL.
-   Use a least-privilege database role for the application.
-   Keep database credentials and provider secrets outside source
    control.
-   Use secure HTTP-only cookies for sessions; database stores only
    token hashes.
-   A cart UUID/public ID is not authorization. Check ownership on every
    read/write.
-   Enforce customer ownership for orders, addresses, returns, reviews
    and notifications.
-   Enforce staff permissions server-side for every admin operation.
-   Apply OTP request and verification rate limits; store challenge
    hashes, expiry and attempts.
-   Do not store raw card/payment credentials. Use
    provider-hosted/approved payment flows.
-   Minimize personal data in logs; hash or omit IP addresses where
    possible.
-   Encrypt backups and test restoration.
-   Define retention, deletion, account deactivation and customer-data
    export procedures before launch.

------------------------------------------------------------------------

## 9. Reporting support

The operational tables support the requested reports:

  -----------------------------------------------------------------------
  Report                              Primary source tables
  ----------------------------------- -----------------------------------
  Sales and revenue                   `orders`, `order_items`, `payments`

  Discounts and coupon use            `orders`, `order_items`, `coupons`,
                                      `coupon_redemptions`

  Refunds                             `refunds`, `payments`, `orders`

  Inventory on hand/reserved          `inventory`, `product_variants`,
                                      `products`

  Inventory movement                  `stock_movements`

  Courier expense/performance         `shipments`, `shipment_events`,
                                      `delivery_attempts`

  COD collected/settled               `cod_settlements`, `shipments`,
                                      `payments`

  Product performance                 `order_items`, `products`,
                                      `product_variants`

  Return/exchange rates               `return_requests`, `return_items`,
                                      `order_items`
  -----------------------------------------------------------------------

For the initial store, use indexed SQL queries and carefully designed
reporting views. Add materialized views or a reporting warehouse only if
measured performance or volume justifies them. Be precise about revenue
recognition: placed orders, paid orders, delivered orders and settled
COD are different metrics.

------------------------------------------------------------------------

## 10. Prisma implementation guidance

When translating this design into Prisma:

1.  Use explicit relation names for multiple relations between the same
    models.
2.  Use `BigInt` for internal IDs and integer-paisa fields.
3.  Use `DateTime` mapped to PostgreSQL `timestamptz`.
4.  Use `Json` only for flexible provider payloads, notification
    metadata and audit snapshots.
5.  Keep PostgreSQL-specific constraints and partial indexes in SQL
    migrations where Prisma schema syntax cannot fully express them.
6.  Review generated migrations; do not rely on `prisma db push` as the
    production migration strategy.
7.  Add service-layer transaction functions for checkout, reservation
    expiry, payment callbacks and refunds.
8.  Avoid exposing internal numeric IDs in public API responses; use
    UUID `public_id` values or opaque public identifiers.

------------------------------------------------------------------------

## 11. Open decisions before implementation

These are intentionally not guessed:

  -----------------------------------------------------------------------
  Decision                Current position        Required resolution
  ----------------------- ----------------------- -----------------------
  PostgreSQL version      PostgreSQL 15+          Confirm deployment
                          recommended             version;
                                                  `NULLS NOT DISTINCT`
                                                  needs 15+

  Product pricing         Base product price +    Confirm whether price
                          optional variant        varies by variant and
                          override                how sale prices work

  Tax model               Tax-inclusive customer  Accountant confirms tax
                          prices intended         calculation, invoice
                                                  fields and rounding

  Billing address         Delivery snapshot       Confirm whether
                          included                separate billing
                                                  address is needed

  Reservation timeouts    Configurable for online Choose exact durations
                          and COD                 and when each timer
                                                  begins

  Stock consumption       On courier handover     Confirm
                          proposed                accounting/operations
                                                  treatment

  Exchange fulfillment    Return request model    Decide whether exchange
                          included                creates a linked
                                                  replacement order

  Product images          Object storage key      Select provider and
                          proposed                image
                                                  transformation/CDN
                                                  strategy

  Promotion rules         Coupon baseline         Define free-delivery
                          included                campaign and discount
                                                  stacking rules

  Product attributes      Premium details         Decide whether more
                          included as columns     structured
                                                  attributes/filter
                                                  facets are needed

  Customer account        Deactivation supported  Define legal retention
  deletion                                        and anonymization
                                                  policy

  Guest cart expiry       Optional expiry field   Choose retention period
                                                  and cleanup process

  Order number format     Unique human-readable   Choose format and
                          number                  generation strategy

  Tax/invoice numbering   Not finalized           Confirm statutory
                                                  requirements with
                                                  accountant/authority
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 12. Acceptance checklist for this document

Before approving this database design, verify:

-   [ ] Product supports audience, category, images and premium product
    details.
-   [ ] Product variants uniquely represent size/colour/material
    combinations.
-   [ ] Each variant has independent inventory.
-   [ ] Guest and logged-in carts are both supported without insecure
    ownership.
-   [ ] Checkout can atomically create an order and reserve all
    variants.
-   [ ] Reservation expiry can safely release stock once.
-   [ ] Order item and address snapshots preserve historical purchase
    details.
-   [ ] Payment attempts, provider events and retries are represented.
-   [ ] Duplicate callbacks cannot cause duplicate payment state
    changes.
-   [ ] Partial and full refunds are represented and cannot exceed
    captured value.
-   [ ] COD settlement can be reconciled separately from online
    payments.
-   [ ] Courier selection, tracking events and delivery attempts are
    represented.
-   [ ] Return and exchange inspection outcomes distinguish resellable
    and damaged stock.
-   [ ] Reviews can be tied to delivered order items.
-   [ ] Staff permissions and audit logs are represented.
-   [ ] Reports can be derived without conflating order, payment and
    settlement states.
-   [ ] Tax/invoice assumptions and unresolved policy decisions are
    clearly identified.

------------------------------------------------------------------------

## 13. Approval status

**Status: Draft --- not approved for migrations yet.**

Review this document first. In particular, resolve the open decisions in
Section 11 and confirm whether the proposed entity boundaries match the
intended store operations. After approval, the next step is to produce a
finalized ERD and migration-ready SQL/Prisma schema, then proceed to
**02 --- Order, Payment and Inventory State Machines**.

Do not begin application implementation from this draft until the
critical open decisions and constraints have been reviewed.
