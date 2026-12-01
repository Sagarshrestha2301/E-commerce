# Software Requirements Specification (SRS)
## Premium Clothing E-commerce Store for Nepal

**Document version:** 1.0 – Requirements baseline  
**Prepared:** 1 December 2026  
**Project type:** Single-brand / single-store clothing e-commerce  
**Status:** Interview completed; ready for architecture validation and MVP planning  
**Working brand name:** Not decided

---

## 1. Executive summary

The project is a mobile-first, English-language e-commerce website for a single clothing business operating in Nepal. The store will sell clothing to men and women across a broad range of styles and price points. Customers can browse products and add items to a cart without signing in, but must verify their phone number using SMS OTP before checkout.

The platform will include a premium editorial storefront and a private administration dashboard. Customers will be able to manage addresses, wishlist items, orders, returns/exchanges, complaints and product reviews. Store staff will manage products, variant-level inventory, orders, invoices, packing slips, payments, couriers, returns, refunds, promotions, reporting and staff permissions.

The initial payment methods are Cash on Delivery (COD), eSewa and Khalti. Delivery is intended to cover locations serviceable by the selected courier. Pathao and Nepal Can Move will be supported operationally through manual booking at launch; courier API automation is a later enhancement.

The proposed technical stack is Next.js, React, TypeScript and PostgreSQL. Image storage, hosting provider and SMS vendor remain open decisions.

**Launch dependency:** The owner has not yet registered the business or obtained PAN/VAT registration. The public transactional launch must be gated on business registration, PAN/VAT determination, e-commerce portal listing and confirmation of the applicable invoice/tax process. Development and staging can proceed before those steps are complete.

## 2. Goals and success outcomes

### 2.1 Business goals
- Establish an independent clothing brand with an original premium editorial design.
- Sell clothing online to customers throughout Nepal where courier service is available.
- Provide COD and online wallet payment options.
- Give the owner and staff one dashboard to operate the store end-to-end.
- Reduce manual stock errors through size-and-colour variant inventory and order-time reservations.
- Provide clear customer information, order status, complaints and return/exchange workflows.
- Allow the business to start with manual courier operations and add automation later.

### 2.2 Product goals
- Smooth mobile shopping experience.
- Accurate product variant and availability selection.
- Secure phone OTP sign-in at checkout.
- Reliable payment confirmation and order processing.
- Printable A4 customer invoice/receipt and separate packing slip.
- Auditable order, payment, inventory, return and refund records.

### 2.3 Out of scope for the first release
- Multi-vendor marketplace or seller portal.
- Native iOS/Android applications.
- Live courier GPS tracking.
- Automatic courier booking/API integration.
- Multiple storefront languages; English only at launch.
- Product video galleries; one main product photo is selected initially.
- Automated low-stock notifications.
- Customer SMS/email order notifications; website notifications only. SMS is used for OTP authentication.
- Automated purchase-order/procurement management unless added later.

## 3. Stakeholders and user roles

| Role | Responsibilities |
|---|---|
| Customer | Browse, cart, OTP login, checkout, pay, track order status, manage profile/addresses, wishlist, request cancellation/return/exchange, complain and review delivered purchases. |
| Owner | Full store control, staff creation and permissions, product/catalogue management, pricing, promotions, stock, orders, payments, delivery, finance reports and settings. |
| Staff | Access only the modules and actions granted by the owner. |
| Courier partner | External delivery provider (Pathao or Nepal Can Move); initially managed manually by staff. |
| Payment provider | eSewa or Khalti; sends payment result/transaction data for server-side verification. |
| SMS provider | Sends one-time passwords for customer phone verification. |

The store is a **single-store/list-based seller**, not a marketplace. Only the store owner and authorized staff can create or manage products.

## 4. Confirmed business and product decisions

### 4.1 Business profile
- Store model: single clothing store.
- Audience: men and women.
- Product range: mixed clothing styles and price points.
- Categories selected: tops, bottoms, dresses, traditional clothing, outerwear, sportswear and other categories.
- Brand name: undecided.
- Website language: English.
- Sales currency: Nepalese Rupees (NPR).
- Delivery territory: all Nepal locations supported by the chosen courier.

### 4.2 Product and stock model
- Product sourcing/manufacturing approach: undecided.
- Size system: configurable per product; no one-size-fits-all size list.
- Product variants: size and colour.
- Inventory: quantity tracked per exact size-colour variant.
- Product media: one main image per product at launch.
- Product presentation: rich details, material/fabric, measurements, fit information, care instructions and styling information where applicable.
- Discounts: sale price/discounts on products plus coupon codes.

### 4.3 Customer experience
- Phone number + SMS OTP authentication.
- Browsing and add-to-cart are allowed without login.
- Login/phone verification is required before checkout/place-order.
- Wishlist enabled.
- Multiple saved delivery addresses.
- Address fields: recipient name, phone, province, district, municipality/rural municipality, ward, street/tole, landmark and any additional delivery instruction.
- Customer order tracking: simple statuses only; no live courier tracking in MVP.
- Customer notifications: website/in-account notifications only, excluding OTP SMS.
- Cancellation and return requests are made through the customer account.
- Product reviews are limited to customers with a delivered order for that product.

