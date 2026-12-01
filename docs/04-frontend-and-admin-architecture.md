# 04 --- Frontend Page Structure and Admin Dashboard Modules

**Project:** Single-brand fashion e-commerce platform for Nepal\
**Document status:** Draft for review --- Version 0.1\
**Depends on:** `01-database-design.md`,
`02-business-state-machines.md`, `03-backend-api-specification.md`\
**Frontend:** Next.js + React + TypeScript\
**Styling direction:** Editorial fashion, mobile-first\
**Initial language:** English\
**Currency:** NPR

------------------------------------------------------------------------

## 1. Purpose

This document defines the customer storefront and admin dashboard
structure before implementation.

It covers: - Application route tree. - Customer-facing page purpose and
layout. - Admin dashboard navigation and modules. - Shared component
architecture. - Design tokens and visual system. - Responsive behavior
and accessibility. - Frontend data-fetching and API integration. -
Authentication, authorization and UI state handling. - SEO, performance
and image strategy. - Frontend testing and acceptance criteria.

It does not prescribe every pixel or final copy. High-fidelity
wireframes and final visual assets can be created after the page
structure is approved.

## 2. Experience principles

### 2.1 Storefront principles

1.  **Editorial first:** The store should feel like a considered fashion
    brand, not a generic marketplace.
2.  **Product clarity:** Photography, fit, fabric, measurements, size
    and price must be easy to understand.
3.  **Low-friction shopping:** Browsing and adding to cart must work
    without login.
4.  **Trust before checkout:** Delivery coverage, payment methods,
    exchange policy and contact/support information must be findable.
5.  **Mobile-first:** Core shopping tasks must work comfortably on
    narrow screens.
6.  **Consistent pricing:** All displayed prices use NPR and must match
    server-calculated checkout amounts.
7.  **Accessible interaction:** Keyboard, screen-reader and touch users
    should be able to complete core tasks.

### 2.2 Admin principles

1.  Operational tasks should be faster than decorative interactions.
2.  Orders must be easy to scan, filter and act on.
3.  Important state transitions must be explicit and confirmed.
4.  Inventory, payments, refunds and COD settlements must show reliable
    source data.
5.  Permission boundaries must be reflected in navigation and enforced
    by the API.
6.  Destructive and financial actions need confirmation and
    auditability.

------------------------------------------------------------------------

## 3. Application structure

Recommended initial implementation: one Next.js application with
distinct route groups and layouts for storefront and admin.

``` text
src/
├── app/
│   ├── (store)/
│   │   ├── page.tsx
│   │   ├── shop/
│   │   │   ├── page.tsx
│   │   │   └── [categorySlug]/page.tsx
│   │   ├── product/[slug]/page.tsx
│   │   ├── search/page.tsx
│   │   ├── wishlist/page.tsx
│   │   ├── cart/page.tsx
│   │   ├── checkout/
│   │   │   ├── page.tsx
│   │   │   └── result/page.tsx
│   │   ├── account/
│   │   │   ├── page.tsx
│   │   │   ├── orders/page.tsx
│   │   │   ├── orders/[orderId]/page.tsx
│   │   │   ├── addresses/page.tsx
│   │   │   ├── profile/page.tsx
│   │   │   ├── returns/page.tsx
│   │   │   └── notifications/page.tsx
│   │   ├── login/page.tsx
│   │   ├── policies/
│   │   │   ├── shipping/page.tsx
│   │   │   ├── returns-exchanges/page.tsx
│   │   │   ├── privacy/page.tsx
│   │   │   └── terms/page.tsx
│   │   ├── contact/page.tsx
│   │   └── complaint/page.tsx
│   ├── admin/
│   │   ├── layout.tsx
│   │   ├── login/page.tsx
│   │   ├── page.tsx
│   │   ├── orders/
│   │   │   ├── page.tsx
│   │   │   └── [orderId]/page.tsx
│   │   ├── products/
│   │   │   ├── page.tsx
│   │   │   ├── new/page.tsx
│   │   │   └── [productId]/page.tsx
│   │   ├── categories/page.tsx
│   │   ├── inventory/
│   │   │   ├── page.tsx
│   │   │   └── [variantId]/page.tsx
│   │   ├── customers/
│   │   │   ├── page.tsx
│   │   │   └── [customerId]/page.tsx
│   │   ├── payments/page.tsx
│   │   ├── refunds/page.tsx
│   │   ├── shipments/page.tsx
│   │   ├── returns/page.tsx
│   │   ├── promotions/page.tsx
│   │   ├── reviews/page.tsx
│   │   ├── complaints/page.tsx
│   │   ├── reports/
│   │   │   ├── page.tsx
│   │   │   └── [reportType]/page.tsx
│   │   ├── staff/
│   │   │   ├── page.tsx
│   │   │   └── [userId]/page.tsx
│   │   ├── settings/page.tsx
│   │   └── audit/page.tsx
│   └── api/v1/...
├── components/
│   ├── ui/
│   ├── store/
│   ├── admin/
│   └── shared/
├── features/
│   ├── auth/
│   ├── catalog/
│   ├── cart/
│   ├── checkout/
│   ├── orders/
│   ├── payments/
│   ├── inventory/
│   ├── returns/
│   └── ...
├── lib/
│   ├── api/
│   ├── auth/
│   ├── format/
│   ├── validation/
│   └── ...
└── styles/
```

This is a logical structure, not a mandate to create every file
immediately. Use feature-oriented modules and avoid building an
oversized abstraction layer before repeated patterns emerge.

------------------------------------------------------------------------

## 4. Storefront global layout

### 4.1 Desktop layout

Header: - Typography-only brand wordmark. - Main category navigation. -
Search access. - Account, wishlist and cart icons/actions. - Optional
slim announcement strip for delivery or campaign messages.

Main content: - Centered content width with generous whitespace. - Large
editorial imagery. - Clear product grid. - Consistent section spacing.

Footer: - Brand summary. - Shop/category links. - Customer service
links. - Shipping and exchange policy. - Contact information. - Social
links when official accounts exist. - Payment methods accepted. -
Legal/business information required for launch.

### 4.2 Mobile layout

-   Compact header with menu, wordmark, search and cart.
-   Navigation in an accessible drawer or sheet.
-   Search can use a dedicated full-screen or expanded panel.
-   Product grids normally use two columns where product imagery remains
    legible.
-   Product detail uses stacked media and information.
-   Sticky add-to-cart action may be used when it does not obscure
    content.
-   Checkout forms use one column and large touch targets.
-   Admin tables should become cards or use controlled horizontal
    scrolling; do not shrink text to force desktop tables onto mobile.

### 4.3 Global UI states

Every data-driven page should account for: - Initial loading. -
Skeleton/loading state where useful. - Empty state. - Error state with
retry where appropriate. - Stale or unavailable data. - Success feedback
after mutations. - Disabled/in-progress action state. -
Authentication-required state.

Avoid blank screens and silent failures.

------------------------------------------------------------------------

## 5. Storefront page specifications

## 5.1 Homepage --- `/`

Purpose: establish brand identity and lead shoppers into discovery.

Recommended sections, in order: 1. Announcement strip (only when there
is a useful current message). 2. Editorial hero campaign with large
image, concise headline and one primary CTA. 3. Featured category tiles.
4. New arrivals. 5. Best sellers. 6. Secondary editorial/story block. 7.
Brand/service reassurance (delivery, payment, exchange policy). 8.
Newsletter only if a real consent, delivery and unsubscribe workflow is
implemented. 9. Footer.

Design notes: - Do not overload the hero with multiple competing
buttons. - Use real campaign/product photography before launch; avoid
shipping with placeholder imagery. - Keep text over images readable with
responsive contrast treatment. - Homepage product sections should be
configurable by admin or a simple campaign/collection mechanism.

## 5.2 Shop listing --- `/shop` and `/shop/[categorySlug]`

Purpose: browse and narrow product selection.

Desktop: - Page title and optional category description. - Filter
sidebar or filter panel. - Sort control. - Product grid. - Result
count. - Pagination or load-more pattern.

Mobile: - Filter and sort controls open drawers/sheets. - Selected
filters appear as removable chips. - Keep the active filter count
visible.

Filters: - Category. - Audience segment: Men, Women, Unisex. - Size. -
Colour. - Material. - Price range. - In-stock availability.

Product card: - Primary product image. - Product name. - Price. -
Discount display only when a valid active discount exists. - Optional
colour swatches only if the visual treatment is reliable and
accessible. - Wishlist control. - Entire card has a clear accessible
link target.

Do not show exact inventory quantities to customers.

## 5.3 Search --- `/search`

-   Search input with query preserved in URL.
-   Results grid using the product-card component.
-   Empty results with suggestions to clear filters or browse
    categories.
-   Loading and failure states.
-   Search query and filter state should be shareable through URL
    parameters.