### 4.4 Payments and delivery
- Payment methods at launch: COD, eSewa and Khalti.
- COD allowed in courier-serviceable areas.
- Delivery charges are configured by delivery zone.
- Free delivery is offered through admin-created promotional campaigns; no automatic minimum-cart threshold was selected.
- Courier options: Pathao and Nepal Can Move; staff chooses per order.
- Courier booking is manual at launch; API automation may be added later.
- COD requires a separate customer confirmation before dispatch.
- Customer cancellation is permitted until the order is handed to the courier, subject to applicable law and the published policy.
- Additional voluntary size exchange window: 3 days from delivery; store pays exchange delivery charges under the selected policy. Statutory/legal rights for defective, misdescribed or otherwise qualifying goods must not be restricted.
- Failed delivery: admin contacts the customer and can arrange another attempt.

### 4.5 Admin operations
- Owner + staff accounts.
- Staff permissions are assigned by the owner.
- Orders shown in both table and Kanban/board views.
- Simple customer-visible order statuses: Pending, Confirmed, Shipped, Delivered, with exception states for cancellation/returns as needed.
- Separate customer invoice/receipt and packing slip.
- A4 PDF printing only for MVP.
- Variant stock is reserved when an order is placed and released when an order is cancelled or expires.
- Full admin management of returns, exchanges, stock adjustments and refunds.
- No low-stock alerts.
- Full reporting: sales, revenue, discounts, refunds, inventory, courier expenses, COD settlements and product performance.
- New-order notifications in admin dashboard only.

### 4.6 Design and brand direction
- Premium editorial fashion style.
- Ivory / beige / espresso colour palette.
- Wordmark logo (brand name in typography); final name and logo artwork not yet available.
- Large fashion campaign hero banner.
- Hybrid homepage: editorial campaign plus shopping sections such as categories, new arrivals and best sellers.
- Basic product cards: image, product name and price.
- Hybrid navigation: minimal header, category navigation and prominent search.
- Classic luxury typography.
- Mobile-first responsive design.
- Inspiration from international fashion stores, while retaining original layout, branding and assets.

### 4.7 Technology decisions
- Full-stack application.
- Next.js + React frontend.
- TypeScript backend/server-side logic.
- PostgreSQL database.
- SMS API provider for OTP (provider undecided).
- eSewa + Khalti + COD in first public release (merchant onboarding required).
- Image storage provider undecided.
- Hosting provider undecided.
- Development approach: owner builds with mentoring and AI coding assistance.

### 4.8 Legal and operational status
- Business registration: not yet completed.
- PAN/VAT: neither obtained yet; tax status/registration path to be confirmed with an accountant or relevant authority.
- E-commerce listing: planned before public launch.
- Customer-visible pricing: final price inclusive of applicable taxes.
- Product information: complete product details.
- Document style: basic invoice/receipt selected, but actual format must be approved against tax and legal requirements.
- Voluntary size exchange delivery: free to customer under selected policy.
- Refund: original payment method where supported; COD refund via bank transfer with manual reconciliation.
- Reservation expiry: separate configurable expiry periods for unconfirmed COD and unpaid online-payment orders; exact durations are not yet selected.
- Complaints: website complaint form.
- Customer data: customers can view, edit and deactivate their account/profile.
- Security: daily automated database backup and staff activity/audit logging.

## 5. Scope and functional requirements

Priority labels: **MVP** = required for first public release; **P1** = important but can follow shortly after MVP; **Later** = future enhancement.

### 5.1 Public storefront

| ID | Requirement | Priority |
|---|---|---|
| FR-001 | The system shall provide a public, mobile-first English-language storefront. | MVP |
| FR-002 | The homepage shall support a campaign hero banner, curated categories, new arrivals, best sellers and promotional content. | MVP |
| FR-003 | Visitors shall be able to browse products and categories without signing in. | MVP |
| FR-004 | Visitors shall be able to search products by name and filter by available category, price, size, colour and availability where data exists. | MVP |
| FR-005 | The site shall show product cards with one main image, name and price. | MVP |
| FR-006 | Each product page shall show description, main image, category, price, discount where applicable, material, measurements, fit, care instructions, available sizes/colours, variant availability, producer/manufacturer and country of origin for imported goods where applicable. | MVP |
| FR-007 | Product pages shall clearly show delivery charges or how they are calculated, expected delivery time/range, payment methods, returns/exchange terms, cancellation terms and warranty/guarantee where applicable. | MVP |
| FR-008 | The storefront shall not offer a size-colour combination that is unavailable or out of stock. | MVP |
| FR-009 | Product pages shall display final customer-facing prices inclusive of applicable tax. | MVP |
| FR-010 | The site shall provide business information, contact/customer-service information, grievance contact, PAN/VAT details and e-commerce listing number when available. | Launch gate |
| FR-011 | The site shall provide About, Contact, Shipping/Delivery, Cancellation, Return/Exchange, Refund, Privacy, Terms and Complaint pages/sections. | MVP |

### 5.2 Customer account and authentication

| ID | Requirement | Priority |
|---|---|---|
| FR-020 | Customers shall browse and add products to cart without an account. | MVP |
| FR-021 | Customers shall verify a phone number by OTP before placing an order. | MVP |
| FR-022 | OTP shall be generated and verified on the server and shall have configurable expiry, resend cooldown, attempt limits and abuse/rate limits. | MVP |
| FR-023 | The system shall support customer profile viewing and editing. | MVP |
| FR-024 | Customers shall manage multiple saved delivery addresses. | MVP |
| FR-025 | Customers shall be able to deactivate their account through self-service. | MVP |
| FR-026 | The system shall preserve legally required transaction records even when an account is deactivated; personal data should be minimized or anonymized where legally permitted. | MVP |
| FR-027 | Customers shall have a wishlist. | MVP |
| FR-028 | The system shall show customers their order history and order details. | MVP |
| FR-029 | Customers shall receive in-site notifications for relevant order/account events. | MVP |