-   Do not show internal search diagnostics.

## 5.4 Product detail --- `/product/[slug]`

Recommended desktop layout: - Large product image gallery on the left. -
Product information and purchase controls on the right. - Optional
sticky information panel where appropriate.

Mobile: - Swipeable/scrollable gallery. - Product details below
images. - Variant selectors and quantity control with large touch
targets. - Prominent add-to-cart action.

Content: 1. Breadcrumbs. 2. Product name. 3. Price and valid discount.
4. Audience/category context. 5. Image gallery. 6. Colour/material/size
selectors based on available variants. 7. Size guide and measurement
information. 8. Quantity selector. 9. Add-to-cart action. 10.
Availability message. 11. Delivery/serviceability guidance. 12.
Fabric/material, fit, care and other product details. 13. Reviews from
verified purchasers. 14. Related products where available.

Variant behavior: - The selected option combination must resolve to a
real variant ID. - Disable unavailable combinations when the API
provides reliable variant availability. - Do not allow add-to-cart until
a valid variant is selected where multiple variants exist. - Revalidate
availability server-side on cart mutation and checkout.

## 5.5 Cart --- `/cart`

Show: - Product image and name. - Selected size/colour/material. -
Quantity control. - Unit price and line total. - Remove action. -
Availability warnings. - Estimated subtotal. - Checkout CTA. - Continue
shopping link.

Rules: - Guest cart is supported. - Cart totals are estimates until
checkout quote. - If a variant becomes unavailable, explain the issue
and prevent checkout until resolved. - Do not silently remove or change
a customer's selected item.

## 5.6 Wishlist --- `/wishlist`

-   Requires customer login.
-   Guest users who open wishlist see a login prompt with a return path.
-   Product cards with remove and add-to-cart actions.
-   Empty state links back to shopping.
-   Revalidate current availability before adding to cart.

## 5.7 Login --- `/login`

-   Phone number entry.
-   OTP request state.
-   OTP entry and verification.
-   Resend timer based on server response.
-   Clear retry/error messaging.
-   Return user to the original intended route after login.
-   Avoid account enumeration in messages.

Use accessible labels and numeric input behavior suitable for mobile OTP
entry. Do not rely on colour alone to communicate errors.

## 5.8 Checkout --- `/checkout`

Checkout is authenticated. If a guest begins checkout: - Preserve guest
cart. - Redirect to login. - Return to checkout after successful
authentication and cart merge.

Recommended single-page or short-step flow: 1. Delivery address. 2.
Delivery zone/serviceability confirmation. 3. Order summary. 4.
Coupon/promotion entry if applicable. 5. Payment method. 6. Final price
breakdown. 7. Place order.

Payment choices: - Cash on Delivery. - eSewa. - Khalti.

Important behavior: - Request a server quote before final submission. -
Show tax and delivery breakdown according to the approved pricing
policy. - Place-order action must use an idempotency key. - Disable
repeated submission while pending. - If stock or price changes, show the
new server response and ask the customer to confirm. - COD order
confirmation is a separate next step if required by the order state
machine. - For online payment, display provider redirect/checkout
instructions returned by the server.

Never calculate final order totals as trusted client values.

## 5.9 Payment result --- `/checkout/result`

Display: - Order number/reference. - Normalized payment state. - Clear
next action. - Link to order detail.

Important: - The result page must fetch payment/order status from the
backend. - Query parameters or browser redirect state must not be
treated as proof of payment. - If provider verification is still
processing, show a pending state and offer safe refresh/retry
guidance. - Do not initiate a second charge automatically.

## 5.10 Customer account

### Account overview --- `/account`

-   Greeting and account summary.
-   Recent order.
-   Quick links to orders, addresses, profile, returns and
    notifications.

### Orders --- `/account/orders`

-   Order number/date.
-   Customer-facing status.
-   Payment status.
-   Total.
-   View details action.

### Order detail --- `/account/orders/[orderId]`

-   Items and snapshots.
-   Payment details.
-   Delivery address snapshot.
-   Customer-facing status timeline.
-   Shipment tracking information.
-   Cancellation action only while eligible.
-   Return/exchange request action when eligible.
-   Invoice/receipt link if customer document delivery is supported.

### Addresses --- `/account/addresses`

-   List, add, edit and delete.
-   Default address selection.
-   Address form fields matching API specification.
-   Confirm before deletion where the address is used as a default.

### Profile --- `/account/profile`

-   Editable allowed profile fields.
-   Phone verification/update flow if phone changes are supported.
-   Account deactivation request with clear consequences.