### 5.3 Cart and checkout

| ID | Requirement | Priority |
|---|---|---|
| FR-030 | Customers shall add, update and remove cart lines. | MVP |
| FR-031 | Each cart line shall store product, selected size, selected colour and quantity. | MVP |
| FR-032 | The system shall validate current price, variant status and stock again at checkout. | MVP |
| FR-033 | The checkout shall require a verified customer phone number. | MVP |
| FR-034 | Customers shall select a saved address or enter a new detailed Nepal address. | MVP |
| FR-035 | The system shall calculate delivery charges using configured delivery zones. | MVP |
| FR-036 | The system shall apply eligible product discounts, coupons and free-delivery promotions and show a transparent order total. | MVP |
| FR-037 | The checkout shall show line-item totals, discounts, delivery fee, applicable taxes and final amount before order placement. | MVP |
| FR-038 | The system shall let the customer choose an available payment method: COD, eSewa or Khalti. | MVP |
| FR-039 | Before final placement, the customer shall be shown and required to accept the current delivery, cancellation, return/exchange and refund terms. | MVP |

### 5.4 Product catalogue and inventory administration

| ID | Requirement | Priority |
|---|---|---|
| FR-040 | Authorized admins shall create, view, edit, publish, unpublish and archive products. | MVP |
| FR-041 | Admins shall manage categories and assign products to one or more categories as required. | MVP |
| FR-042 | Admins shall upload one main product image at launch. | MVP |
| FR-043 | Admins shall define product-specific size options rather than use one global size list. | MVP |
| FR-044 | Admins shall define colour variants for a product. | MVP |
| FR-045 | Each size-colour variant shall have a unique internal SKU or variant code and its own stock quantity. | MVP |
| FR-046 | Admins shall manage variant prices if needed, while supporting a default product price. | MVP |
| FR-047 | Admins shall update stock quantities and see stock movements/history. | MVP |
| FR-048 | Stock shall be reserved transactionally when an order is placed. | MVP |
| FR-049 | Reserved stock shall be released when an order is cancelled or expires. | MVP |
| FR-050 | The system shall prevent overselling when concurrent orders attempt to reserve the same variant. | MVP |
| FR-051 | The system shall not send low-stock alerts in the initial release. | MVP |
| FR-052 | Admins shall configure product discounts and coupon codes, including eligibility, validity dates and usage limits. | MVP |
| FR-053 | Admins shall configure free-delivery promotional campaigns with validity dates and eligibility rules. | MVP |

### 5.5 Orders and order lifecycle

| ID | Requirement | Priority |
|---|---|---|
| FR-060 | The system shall create a unique order number for every accepted order. | MVP |
| FR-061 | The order shall preserve an immutable snapshot of product name, SKU, size, colour, quantity, unit price, discount, tax treatment and delivery fee at purchase time. | MVP |
| FR-062 | Admins shall view orders in a searchable/filterable table and in a status board. | MVP |
| FR-063 | Customer-visible normal statuses shall be Pending, Confirmed, Shipped and Delivered. | MVP |
| FR-064 | The system shall support exception states/events including Awaiting Payment, Awaiting COD Confirmation, Cancelled, Expired, Delivery Failed, Return Requested, Returned, Exchange Processing and Refunded. | MVP |
| FR-065 | COD orders shall require a separate customer confirmation before dispatch. The confirmation channel/mechanism must be finalized; the initial assumption is an in-account action after order placement. | MVP; detail open |
| FR-066 | Customers may request cancellation until the order is handed to the courier, subject to applicable law and published policy. | MVP |
| FR-067 | Admins shall confirm, reject/cancel, process, pack, dispatch and mark orders delivered. | MVP |
| FR-068 | Admins shall record status changes with actor and timestamp. | MVP |
| FR-069 | The customer shall see a simple order status timeline; courier live tracking is excluded from MVP. | MVP |
| FR-070 | The system shall handle failed delivery through an admin-managed contact/retry workflow. | MVP |

### 5.6 Payment processing and reconciliation

| ID | Requirement | Priority |
|---|---|---|
| FR-080 | The system shall support COD, eSewa and Khalti. | MVP |
| FR-081 | Online payments shall be verified server-side using provider verification APIs/callbacks; a browser success redirect alone shall not mark an order paid. | MVP |
| FR-082 | Payment requests, provider transaction IDs, verification responses, payment states and timestamps shall be recorded. | MVP |
| FR-083 | Payment callbacks/webhooks shall be authenticated/validated and processed idempotently. | MVP |
| FR-084 | The system shall distinguish order status from payment status. | MVP |
| FR-085 | COD shall remain unpaid until collection is confirmed; staff shall record courier-reported collection and subsequent remittance/settlement. | MVP |
| FR-086 | Admins shall record COD amount expected, collected amount, courier fees, remittance amount, settlement date and discrepancies. | MVP |
| FR-087 | The system shall provide a refund record and support refund through the original payment method where provider support permits. COD refunds shall be recorded against a bank transfer. | MVP |
| FR-088 | The system shall issue the appropriate customer invoice/payment receipt when payment is received and preserve the associated record. | MVP |

### 5.7 Delivery and courier operations