### Returns --- `/account/returns`

-   Return/exchange requests and statuses.
-   New request form linked to eligible delivered order items.
-   Explain the voluntary three-day size-exchange policy and preserve
    legally required remedies.

### Notifications --- `/account/notifications`

-   Read/unread state.
-   Mark one/all as read.
-   Empty state.

## 5.11 Trust, support and policy pages

Create clear pages for: - Shipping and delivery. - Returns and
exchanges. - Privacy. - Terms and conditions. - Contact. - Complaint
submission.

The content must be finalized with business/legal review before public
launch. Do not publish placeholder legal promises.

------------------------------------------------------------------------

# Part B --- Admin dashboard

## 6. Admin shell and navigation

Admin should use a distinct visual layout from the customer storefront.

Desktop shell: - Persistent left sidebar. - Top bar with page
title/breadcrumb, notification indicator, staff menu. - Main content
area. - Contextual action area where needed.

Mobile: - Collapsible navigation drawer. - Compact top bar. - Tables
transform into stacked cards or deliberate horizontal-scroll regions. -
High-risk actions remain accessible but not crowded.

Suggested navigation groups:

1.  Overview
2.  Sales
    -   Orders
    -   Payments
    -   Refunds
    -   Shipments
    -   COD settlements
3.  Catalog
    -   Products
    -   Categories
    -   Promotions
    -   Reviews
4.  Inventory
    -   Stock overview
    -   Stock movements
    -   Reservations
5.  Customers
    -   Customers
    -   Returns and exchanges
    -   Complaints
6.  Analytics
    -   Reports
7.  Administration
    -   Staff and roles
    -   Settings
    -   Audit log

Navigation items must be hidden or disabled according to the staff
member's effective permissions. API authorization remains authoritative.

## 7. Admin module specifications

## 7.1 Dashboard --- `/admin`

Purpose: operational snapshot, not a vanity analytics page.

Widgets: - Orders requiring action. - New/pending orders. - Orders
awaiting COD confirmation. - Online payments awaiting
verification/reconciliation. - Ready-to-dispatch orders. - Shipments in
transit or with delivery exceptions. - Pending return/exchange
requests. - Refunds awaiting action. - Recent orders table. -
Sales/revenue trend with date range. - Top products. - Payment-method
breakdown. - COD settlement summary.

Metric labels must define their meaning. For example, order value, paid
amount, delivered sales and net revenue are different measures.

The dashboard should not invent low-stock alerts; they were not
requested in the current scope.

## 7.2 Orders --- `/admin/orders`

Required views: - Table view. - Kanban view.

Table columns: - Order number. - Date/time. - Customer. - Payment
method/status. - Order total. - Fulfillment status. - Courier. - Next
action.

Filters: - Customer/order search. - Order status. - Payment
status/method. - Courier. - Date range.

Kanban: - Use only meaningful operational columns. - Cards show order
number, customer, item count, payment state and total. - Drag-and-drop
must not directly mutate state without domain validation and
confirmation. - Prefer explicit action buttons or a validated transition
dialog for important state changes.

Order detail page: - Customer and contact details. - Item and variant
snapshots. - Payment timeline. - Reservation/inventory summary. -
Internal status/event timeline. - Delivery address snapshot. - Shipment
and courier information. - Admin notes if supported. - Action panel
showing only valid actions. - Invoice and packing slip PDF actions.

## 7.3 Products --- `/admin/products`

List: - Search. - Category/status filters. - Product image. - Name. -
SKU/variant count. - Price range. - Publication status. - Updated date.

Create/edit product form sections: 1. Basic information: name, slug,
description. 2. Classification: category and audience segments. 3.
Pricing and discounts. 4. Product details: fabric, fit, measurements,
care, manufacturer, origin, warranty. 5. Media gallery. 6. Variants:
size, colour, material, SKU, price override if supported, active state.
7. SEO metadata. 8. Preview and publish.

Validation: - Required fields before publish. - Unique slug. - Unique
SKU. - Valid option combinations. - Nonnegative price. - At least one
valid purchasable variant when required by catalog rules. - Images must
be uploaded/verified before attachment.

The product editor should make variant-level stock visible but stock
adjustment should occur in the inventory workflow, not as an untracked
product-form field.

## 7.4 Categories --- `/admin/categories`