| ID | Requirement | Priority |
|---|---|---|
| FR-090 | Admins shall configure delivery zones and the corresponding delivery charges. | MVP |
| FR-091 | Admins shall configure which zones are serviceable for COD and selected couriers. | MVP |
| FR-092 | Admins shall select Pathao or Nepal Can Move for each shipment. | MVP |
| FR-093 | Admins shall record courier booking reference/tracking ID, booking date, shipment date, expected delivery information, courier fee and COD amount. | MVP |
| FR-094 | Courier booking shall be performed manually outside the platform during MVP; the platform shall store the resulting information. | MVP |
| FR-095 | Admins shall update shipment status manually based on courier information. | MVP |
| FR-096 | The system shall support delivery retry and return-to-store recording after failed attempts. | MVP |
| FR-097 | Courier API integration and automatic tracking shall be designed as future extensions, not required for launch. | Later |

### 5.8 Invoices, receipts and packing slips

| ID | Requirement | Priority |
|---|---|---|
| FR-100 | Admins shall generate a customer invoice/receipt as a separate document from the packing slip. | MVP |
| FR-101 | The customer invoice/receipt shall show seller identity and applicable registration/tax details, order number/date, customer details, line items, quantities, prices, discounts, delivery charge, tax treatment, total, payment method and payment status as approved by the accountant. | MVP; final format approval required |
| FR-102 | The packing slip shall show order number, recipient, delivery address, contact number, product names, SKUs, sizes, colours and quantities; it should omit prices by default. | MVP |
| FR-103 | Both documents shall be downloadable/printable as A4 PDFs. | MVP |
| FR-104 | Generated documents shall retain the order-time transaction snapshot and not change if catalogue prices are later edited. | MVP |
| FR-105 | The system shall provide a payment receipt when payment is collected/received; for COD, the payment receipt is issued after collection is confirmed, while the order confirmation/document is available earlier. | MVP |

### 5.9 Returns, exchanges and refunds

| ID | Requirement | Priority |
|---|---|---|
| FR-110 | Customers shall submit return/exchange requests from their account. | MVP |
| FR-111 | Return/exchange requests shall reference the relevant order and order item and capture reason, description and optional evidence images. | MVP |
| FR-112 | The system shall support the store's additional three-day voluntary size-exchange window from delivery, subject to published eligibility conditions. | MVP |
| FR-113 | The store shall bear delivery charges for eligible voluntary size exchanges, per the selected policy. | MVP |
| FR-114 | Legal return/refund rights for goods that do not match the product description, are defective, or otherwise qualify under applicable law shall not be restricted by the voluntary three-day exchange policy. | MVP / compliance |
| FR-115 | Admins shall approve/reject requests with a recorded reason and timestamp. | MVP |
| FR-116 | Admins shall record pickup/return receipt, inspection outcome, exchange shipment, stock disposition and refund. | MVP |
| FR-117 | A returned item shall not automatically return to sellable stock until staff records its condition and disposition. | MVP |
| FR-118 | Refunds shall use the original method where supported; COD refunds shall be recorded as bank transfers. | MVP |

### 5.10 Reviews and complaints

| ID | Requirement | Priority |
|---|---|---|
| FR-120 | A customer may review a product only if the customer has a delivered order containing that product. | MVP |
| FR-121 | Reviews shall be associated with the customer and order item to support verification. | MVP |
| FR-122 | Admins shall be able to moderate/remove abusive or unlawful review content, with audit history. | MVP |
| FR-123 | The storefront shall provide a complaint/grievance form. | MVP |
| FR-124 | Complaint submission shall create a reference number and send an in-site acknowledgement. | MVP |
| FR-125 | Admins shall manage complaint status, assign responsibility, record investigation and provide a written response. | MVP |
| FR-126 | The complaint workflow shall support investigation and a decision/response within 15 days of receipt, with internal reminders/escalation. | MVP / compliance |

### 5.11 Admin, staff and reporting

| ID | Requirement | Priority |
|---|---|---|
| FR-130 | The owner shall create, deactivate and manage staff accounts. | MVP |
| FR-131 | The owner shall assign custom permissions by module/action to each staff account. | MVP |
| FR-132 | The dashboard shall show new-order notifications in the admin interface. | MVP |
| FR-133 | The dashboard shall provide sales, revenue, discounts, refunds, inventory, courier expense, COD settlement and product-performance reports. | MVP |
| FR-134 | Reports shall support useful date ranges and filtering. | MVP |
| FR-135 | Important staff actions shall be recorded in an audit log with actor, action, target record and timestamp. | MVP |
| FR-136 | The system shall support exports for operational/financial reports if needed; exact export formats are an open decision. | P1 |
| FR-137 | The admin shall not receive low-stock notifications in the initial version. | MVP |

## 6. Key business rules

1. **Single seller:** All products belong to the store; no third-party seller onboarding or vendor payout feature.
2. **Guest browsing:** Browsing and cart operations do not require login. Checkout does.
3. **OTP:** OTP must be generated and verified on the server. Never store OTP in plaintext longer than operationally necessary; enforce expiry, resend and attempt controls.
4. **Variant-level stock:** Stock is tracked per product-size-colour combination. A customer cannot purchase more than available stock.
5. **Reservation on order placement:** A successful order creation reserves its selected variants in a database transaction. Reservation expiry is separate for (a) unpaid online payments and (b) COD orders awaiting customer confirmation.
6. **Expiry behaviour:** On expiry, an unpaid/unconfirmed order is cancelled/expired and its stock reservation is released. Exact timeout values must be configured before launch.
7. **Payment verification:** Only a successful server-side payment verification makes an online order paid. The order and payment state must remain separately represented.
8. **COD:** COD orders require a separate customer confirmation before dispatch. COD is not treated as paid until collection is recorded.
9. **Delivery pricing:** Delivery fee is determined by an admin-configured zone rule. Eligible free-delivery campaigns may waive the fee.
10. **Promotion precedence:** If product discount, coupon and free-delivery campaign overlap, the checkout must display the exact calculation and enforce configurable stacking/eligibility rules. The default stacking policy remains to be decided.
11. **Price snapshot:** An order stores the price and terms accepted at checkout; later product/coupon changes must not rewrite historical orders.
12. **Cancellation:** Customer cancellation is available before courier handover. Admin may cancel for operational reasons, with reason recorded.
13. **Customer-visible states:** Normal flow is Pending → Confirmed → Shipped → Delivered. Cancellation, failure, return and refund exceptions remain visible where relevant.
14. **Packing slip:** Separate from the customer invoice and omits price by default.
15. **Exchange:** Additional voluntary size exchange within three days of delivery; eligible exchange delivery is free to the customer. Detailed condition/eligibility rules must be published and legally reviewed.
16. **Mandatory legal rights:** Published store policy must not exclude statutory return/refund rights for misdescribed, defective, late or otherwise qualifying goods.
17. **Refunds:** Original method where supported; COD refunds via bank transfer, recorded by staff.
18. **Reviews:** Review permission only after a delivered order containing the reviewed item.
19. **Complaint handling:** Each complaint is registered, acknowledged and resolved/responded to through a tracked workflow; target statutory response period is 15 days.
20. **Data rights:** Customers can access, edit and deactivate personal account information. Deactivation does not erase records that must be retained under applicable laws.
21. **Delivery responsibility:** The store remains responsible to the buyer for fulfilment even when a courier is used.
22. **Customer notifications:** Website notifications only. SMS is reserved for authentication OTP in MVP.

## 7. Proposed user journeys

### 7.1 Customer purchase journey
1. Visit homepage and browse categories/search.
2. Open product page, inspect description, price, sizes and colours.
3. Select a size-colour variant and quantity.
4. Add to cart; cart is available without login.
5. Proceed to checkout and verify phone by OTP or sign in.
6. Select/add delivery address.
7. System validates inventory and calculates delivery/promotion/tax totals.
8. Select COD, eSewa or Khalti; review order terms and place order.
9. System creates order and reserves stock.
10. For COD, customer completes separate order confirmation. For online payment, provider payment is verified server-side.
11. Customer sees order status in account; receives in-site notifications.
12. After delivery, customer may submit an eligible review or request return/exchange.

### 7.2 Admin order-to-delivery journey
1. New order appears in dashboard notification and order table/board.
2. Admin checks variant stock, customer details, address, payment state and COD confirmation.
3. Admin confirms the order and prepares items.
4. Admin generates A4 invoice/receipt as appropriate and a separate packing slip.
5. Admin packs the order and manually books Pathao or Nepal Can Move.
6. Admin records courier, tracking/reference, fee and COD amount.
7. Admin marks order Shipped; customer sees simple status.
8. Admin records delivery outcome. For COD, record collection and later courier settlement.
9. If delivery fails, admin contacts customer and records retry/return outcome.

### 7.3 Return/exchange journey
1. Customer submits an in-account request against a delivered order item.
2. System checks the voluntary three-day exchange window where applicable, without blocking statutory rights.
3. Admin reviews request and records approval/rejection and reason.
4. Admin arranges return/pickup, inspects item and records condition/disposition.
5. Admin performs exchange or refund; updates stock only after inspection.
6. System updates customer-visible request/order history and records any payment refund.

## 8. Proposed technical architecture

### 8.1 Architecture style
A **modular monolith** is recommended for the first release: one full-stack Next.js application, with explicit domain modules and PostgreSQL. This minimizes deployment complexity while preserving boundaries that can be extracted later if scale requires it.

### 8.2 Proposed technology
- Frontend: Next.js + React + TypeScript.
- Backend: Next.js server-side modules/API routes/server actions as appropriate; TypeScript.
- Database: PostgreSQL.
- ORM: Prisma is a candidate, not yet approved.
- Validation: shared server-side schemas for request validation and business rules.
- Image storage: undecided; choose object storage or a managed image service rather than relying on ephemeral application-server disk.
- Hosting: undecided; evaluate managed hosting, database region/latency, backups, cost, Nepal customer performance and deployment operations.
- SMS provider: undecided; compare Nepal network reach, delivery reliability, API documentation, pricing, sender identity and delivery reports.
- Payments: official merchant integrations for eSewa and Khalti; COD handled internally.
- Courier: manual Pathao/Nepal Can Move operations initially.

### 8.3 Suggested backend modules
1. Authentication and OTP
2. Customer profiles and addresses
3. Catalogue, categories and product variants
4. Inventory and stock reservations
5. Cart and wishlist
6. Pricing, coupons and delivery promotions
7. Checkout and orders
8. Payments and reconciliation
9. Shipping/courier operations
10. Invoices, receipts and packing slips
11. Returns, exchanges and refunds
12. Reviews and complaints
13. Admin users, roles and permissions
14. Notifications and audit logs
15. Reporting and exports
16. Store configuration and legal content

### 8.4 Suggested database entities