-   Create/edit/archive category.
-   Parent/child relationships if hierarchical categories are used.
-   Slug and display order.
-   Optional category image/description.
-   Prevent invalid hierarchy cycles.
-   Prevent destructive removal when products depend on a category;
    require reassignment/archive policy.

## 7.5 Inventory --- `/admin/inventory`

Stock overview columns: - Product. - Variant/SKU. - Size, colour,
material. - On-hand. - Reserved. - Available. - Last movement.

Detail: - Current quantities. - Movement history. - Reservation
history. - Adjustment action with reason and reference.

Show `available = on_hand - reserved` consistently. Never allow a UI
action to bypass server transaction rules.

## 7.6 Payments and refunds

Payments: - Order/payment reference. - Method/provider. - Amount. -
Normalized state. - Attempt count. - Provider reference. - Last
verification. - Reconciliation action where permitted.

Refunds: - Original payment. - Amount captured. - Previously refunded
amount. - Remaining refundable amount. - Requested amount/reason. -
Current refund status. - Provider/bank reference. - Retry action only
for eligible failed states.

Require a confirmation dialog for initiating refunds. Clearly show
partial versus full refund.

## 7.7 Shipments and courier operations

-   Courier selection: Pathao or Nepal Can Move, subject to service
    availability.
-   Manual booking fields and booking status.
-   Tracking number/reference.
-   Shipping cost.
-   COD amount.
-   Handover action.
-   Tracking events.
-   Delivery attempts and failure reason.
-   Return-to-sender state.
-   COD collection and remittance reconciliation.

Initial release uses manual courier booking. UI should not imply
automatic courier API booking until an integration is implemented and
tested.

Handover confirmation should explicitly explain that it consumes
reserved inventory and moves the order into courier custody.

## 7.8 Returns and exchanges

Queue: - Request number. - Order/customer. - Request type. - Requested
items/quantities. - Date received. - Current state. - Next action.

Detail workflow: 1. Review customer request. 2. Approve/reject with
reason. 3. Record item receipt. 4. Inspect each item. 5. Record
condition and disposition. 6. Initiate refund or linked replacement
flow. 7. Notify customer of outcome.

Do not automatically return received units to sellable stock. Stock
disposition depends on inspection.

## 7.9 Customers

-   Search by permitted customer identifiers.
-   Profile/contact summary.
-   Order history.
-   Return/complaint history where permission allows.
-   Account status.
-   Staff notes only if the data model and privacy policy support them.

Do not expose full address or phone information in list views unless
operationally necessary.

## 7.10 Promotions

-   Product discount configuration.
-   Coupon creation and usage limits.
-   Validity window.
-   Eligibility rules.
-   Minimum order amount where approved.
-   Discount type and cap.
-   Free-delivery campaigns.
-   Active/deactivated state.

Clearly distinguish product markdowns, coupon discounts and
free-delivery campaigns. Their stacking behavior is an open business
rule and must be finalized before UI implementation.

## 7.11 Reviews and complaints

Reviews: - Moderation queue. - Verified-purchase indicator. -
Publish/reject. - Moderation reason.

Complaints: - Submission details. - Associated order if supplied and
verified. - Status and resolution. - Internal handling history.

## 7.12 Reports

Report categories: - Sales. - Revenue. - Discounts. - Refunds. -
Inventory. - Courier expenses. - COD settlements. - Product performance.

Every report must show: - Date range. - Timezone. - Filters. - Metric
definitions. - Export action if implemented. - Loading, empty and error
states.

Do not present gross order value as net revenue without a clear label
and accounting definition.

## 7.13 Staff, roles and settings

Staff: - Staff list. - Invite/create staff access. - Active/deactivated
status. - Role assignments. - Permission summary.

Roles: - Owner role. - Custom roles. - Permission matrix. - Confirmation
before removing sensitive permissions. - Prevent removal/deactivation of
the last active owner.

Settings: - Store contact details. - Delivery zones and fees. - Courier
configuration. - Payment method enablement. - Reservation expiry
values. - Store policies and content. - Tax-related configuration only
after professional confirmation.

Audit: - Actor. - Action. - Resource. - Timestamp. - Relevant
before/after summary where safe. - Request/correlation ID.

------------------------------------------------------------------------

## 8. Shared component inventory

Build components around repeated user-interface patterns. Avoid making
every page a monolith.

### 8.1 Shared UI primitives