| Entity | Purpose / key relationships |
|---|---|
| User | Customer or staff identity; phone, role/status, authentication metadata. |
| CustomerProfile | Customer-facing name and profile details. |
| Address | Multiple saved Nepal delivery addresses per customer. |
| StaffRole / Permission | Owner-managed staff role/permission assignments. |
| Product | Product title, slug, description, category, material, fit, care, main image, published state. |
| Category | Product category and hierarchy. |
| ProductVariant | Product + size + colour + SKU + price override (optional). |
| InventoryBalance | Available/reserved quantity per variant. |
| InventoryMovement | Append-only stock adjustment, reservation, release, sale and return movements. |
| Cart / CartItem | Customer/session cart and selected variants. |
| WishlistItem | Customer saved product. |
| Coupon / Promotion | Product discounts, coupon codes and free-delivery campaigns. |
| DeliveryZone / DeliveryRate | Serviceable areas and configured charges. |
| Order / OrderItem | Order header and immutable line snapshots. |
| StockReservation | Reserved variant quantity, expiry, reason and release state. |
| Payment / PaymentEvent | Payment state, provider references, callbacks and verification. |
| Shipment | Courier, booking reference, tracking ID, COD amount, fee and status history. |
| Invoice / PaymentReceipt | Generated document metadata and transaction relation. |
| PackingSlip | Packing document metadata. |
| ReturnRequest / ReturnItem | Customer return/exchange request and admin decisions. |
| Refund | Refund method, amount, provider/bank reference and status. |
| Review | Verified review tied to delivered order item. |
| Complaint | Complaint reference, message, status, assignment, deadline and response. |
| Notification | In-site customer/admin notifications. |
| AuditLog | Sensitive admin action history. |
| StoreSetting | Tax display settings, policies, reservation durations, delivery rules and contact details. |

### 8.5 Important data integrity constraints
- Unique SKU per product variant.
- Unique order number.
- One reservation row per order-item/variant allocation, with explicit state and expiry.
- Inventory decrement/reserve must be atomic and protected against race conditions.
- Provider payment transaction IDs must be unique/idempotent.
- Order items must store immutable snapshots; never rely on the current Product price to render historical invoices.
- Staff actions on payment, refund, stock, order and permissions must be audited.
- Monetary values must use fixed-precision decimal or integer minor units, never floating-point arithmetic.

## 9. Non-functional requirements

| ID | Requirement |
|---|---|
| NFR-001 Responsive design | Shopping and checkout must work on common mobile, tablet and desktop screen sizes; mobile-first priority. |
| NFR-002 Security | Enforce server-side authorization for every admin action and sensitive business operation. |
| NFR-003 Authentication | OTP expiry, resend cooldown, attempt limits, abuse protection and secure session handling are required. |
| NFR-004 Payment integrity | Verify payments server-side; validate callbacks and make processing idempotent. Never trust the browser redirect as proof of payment. |
| NFR-005 Data protection | Protect customer personal information in transit and at rest where supported; restrict staff access by permission. |
| NFR-006 Backups | Automated daily PostgreSQL backups with documented restore procedure and periodic restore testing. |
| NFR-007 Auditability | Log staff actions affecting orders, stock, payments, refunds, permissions and store settings. |
| NFR-008 Reliability | Failed external provider calls must not create duplicate orders, duplicate payments or duplicate stock changes. |
| NFR-009 Consistency | Use database transactions for checkout, inventory reservation, payment state transitions and refunds. |
| NFR-010 Accessibility | Forms, labels, keyboard navigation, contrast and error messages should support accessible use. |
| NFR-011 Performance | Product imagery should be optimized; pages should avoid unnecessary client JavaScript and query inefficiency. Exact numeric performance targets to be set during implementation. |
| NFR-012 Maintainability | Use typed modules, validation, automated tests, environment separation and documented setup/deployment steps. |
| NFR-013 Recovery | Document restore, payment reconciliation and order recovery procedures. |
| NFR-014 Privacy | Collect only necessary personal data and define retention/deactivation rules with legal/accounting advice. |

## 10. External integrations and dependencies

| Integration | MVP approach | Dependency / open item |
|---|---|---|
| eSewa | Merchant payment API + server-side verification | Merchant account, credentials, test/live integration approval. |
| Khalti | Merchant payment API + server-side lookup/verification | Merchant onboarding, credentials and test/live approval. |
| SMS OTP | Nepal SMS provider API | Select provider after coverage, delivery and pricing comparison. |
| Image storage | Cloud object/image storage | Select provider and retention/backup policy. |
| Pathao | Manual booking and data entry | Merchant account, service area and current fees/terms. |
| Nepal Can Move | Manual booking and data entry | Merchant account, service area and current fees/terms. |
| Hosting | Managed hosting + managed PostgreSQL candidate | Choose after cost, region, backups, uptime and operational comparison. |

## 11. Nepal compliance and launch gates

This section is a product/engineering checklist, not legal or tax advice. The owner should confirm the exact business form, tax treatment and invoice design with the relevant authorities and a qualified Nepali accountant/legal adviser.

### 11.1 Required before public transactional launch
1. Register the business as an eligible firm/company/institution and confirm its permitted trading activity.
2. Obtain PAN; confirm with an accountant whether VAT registration is also required for this business and its turnover/activity.
3. Establish the online platform and complete the Department of Commerce, Supplies and Consumer Protection e-commerce listing process; obtain the listing number.
4. Add the required business identity, registration, PAN/VAT, contact/customer-service, grievance and e-commerce listing details to the website.
5. Confirm the correct invoice and payment-receipt format for the actual registration/tax status. The selected “basic” invoice style is a visual preference only and must not omit legally required fields.
6. Publish clear product disclosures, final tax-inclusive prices, delivery charges/times, payment options, return/exchange/cancellation/refund terms and complaint process.
7. Ensure the complaint workflow registers complaints, acknowledges them and supports investigation and a written decision/response within the statutory period.
8. Publish a privacy policy and implement account access, edit and deactivation controls while preserving legally required records.
9. Confirm current consumer-protection requirements for returns/refunds, product descriptions, advertisements, delivery and records.

### 11.2 Product disclosure data to support
The product data model/content editor should support, where applicable:
- Product name, nature, design, image and specifications.
- Final selling price inclusive of applicable tax.
- Additional delivery/transfer charges.
- Precautions or care/use information.
- Delivery time/date or expected delivery window.
- Accepted payment methods.
- Warranty/guarantee duration and conditions, if provided.
- Producer/manufacturer details.
- Country of production/processing for imported goods.
- Post-purchase conditions.
- Returnability and return conditions/duration.
- Whether cancellation is possible before dispatch and how.
- Manufacture/expiry details when relevant to the goods.
- Clear key contractual terms.
- Review, rating, grievance and feedback mechanism.

### 11.3 Legal policy principle
The store's voluntary three-day size-exchange offer and free exchange delivery must be written as an additional customer benefit. They must not be used to deny or shorten mandatory rights where an item is defective, materially inconsistent with its description, delivered later than agreed, or otherwise returnable under applicable law.

## 12. Open decisions and assumptions

These items are intentionally not invented. They should be settled before the affected feature is implemented or before launch.

| ID | Open decision | Why it matters | Suggested owner / timing |
|---|---|---|---|
| OD-01 | Brand name, domain and final wordmark | Branding, URL, legal identity and payment merchant setup. | Owner; before branding launch. |
| OD-02 | Business legal form and registration authority | Required for e-commerce operation/listing. | Owner + accountant/legal adviser; launch blocker. |
| OD-03 | PAN/VAT status and tax applicability | Determines pricing configuration and invoice format. | Owner + accountant; launch blocker. |
| OD-04 | E-commerce listing process and listing number | Required disclosure and launch compliance. | Owner; launch blocker. |
| OD-05 | Reservation expiry duration for unpaid online orders | Prevents inventory from being held indefinitely. | Owner; before checkout implementation. |
| OD-06 | Reservation expiry duration for unconfirmed COD orders | Defines how long COD stock is held. | Owner; before checkout implementation. |
| OD-07 | COD confirmation mechanism | User selected separate confirmation, but exact flow/channel is not defined. | Product owner; before checkout implementation. |
| OD-08 | Delivery-zone definitions and prices | Required for reliable checkout totals. | Owner; before launch. |
| OD-09 | Free-delivery promotion stacking/eligibility rules | Avoids unexpected discount combinations. | Owner; before promotion implementation. |
| OD-10 | Return/exchange condition details | Tags, unworn status, packaging, proof, pickup flow and statutory exceptions. | Owner + legal adviser; before policy publication. |
| OD-11 | Invoice format and tax fields | “Basic” selected, but legal/tax format must be approved. | Accountant; launch blocker. |
| OD-12 | OTP SMS provider | Coverage, reliability, sender and cost. | Technical owner; before auth testing. |
| OD-13 | Image storage provider | Cost, image delivery, access control and reliability. | Technical owner; before product upload implementation. |
| OD-14 | Hosting and database provider/region | Cost, latency, backups, deployment and recovery. | Technical owner; before deployment. |
| OD-15 | Product sourcing and cost-price tracking | Determines whether purchase/procurement and gross-margin reporting are needed. | Owner; before reporting design. |
| OD-16 | Refund SLA and exact operational steps | Necessary to give consistent customer expectations. | Owner/accountant; before policy publication. |
| OD-17 | Report exports and accounting reconciliation format | May be needed by accountant/operations. | Owner/accountant; P1. |
| OD-18 | Staff permission matrix | Determines the permissions for owner, manager and operational staff. | Owner; before staff onboarding. |

## 13. MVP release plan

### Phase 0 — Business readiness and decisions
- Choose business name and domain.
- Select business registration form and complete registration.
- Obtain PAN and determine VAT applicability.
- Confirm e-commerce listing process and required disclosures.
- Confirm invoice/tax format with accountant.
- Select OTP provider, image storage and hosting.
- Confirm zone charges, reservation expiry and exchange conditions.

### Phase 1 — Foundation
- Create Next.js + TypeScript application and PostgreSQL database.
- Define environment separation, deployment workflow, logging and backups.
- Implement authentication, OTP and role-based access.
- Build customer profile and address management.
- Build admin user and permission management.

### Phase 2 — Catalogue and shopping
- Categories, products, size/colour variants and image storage.
- Variant inventory, cart and wishlist.
- Search, filters and product pages.
- Mobile-first editorial storefront.

### Phase 3 — Checkout and payment
- Delivery zones and shipping fee calculations.
- Discounts, coupons and free-delivery promotions.
- Stock reservations and expiry processing.
- COD confirmation flow.
- eSewa/Khalti merchant integration and server verification.

### Phase 4 — Admin fulfilment
- Order table and Kanban board.
- Basic order statuses and exception handling.
- A4 invoice/receipt and packing slip PDFs.
- Manual courier booking, shipment details and COD reconciliation.
- In-site customer/admin notifications.

### Phase 5 — Returns, support and reporting
- Cancellation, returns, exchanges and refunds.
- Verified product reviews.
- Complaint form and 15-day grievance workflow.
- Full operational reports and audit logs.

### Phase 6 — Compliance and public launch
- Complete business, tax and e-commerce listing gates.
- Verify store disclosures and policies.
- Test all payment, stock, invoice and delivery edge cases.
- Perform backup restore test and security review.
- Launch only after required business and merchant credentials are active.