-   `Button`
-   `IconButton`
-   `Input`
-   `Textarea`
-   `Select`
-   `Checkbox`
-   `RadioGroup`
-   `Dialog`
-   `Drawer`
-   `Popover`
-   `Tabs`
-   `Badge`
-   `Tooltip`
-   `Skeleton`
-   `Toast`
-   `Pagination`
-   `EmptyState`
-   `ErrorState`
-   `ConfirmDialog`
-   `FormField`
-   `PriceDisplay`
-   `DateRangePicker`

Use an accessible component foundation rather than implementing focus
management, dialog behavior and keyboard interactions from scratch.

### 8.2 Store components

-   `StoreHeader`
-   `MobileNavigation`
-   `CategoryNavigation`
-   `SearchPanel`
-   `StoreFooter`
-   `CampaignHero`
-   `CategoryTile`
-   `ProductGrid`
-   `ProductCard`
-   `ProductGallery`
-   `VariantSelector`
-   `SizeGuide`
-   `QuantitySelector`
-   `AddToCartButton`
-   `WishlistButton`
-   `CartItem`
-   `CartSummary`
-   `CheckoutAddressForm`
-   `PaymentMethodSelector`
-   `OrderStatusTimeline`
-   `ReviewList`
-   `ReviewForm`

### 8.3 Admin components

-   `AdminSidebar`
-   `AdminTopbar`
-   `PageHeader`
-   `DataTable`
-   `FilterBar`
-   `SearchInput`
-   `StatusBadge`
-   `OrderKanbanBoard`
-   `OrderKanbanCard`
-   `OrderSummaryPanel`
-   `OrderTimeline`
-   `PaymentAttemptList`
-   `RefundDialog`
-   `InventoryTable`
-   `StockAdjustmentDialog`
-   `ShipmentPanel`
-   `ReturnInspectionForm`
-   `PermissionMatrix`
-   `ReportMetricCard`
-   `AuditLogTable`

Components should accept typed props and avoid embedding API calls and
business transitions in generic UI primitives.

------------------------------------------------------------------------

## 9. Visual design system

### 9.1 Brand direction

Approved direction: - Editorial fashion aesthetic. -
Ivory/beige/espresso palette. - Typography-only wordmark. - Classic
luxury typography. - Large campaign-style hero. - Hybrid homepage:
editorial content plus categories, best sellers and new arrivals.

The brand name, exact typefaces, photography art direction and final
token values are not yet decided.

### 9.2 Initial design tokens

These are proposed starting values, not final brand identity.

  Token             Proposed value   Use
  ----------------- ---------------- -------------------------
  `color-canvas`    `#F7F4EE`        Main warm background
  `color-surface`   `#FFFEFC`        Cards and panels
  `color-ink`       `#302820`        Primary text
  `color-muted`     `#82796F`        Secondary text
  `color-border`    `#E4DED4`        Dividers and borders
  `color-accent`    `#8A6F55`        Restrained accent
  `color-success`   Semantic green   Success state
  `color-warning`   Semantic amber   Warning state
  `color-danger`    Semantic red     Error/destructive state

Semantic colors must be distinguishable and accessible; do not force the
warm brand palette onto error/success states.

### 9.3 Typography

Proposed hierarchy: - Display serif: campaign hero and editorial
headings. - Neutral sans-serif: body, product metadata, forms and admin
UI. - Strong readable numeric style for prices and order totals.

Use no more than two primary type families unless a deliberate brand
system justifies another. Verify font licensing and performance.
Typography-only wordmark means no icon or emblem is required in the
logo.

### 9.4 Spacing and layout

Use a consistent spacing scale and responsive container widths.
Prioritize: - Generous whitespace on editorial storefront sections. -
Compact, information-dense admin tables. - Consistent form spacing. -
Predictable alignment across product cards and page sections.

### 9.5 Motion

-   Subtle transitions only.
-   Respect `prefers-reduced-motion`.
-   Avoid scroll-jacking and unnecessary parallax.
-   Motion must not delay purchase controls or admin actions.

------------------------------------------------------------------------

## 10. Frontend data and API integration

### 10.1 Server versus client rendering

Use Next.js rendering capabilities deliberately: - Server Components by
default for public catalog and content where appropriate. - Client
Components for interactive controls such as variant selectors, cart
updates, filters and admin tables. - Dynamic rendering for
personalized/account/admin data. - Do not expose secrets in client
bundles.

### 10.2 API client

Create a typed API layer: - Central base URL/configuration. - Shared
response/error parser. - Credentials included for same-origin cookie
sessions where required. - CSRF token/origin strategy for mutations. -
Request correlation ID support. - Abort/cancellation for stale
searches. - Runtime validation for critical responses where appropriate.