## 14. Acceptance criteria for MVP

The MVP is considered ready for public launch only when all applicable criteria pass:

### Customer storefront and checkout
- A visitor can browse the site on a phone without logging in.
- A visitor can add a size-colour variant to cart without logging in.
- Checkout requires phone OTP verification.
- The customer can select or create a complete Nepal delivery address.
- Checkout shows product totals, discounts, delivery charge, applicable tax and final payable amount before order placement.
- Out-of-stock variants cannot be purchased.
- The customer can place COD, eSewa and Khalti orders, subject to provider live approval.
- A browser redirect alone cannot mark an online payment as successful.

### Inventory and orders
- Creating an order reserves exact variant stock atomically.
- Concurrent checkout attempts cannot oversell the same stock.
- Expired/cancelled orders release reserved stock exactly once.
- COD cannot be dispatched before the separate customer confirmation.
- Customer sees the simple status timeline and relevant exception statuses.
- Admin can view and manage orders in both table and board views.

### Admin and documents
- Owner can create staff and assign permissions.
- Staff cannot access actions outside their permission set.
- Admin can create/edit/publish products and manage size-colour stock.
- Admin can generate a separate A4 invoice/receipt and packing slip.
- Historical documents retain the order-time price and item data.
- Admin can record courier, tracking/reference, fee, COD expected/collected and settlement details.

### Returns, complaints and reviews
- Customer can submit an eligible return/exchange request from their account.
- Admin can approve/reject and record inspection, exchange or refund.
- Returned stock is not made sellable until inspected and disposition is recorded.
- Only customers with delivered orders containing the product can review it.
- Complaint form creates a traceable complaint and the admin system supports acknowledgement and response within 15 days.

### Operations and security
- Daily automated backups run and a restore test is documented.
- Sensitive staff actions are audited.
- Customer profile data can be viewed/edited/deactivated by the customer.
- Payment and OTP secrets are kept out of source control and browser code.
- The public site displays required business, tax, listing, delivery, payment, cancellation, return and complaint disclosures before transactional launch.

## 15. Source references and compliance notes

Primary legal reference checked for this baseline:

- Government of Nepal, Nepal Law Commission, **Electronic Commerce Act, 2081 (2025)**, published 16 March 2025. Relevant areas include Section 3 (eligible registered business), Section 4 (platform and business disclosures), Section 5 (Department e-commerce listing), Section 6 (product disclosures), Section 7 (terms/contract), Section 8 (invoice and payment receipt), Section 9 (delivery), Section 10 (return), Section 12 (personal information), Section 15 (list-based seller responsibilities), and Section 33 (grievance management and 15-day decision/response).
  - Official source: https://giwmscdnone.gov.np/media/files/E-Commerce%20Act%2C%202081_yr7k9o5.pdf
- Inland Revenue Department FAQ (PAN/VAT registration questions): https://ird.gov.np/faq/?gid=98

**Interpretation note:** This SRS translates the cited law into software requirements. It does not determine the user's business registration category, whether VAT registration is required, or the final statutory invoice format. Those items require confirmation with the Inland Revenue Department, Department of Commerce, Supplies and Consumer Protection, and/or a qualified Nepali accountant/legal adviser.

---

## Appendix A — Requirement traceability to interview answers

All confirmed requirements in Sections 4–7 trace to the eight completed interview rounds:
- Round 1: store model, audience, clothing range, pricing, customer authentication rule, delivery territory, language and premium positioning.
- Round 2: categories, product-specific sizes, size/colour variants, variant stock, one image, rich product data and promotions.
- Round 3: OTP, guest cart, wishlist, multiple addresses, Nepal address detail, status-only tracking, in-site notifications, account-based returns/cancellations and verified reviews.
- Round 4: COD/eSewa/Khalti, serviceable COD coverage, zone charges, free-delivery promotions, Pathao/Nepal Can Move, manual courier process, COD confirmation, cancellation before dispatch, three-day additional size exchange and retry for failed delivery.
- Round 5: owner/staff, table and board views, simple statuses, separate documents, A4, stock reservation, admin return handling, no low-stock alerts, full reports, dashboard notifications and custom permissions.
- Round 6: editorial style, ivory palette, wordmark, campaign banner, hybrid homepage, basic cards, hybrid navigation, classic typography, mobile-first and international fashion inspiration.
- Round 7: full-stack, Next.js, TypeScript, PostgreSQL, SMS API, both wallet payments, undecided image storage/hosting, mixed development approach and backend experience.
- Round 8: registration/PAN/VAT not yet done, listing before launch, tax-inclusive price display, complete product information, basic invoice preference, free eligible exchange delivery, original-method refunds, separate reservation expiry, complaint form, self-service profile and daily backups/audit logging.

## Appendix B — Decisions that must not be silently changed

- Do not convert the single-store project into a marketplace.
- Do not require login merely to browse or add to cart.
- Do require phone OTP before checkout/order placement.
- Do track stock by product-size-colour variant.
- Do not assume all products share the same size list.
- Do not replace the selected one-image MVP with a multi-image requirement without approval.
- Do not introduce live courier tracking into MVP.
- Do not remove COD or eSewa/Khalti from the target launch scope without an explicit decision.
- Do not treat COD as paid before collection is verified.
- Do not reduce mandatory consumer return/refund rights to the voluntary three-day size-exchange policy.
- Do not launch transactional e-commerce before required registration/listing and tax/invoice checks are complete.