Do not call internal Route Handler URLs from server code when a domain
service can be invoked directly. Avoid duplicating business logic
between frontend and backend.

### 10.3 Cache and revalidation

Public product/category data can be cached with explicit invalidation
after admin changes.

Do not publicly cache: - Cart. - Checkout quote. - Customer account. -
Orders. - Payments. - Returns. - Admin pages. - Personalized wishlist.

After mutations, refresh or invalidate the relevant data. Never rely on
stale cached availability at checkout.

### 10.4 State ownership

Use server state for authoritative persisted data. Use local component
state for transient UI state.

Examples: - Cart: server-backed cart with optimistic UI only when
rollback is handled. - Checkout quote: server response. - Product
variant selection: local state, validated by server when adding. -
Filters: URL query state. - Dialog visibility: local state. - Admin
order status: server command and refreshed server result.

Do not store authentication secrets or session tokens in localStorage.

### 10.5 Optimistic updates

Use cautiously for low-risk actions such as wishlist toggles or cart
quantity changes. Revert on failure and show a clear message.

Do not optimistically claim: - Payment success. - Refund completion. -
Courier handover. - Inventory adjustment success. - Order cancellation
success.

These require authoritative server confirmation.

------------------------------------------------------------------------

## 11. Authentication and route protection

Customer: - Public catalog and cart routes remain accessible to
guests. - Checkout, wishlist and account routes require customer
authentication. - Preserve intended destination across login. - Guest
cart should merge safely after login.

Admin: - `/admin/login` is public. - All other `/admin` routes require
an active staff session. - Page-level permission checks improve
navigation/UX. - Every API call independently checks permissions. -
Unauthorized sessions redirect to admin login or show access denied as
appropriate.

Do not rely solely on middleware or client-side route guards. Sensitive
authorization must be checked server-side in the request/service layer.

------------------------------------------------------------------------

## 12. Responsive design and accessibility

### 12.1 Responsive acceptance

At minimum verify: - Narrow mobile screens. - Common mobile widths. -
Tablet portrait/landscape. - Desktop laptop. - Wide desktop.

Avoid hardcoding only one device width.

### 12.2 Accessibility baseline

Target WCAG 2.2 AA where practical: - Semantic headings and landmarks. -
Keyboard-accessible navigation and dialogs. - Visible focus states. -
Proper labels and error descriptions. - Sufficient text/background
contrast. - Alt text for meaningful product imagery. - Decorative images
ignored by assistive technology. - No information conveyed by colour
alone. - Reduced-motion support. - Touch targets large enough for
reliable mobile use. - Focus restoration after dialogs/drawers close.

Test product selection, cart, checkout, OTP and admin workflows with
keyboard navigation.

------------------------------------------------------------------------

## 13. SEO, metadata and sharing

Public pages: - Unique title and description. - Canonical URLs. - Open
Graph metadata. - Product structured data only when accurate and
compliant. - Descriptive image alt text. - Clean category and product
slugs. - Sitemap and robots configuration. - Avoid indexing account,
cart, checkout and admin routes.

Product SEO data must reflect actual product price/availability and be
refreshed when changed. Do not expose draft/unpublished products in
search indexing.

------------------------------------------------------------------------

## 14. Performance and image strategy

-   Use responsive image sizing and modern formats.
-   Lazy-load below-the-fold imagery.
-   Prioritize the homepage hero image appropriately.
-   Avoid loading every product gallery image at full resolution
    immediately.
-   Use image CDN/object storage transformations when selected.
-   Minimize client JavaScript on public catalog pages.
-   Prevent layout shifts by reserving image dimensions.
-   Monitor Core Web Vitals on mobile.
-   Use pagination or controlled loading for large result sets.

Image storage provider remains undecided. The frontend should consume
stable image URLs returned by the backend rather than hardcoding
provider-specific paths.

------------------------------------------------------------------------

## 15. Frontend error and feedback patterns

Use consistent patterns: - Inline field errors for form validation. -
Page-level error for failed page data. - Toast for completed low-risk
actions. - Confirmation dialog for destructive/financial actions. -
Persistent status display for long-running payment/refund workflows. -
Retry button for transient failures. - Clear recovery instructions for
expired sessions and unavailable variants.

Do not show raw server stack traces or provider error payloads.

------------------------------------------------------------------------

## 16. Frontend testing strategy

### 16.1 Component tests

-   Product card rendering.
-   Variant selector behavior.
-   Price formatting.
-   Cart quantity controls.
-   Form validation and error display.
-   Dialog and drawer keyboard behavior.
-   Permission-aware navigation.

### 16.2 Integration tests

-   Guest browse/add-to-cart.
-   Guest cart merge after OTP login.
-   Variant selection and cart mutation.
-   Checkout quote and order submission.
-   Payment pending/success/failure display based on backend state.
-   Customer order and tracking view.
-   Admin order transition controls.
-   Inventory adjustment form.
-   Return inspection and refund UI.
-   Staff permission-based navigation.

### 16.3 End-to-end critical journeys

1.  Guest browses product, selects variant and adds to cart.
2.  Guest signs in and cart is preserved/merged.
3.  Customer selects address and places COD order.
4.  Customer confirms COD order.
5.  Staff processes, packs and hands order to courier.
6.  Customer views delivery status.
7.  Customer requests eligible size exchange.
8.  Staff inspects returned item and completes exchange workflow.
9.  Customer places online order and sees verified payment result.
10. Staff initiates partial refund and sees final authoritative status.
11. Staff without refund permission cannot access or execute refund
    actions.

Use provider sandbox/test environments where available. Do not use real
customer payment details in automated tests.

------------------------------------------------------------------------

## 17. Suggested frontend implementation order

1.  App shell, typography, tokens and shared UI primitives.
2.  Store header/footer and homepage.
3.  Catalog listing, product card and product detail.
4.  Variant selection and guest cart.
5.  OTP login and session-aware navigation.
6.  Customer account and addresses.
7.  Checkout quote and order placement.
8.  Payment result and customer order tracking.
9.  Admin shell and permission-aware navigation.
10. Admin order table/detail/Kanban.
11. Product editor and inventory.
12. Payment/refund and shipment workflows.
13. Returns, complaints, reviews and notifications.
14. Reports, staff, settings and audit.
15. Accessibility, SEO, responsive and performance refinement.

Build complete vertical slices where possible: UI + API + database +
tests for one workflow before starting too many screens.

------------------------------------------------------------------------

## 18. Open design and product decisions

  -----------------------------------------------------------------------
  Decision                Current direction       Status
  ----------------------- ----------------------- -----------------------
  Brand name              Not decided             Open

  Exact typefaces         Editorial serif +       Open
                          neutral sans proposed   

  Logo                    Typography-only         Direction approved
                          wordmark                

  Exact palette values    Ivory/beige/espresso    Direction approved;
                                                  tokens proposed

  Photography             Editorial campaign and  Art direction open
                          product photography     

  Hero content management Admin-configurable      Open
                          campaign/collection     
                          recommended             

  Product card swatches   Optional if variant     Open
                          data and UX support it  

  Newsletter              Only with consent and   Deferred
                          delivery/unsubscribe    
                          workflow                

  Product comparison      Not in initial          Out of initial scope
                          requirements            

  Guest wishlist          Login required          Current direction

  Exchange replacement    Depends on final        Open
  order UX                backend workflow        

  Reports export formats  Not finalized           Open

  Mobile admin priority   Responsive operational  Required; exact layout
                          workflows               open
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 19. Approval checklist

-   [ ] Storefront route tree covers all required customer journeys.
-   [ ] Homepage follows editorial + category + best-seller +
    new-arrival direction.
-   [ ] Product detail covers all selected variant dimensions and
    premium product information.
-   [ ] Guest browsing and cart are supported.
-   [ ] Login is required for checkout and account/wishlist.
-   [ ] Checkout uses server quote and server-calculated totals.
-   [ ] Customer account covers orders, addresses, returns and
    notifications.
-   [ ] Trust, shipping, exchange, privacy and complaint pages are
    included.
-   [ ] Admin includes table and Kanban order views.
-   [ ] Product, inventory, payment, refund, shipment and return modules
    are covered.
-   [ ] Reports, staff roles, settings and audit log are covered.
-   [ ] Permission-aware navigation does not replace API authorization.
-   [ ] Responsive/mobile and accessibility requirements are clear.
-   [ ] API integration, caching and optimistic update rules are safe.
-   [ ] SEO, image performance and frontend test journeys are included.
-   [ ] Open visual/brand decisions remain explicit.

## 20. Approval status

**Status: Draft --- not approved for implementation yet.**

Review the storefront pages, admin modules and proposed design
direction. The exact brand name, fonts, imagery and token values can
remain open while the structural architecture is approved. Once
approved, proceed to **05 --- Development Milestones and Testing Plan**.
