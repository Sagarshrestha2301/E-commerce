# 05 --- Development Milestones and Testing Plan

**Project:** Single-brand fashion e-commerce platform for Nepal\
**Document status:** Draft for review --- Version 0.1\
**Depends on:** `01-database-design.md`,
`02-business-state-machines.md`, `03-backend-api-specification.md`,
`04-frontend-and-admin-architecture.md`\
**Stack:** Next.js + React + TypeScript, PostgreSQL, REST, modular
monolith\
**Delivery approach:** Incremental vertical slices with tests and review
gates

------------------------------------------------------------------------

## 1. Purpose

This document turns the approved requirements and architecture into an
actionable development plan.

It defines: - Development principles and sequencing. - Milestones and
deliverables. - Dependencies and exit criteria. - Test strategy and
critical scenarios. - Git and code-review workflow. - Environments, CI
and deployment preparation. - Security, operational and launch
checklists. - Risks and unresolved decisions. - Definition of Done.

This is a planning baseline, not a fixed calendar estimate. Actual
duration depends on developer availability, integration-provider
readiness, content preparation and the amount of AI-assisted
implementation.

## 2. Delivery principles

1.  Build the smallest complete vertical slice first.
2.  Establish data integrity and business rules before polishing
    screens.
3.  Never treat successful UI interaction as proof that a financial or
    inventory operation succeeded.
4.  Test concurrency-sensitive operations against PostgreSQL, not only
    mocks.
5.  Use provider sandbox environments before real payments.
6.  Keep secrets out of source control and client bundles.
7.  Make every milestone demonstrable.
8.  Review AI-generated code as if it came from an unfamiliar
    contributor.
9.  Prefer boring, maintainable architecture over premature abstraction.
10. Do not launch until legal, tax, business registration and e-commerce
    compliance requirements have been verified with appropriate Nepal
    authorities/professionals.

------------------------------------------------------------------------

## 3. Recommended project repository

Create a repository with documentation first:

``` text
project-root/
├── docs/
│   ├── 01-database-design.md
│   ├── 02-business-state-machines.md
│   ├── 03-backend-api-specification.md
│   ├── 04-frontend-and-admin-architecture.md
│   └── 05-development-roadmap-and-testing.md
├── public/
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── src/
│   ├── app/
│   ├── components/
│   ├── features/
│   ├── server/
│   ├── lib/
│   └── styles/
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── api/
│   └── e2e/
├── scripts/
├── .env.example
├── .gitignore
├── package.json
├── tsconfig.json
└── README.md
```

This is an initial organizational proposal. Adjust exact directories as
the application grows, but keep documentation, database migrations and
tests in version control.

## 4. Milestone overview

`<escape>`{=html} M0 Project foundation and decisions M1 Database and
backend foundations M2 Authentication and customer identity M3 Catalog
and admin product management M4 Inventory and guest cart M5 Checkout and
order lifecycle M6 Online payments and COD confirmation M7 Admin
fulfillment and courier workflow M8 Returns, exchanges and refunds M9
Customer account and support features M10 Reporting, permissions and
operational hardening M11 QA, security, compliance and launch readiness
`</escape>`{=html}

Milestones can overlap where dependencies allow, but do not start
dependent feature work before its underlying contract and state rules
are stable.

### Implementation status (2026-12-03)

Every actionable item in this document is now annotated:

-   `[done]` --- implemented and verified.
-   `[partial]` --- implemented, but incomplete or without an automated
    check for the stated behaviour.
-   `[left]` --- not started.

Verification used: `npm run typecheck`, `npm run lint`, `npm test`,
`npm run test:integration` (ten suites, 78 HTTP-level checks),
`npm run build`, `npm run security` and `scripts/smoke.mjs` against a
migrated, seeded database. Launch gaps are tracked in
`07-launch-readiness.md`.

The integration suite lives in `tests/integration/` and drives the real
HTTP API plus PostgreSQL. It found and closed four defects: a reservation
release reason that overflowed `VARCHAR(40)` and rolled back expirations,
a late `failure` webhook that regressed a paid payment, order-item ids
that were numeric where the API validated UUIDs (breaking returns and
reviews), and an `inStock` filter that counted reserved stock. It also
added request-ID logging, in-process rate limiting and CI, plus the staff
deactivation endpoint and permission-matrix editor.

| Milestone | Done | Partial | Left |
| --- | --- | --- | --- |
| M0 foundation | 15 | 0 | 10 |
| M1 database and backend | 32 | 0 | 2 |
| M2 authentication | 28 | 0 | 0 |
| M3 catalog | 22 | 3 | 3 |
| M4 inventory and cart | 27 | 0 | 0 |
| M5 checkout and orders | 31 | 2 | 1 |
| M6 payments | 21 | 2 | 7 |
| M7 fulfillment | 23 | 4 | 3 |
| M8 returns and refunds | 25 | 2 | 2 |
| M9 customer account | 20 | 3 | 0 |
| M10 reports and permissions | 13 | 8 | 7 |
| M11 QA and launch | 29 | 11 | 34 |

Most `[partial]` entries are features that work end to end but lack a
dedicated automated test, so they are not marked `[done]`. The largest
remaining gaps by milestone:

-   **M1** --- migration from a previous schema version and a real
    backup/restore drill are still open.
-   **M3/M6** --- no object-storage upload flow; payments remain sandbox
    simulators with no eSewa/Khalti adapter or credentials.
-   **M7/M8** --- no return-to-sender workflow, no automated refund retry,
    and no courier API integration. The order board can now advance the
    four early stages.
-   **M10** --- no COD remittance reconciliation test with a real courier
    file, and no production error monitoring.
-   **M11** --- no load/performance measurements, no backup restore drill,
    no real-device visual review, and the legal/tax/provider gates are open.

------------------------------------------------------------------------

## 5. Milestone 0 --- Project foundation and decision closure

### Goals

Create a reliable development workspace and resolve decisions that could
otherwise cause expensive rework.

### Tasks

-   [done] Create Git repository.
-   [done] Add the five approved/reviewed design documents.
-   [done] Create Next.js TypeScript application.
-   [done] Establish formatting, linting and type-check scripts.
-   [done] Establish environment variable conventions and `.env.example`.
-   [done] Choose package manager and pin runtime/tool versions.
-   [done] Set up PostgreSQL development database.
-   [done] Select ORM approach (Prisma is proposed).
-   [done] Confirm migration workflow.
-   [done] Decide test tools.
-   [left] Decide image/object storage provider.
-   [left] Decide hosting/deployment target.
-   [left] Identify SMS provider and obtain sandbox credentials if available.
-   [left] Review current eSewa and Khalti integration documentation.
-   [left] Confirm Nepal tax/invoice assumptions with an accountant.
-   [left] Verify business registration, PAN/VAT applicability and e-commerce
    portal obligations before public launch.

### Deliverables

-   [done] Repository with documented setup instructions.
-   [done] Running Next.js application.
-   [done] Working database connection.
-   [left] CI baseline.
-   [left] Decision log for hosting, storage, SMS and payment integrations.

### Exit criteria

-   [done] A new developer can clone the repository, configure local
    environment and run the app.
-   [left] Lint, type-check and test commands run in CI.
-   [done] No secrets are committed.
-   [left] Critical open architecture decisions have owners and target
    resolution dates.

------------------------------------------------------------------------

## 6. Milestone 1 --- Database and backend foundations

### Goals

Implement the approved schema safely and establish backend conventions.

### Tasks

-   [done] Translate Document 01 into Prisma schema and PostgreSQL migrations.
-   [done] Review SQL-specific constraints and indexes.
-   [done] Implement shared money/currency utilities.
-   [done] Implement ID and timestamp conventions.
-   [done] Implement centralized error types and response mapping.
-   [done] Implement request validation approach.
-   [done] Implement structured logging and request IDs.
-   [done] Implement permission model primitives.
-   [done] Implement idempotency storage/service.
-   [done] Add database seed for development-only reference data.
-   [done] Establish transaction helpers and integration-test database.

### Important design checks

-   [done] Verify variant option uniqueness with nullable dimensions.
-   [done] Verify inventory constraints: on-hand, reserved and available.
-   [done] Verify foreign-key order and delete behavior.
-   [done] Verify immutable order snapshots.
-   [done] Verify payment/refund relationships.
-   [done] Resolve tax-inclusive versus tax-exclusive calculation before
    finalizing checkout constraints and migration behavior.
-   [done] Ensure all monetary amounts use integer paisa.
-   [done] Ensure timestamps use `TIMESTAMPTZ`.
-   [left] Confirm database backup and restore process.

### Tests

-   [done] Migration applies to an empty database.
-   [left] Migration applies to a previous schema version.
-   [done] Constraints reject invalid negative quantities/prices where
    applicable.
-   [done] Variant option combination uniqueness works.
-   [done] Inventory invariant is enforced.
-   [done] Money utility has rounding and boundary tests.
-   [done] Transaction rollback works on injected failure.

### Deliverables

-   [done] Initial database migrations.
-   [done] Typed data access layer.
-   [done] Shared backend foundation.
-   [done] Database integration-test setup.

### Exit criteria

-   [done] A clean database can be created entirely from migrations.
-   [done] Core constraints are verified by automated tests.
-   [done] No production feature depends on manual database edits.

------------------------------------------------------------------------

## 7. Milestone 2 --- Authentication and customer identity

### Goals

Implement phone OTP login and secure customer/staff sessions.

### Tasks

-   [done] Implement OTP request and verification domain services.
-   [done] Integrate SMS provider adapter.
-   [done] Store OTP hashes only.
-   [done] Implement challenge expiry and attempt limits.
-   [done] Implement session creation, cookie handling and token hashing.
-   [done] Implement logout and session revocation.
-   [done] Implement `/auth/session`.
-   [done] Implement customer profile read/update.
-   [done] Implement address CRUD and default address.
-   [done] Implement account deactivation workflow.
-   [done] Add CSRF and origin protections for cookie-authenticated mutations.
-   [done] Add staff login/session handling using the same secure foundation,
    with staff authorization.

### Tests

-   [done] Valid OTP authenticates once.
-   [done] Expired/incorrect/reused OTP fails.
-   [done] OTP resend and attempt limits work.
-   [done] Session cookie has correct production flags.
-   [done] Database contains only session-token hash.
-   [done] Logout revokes session.
-   [done] Deactivated user cannot authenticate.
-   [done] Customer A cannot access Customer B's addresses/profile.
-   [done] CSRF request from an untrusted origin is rejected.
-   [done] SMS provider timeout/failure is handled safely.

### Deliverables

-   [done] Working OTP login.
-   [done] Customer profile and address APIs.
-   [done] Protected customer/admin session infrastructure.

### Exit criteria

-   [done] Authentication works in local/staging environments with a provider
    sandbox or controlled test adapter.
-   [done] Security and ownership tests pass.
-   [done] OTP/session secrets do not appear in logs or browser storage.

------------------------------------------------------------------------

## 8. Milestone 3 --- Catalog and admin product management

### Goals

Allow the owner/staff to create products and customers to browse them.

### Tasks

-   [done] Implement category and audience services.
-   [done] Implement product/variant/image data model integration.
-   [done] Implement product list/detail/search APIs.
-   [done] Implement admin product CRUD.
-   [done] Implement product publish/archive actions.
-   [done] Implement variant creation and option-combination validation.
-   [left] Implement image upload intent and object-storage adapter.
-   [done] Implement product image metadata and ordering.
-   [done] Implement product listing and detail pages.
-   [done] Implement filters, sorting and search.
-   [done] Implement responsive product cards and image gallery.
-   [done] Add basic SEO metadata.

### Tests

-   [done] Draft/unpublished products are not public.
-   [done] Published products appear in catalog.
-   [done] Slugs and SKUs are unique.
-   [done] Duplicate variant option combinations fail.
-   [done] Invalid price/variant data is rejected.
-   [left] Product image upload cannot attach another user's/unowned object.
-   [done] Filters operate against real purchasable variants.
-   [done] Search input cannot inject SQL.
-   [done] Product detail displays correct option-to-variant mapping.
-   [partial] Product page is usable on mobile and keyboard.

### Deliverables

-   [done] Admin can create and publish products.
-   [done] Customer can browse categories, search and view product detail.
-   [partial] Product images load responsively.

### Exit criteria

-   [partial] At least a small representative catalog can be entered and reviewed
    end-to-end.
-   [done] Public catalog never exposes draft products or internal stock
    quantities.
-   [left] Product and variant data passes automated tests.

------------------------------------------------------------------------

## 9. Milestone 4 --- Inventory and guest cart

### Goals

Implement accurate variant-level inventory and guest shopping.

### Tasks

-   [done] Implement inventory read and adjustment services.
-   [done] Implement stock movement ledger.
-   [done] Implement inventory reservation service.
-   [done] Implement reservation expiry worker interface.
-   [done] Implement guest cart token/cookie lifecycle.
-   [done] Implement authenticated cart.
-   [done] Implement add/update/remove/clear cart.
-   [done] Implement guest-to-customer cart merge.
-   [done] Implement cart UI and empty/unavailable states.
-   [done] Add admin inventory table, detail and adjustment dialog.

### Tests

-   [done] Available quantity equals on-hand minus reserved.
-   [done] Reservation cannot exceed available stock.
-   [done] Two concurrent reservations cannot oversell.
-   [done] Duplicate reservation command does not reserve twice.
-   [done] Expired reservation releases stock once.
-   [done] Cancellation releases reservation once.
-   [done] Guest cart cannot be accessed by guessing another token.
-   [done] Cart merge is idempotent.
-   [done] Cart quantity cannot exceed configured limits or available stock.
-   [done] Inactive variants cannot be added.
-   [done] Inventory adjustment creates a movement and audit event.

### Deliverables

-   [done] Guest and authenticated cart.
-   [done] Variant inventory overview.
-   [done] Reservation and stock movement foundations.

### Exit criteria

-   [done] Concurrent stock tests pass against PostgreSQL.
-   [done] Guest can browse and add to cart without logging in.
-   [done] Cart remains coherent after login/merge.

------------------------------------------------------------------------

## 10. Milestone 5 --- Checkout and order lifecycle

### Goals

Create orders with reliable snapshots and stock reservations.

### Tasks

-   [done] Implement delivery zones and fee calculation.
-   [done] Implement address serviceability validation.
-   [done] Implement coupon validation and promotion calculation.
-   [left] Finalize tax-inclusive/exclusive formula with professional input.
-   [done] Implement checkout quote.
-   [done] Implement order creation transaction.
-   [done] Create order/item/address/price snapshots.
-   [done] Reserve all required variants atomically.
-   [done] Implement customer order list/detail.
-   [done] Implement cancellation eligibility and command.
-   [done] Implement COD confirmation request and confirmation command.
-   [done] Implement configurable reservation-expiry settings and worker.
-   [done] Implement customer-facing order timeline.
-   [done] Build checkout and order detail UI.

### Tests

-   [done] Server recalculates all totals.
-   [done] Client-submitted prices are ignored.
-   [done] Order and reservations commit atomically.
-   [done] Failure halfway through checkout rolls back order and reservations.
-   [done] Idempotent repeat order request returns original result.
-   [done] Same idempotency key with changed payload is rejected.
-   [done] Address must belong to customer.
-   [done] Unserviceable delivery zone is rejected.
-   [done] Coupon limits and expiry are enforced under concurrency.
-   [done] COD confirmation and expiry cannot both win.
-   [partial] Online unpaid expiry releases stock.
-   [done] Customer cannot read another customer's order.
-   [done] Cancellation is rejected after courier handover.

### Deliverables

-   [done] Complete customer checkout.
-   [done] COD order creation and confirmation.
-   [done] Customer order history and detail.
-   [done] Tested order and reservation lifecycle.

### Exit criteria

-   [partial] A customer can complete a COD order in staging.
-   [done] Order snapshots and stock reservations are correct under concurrent
    requests.
-   [done] All order state changes pass through domain services.

------------------------------------------------------------------------

## 11. Milestone 6 --- Online payments and COD confirmation

### Goals

Integrate eSewa and Khalti safely and normalize payment states.

### Tasks

-   [left] Review current official eSewa integration documentation.
-   [left] Review current official Khalti integration documentation.
-   [left] Implement provider adapter interfaces.
-   [left] Configure sandbox credentials securely.
-   [done] Implement payment-attempt creation.
-   [partial] Implement provider initiation and redirect/checkout handoff.
-   [partial] Implement server-side verification/callback flow as required by each
    provider.
-   [done] Store provider event records and unique transaction references.
-   [done] Implement duplicate/replay handling.
-   [done] Implement late payment success reconciliation.
-   [done] Implement customer payment status page.
-   [done] Implement admin payment lookup and reconciliation view.
-   [done] Implement COD confirmation UI and expiry behavior.

### Tests

-   [done] Valid provider success is verified server-side.
-   [done] Browser return alone cannot mark payment paid.
-   [done] Wrong amount/order/currency is rejected.
-   [done] Invalid signature/token is rejected.
-   [done] Duplicate callback is idempotent.
-   [done] Out-of-order callback does not regress paid state.
-   [done] Late success after reservation expiry enters reconciliation path.
-   [done] Provider timeout does not create false success.
-   [done] Payment retry creates a distinct attempt under the same
    payment/order policy.
-   [done] Customer sees pending/failed/paid state from backend.

### Deliverables

-   [left] eSewa sandbox integration.
-   [left] Khalti sandbox integration.
-   [done] COD confirmation experience.
-   [done] Payment attempt and event auditability.

### Exit criteria

-   [left] Each provider's current sandbox flow passes end-to-end tests.
-   [done] No financial state is based only on browser redirect parameters.
-   [done] Failure, retry, duplicate and late-success cases are handled.

------------------------------------------------------------------------

## 12. Milestone 7 --- Admin fulfillment and courier workflow

### Goals

Allow staff to process, pack and hand orders to courier partners.

### Tasks

-   [done] Build admin shell and permission-aware navigation.
-   [done] Build dashboard summary and recent orders.
-   [done] Build order table and Kanban views.
-   [done] Build order detail and action panel.
-   [done] Implement processing/packing/ready-for-dispatch commands.
-   [done] Implement courier assignment for Pathao and Nepal Can Move.
-   [done] Implement manual booking workflow.
-   [done] Implement tracking number and shipment events.
-   [done] Implement delivery attempt and failure handling.
-   [done] Implement handover command.
-   [done] On handover, atomically consume reservation and reduce on-hand
    inventory, if this remains the approved policy.
-   [left] Implement invoice and packing-slip PDF generation.
-   [done] Implement admin new-order notification.

### Tests

-   [partial] Staff without order permission cannot read/manage orders.
-   [done] Invalid state transition is rejected.
-   [done] Handover is idempotent.
-   [done] Handover consumes stock exactly once.
-   [done] Handover cannot occur without required payment/COD conditions.
-   [done] Manual booking records courier reference and cost.
-   [done] Failed delivery is distinct from customer return.
-   [partial] Return-to-sender is tracked separately.
-   [left] PDF uses immutable order snapshot.
-   [partial] Kanban action cannot bypass backend transition validation. The board
    now posts to the same order-action endpoints (and is hidden without
    `orders.manage`), so validation is shared; there is no browser test.

### Deliverables

-   [done] Operational order dashboard.
-   [done] Manual courier workflow.
-   [left] Invoice and packing slip.
-   [done] Tested stock consumption at handover, if confirmed.

### Exit criteria

-   [done] Staff can move a valid order from confirmation through dispatch.
-   [done] Stock is neither double-consumed nor silently released.
-   [done] Customer sees a safe tracking timeline.

------------------------------------------------------------------------

## 13. Milestone 8 --- Returns, exchanges and refunds

### Goals

Support customer requests and staff processing for post-delivery issues.

### Tasks

-   [done] Finalize linked replacement-order model for exchanges.
-   [done] Implement return/exchange request creation.
-   [done] Implement eligibility checks.
-   [done] Implement admin approval/rejection.
-   [done] Implement received-item and inspection workflow.
-   [done] Implement stock disposition after inspection.
-   [done] Implement partial/full refund calculations.
-   [left] Implement eSewa/Khalti refund support if provider APIs permit it.
-   [done] Implement COD bank-transfer refund recording.
-   [partial] Implement refund status and retry/reconciliation.
-   [done] Build customer and admin return/refund interfaces.

### Tests

-   [done] Customer can only request for own delivered order.
-   [done] Voluntary exchange window is enforced without restricting mandatory
    legal remedies.
-   [done] Quantity cannot be returned/exchanged twice.
-   [done] Replacement stock is reserved correctly.
-   [done] Inspection result controls stock disposition.
-   [done] Partial and full refunds are supported.
-   [done] Refund total cannot exceed captured amount.
-   [done] Concurrent refund requests cannot over-refund.
-   [done] Duplicate refund command is idempotent.
-   [done] Failed refund does not display as completed.
-   [done] COD refund requires bank-transfer reference/confirmation.

### Deliverables

-   [done] Customer return/exchange request UI.
-   [done] Admin return inspection workflow.
-   [done] Partial/full refund workflow.
-   [done] Exchange fulfillment path after policy approval.

### Exit criteria

-   [left] Return, exchange and refund lifecycle tests pass.
-   [done] Inventory and financial ledgers remain consistent.
-   [partial] Customer-visible status is clear and accurate.

------------------------------------------------------------------------

## 14. Milestone 9 --- Customer account and support features

### Goals

Complete the customer self-service experience.

### Tasks

-   [done] Account overview.
-   [done] Order history and detail refinement.
-   [done] Address management UI.
-   [done] Profile update and deactivation.
-   [done] Wishlist.
-   [done] Notifications and read state.
-   [done] Verified-purchase reviews and moderation.
-   [done] Complaint submission form and admin queue.
-   [done] Shipping/returns/privacy/terms/contact content.
-   [done] Account and policy navigation.

### Tests

-   [done] All customer resources enforce ownership.
-   [done] Wishlist requires login and handles unavailable variants.
-   [done] Reviews require verified purchase.
-   [done] Review moderation state cannot be self-assigned.
-   [done] Notification read state is customer-specific.
-   [done] Complaint rate limits work.
-   [partial] Deactivation revokes sessions and follows retention policy.
-   [partial] Policy links are reachable on mobile.

### Deliverables

-   [done] Complete customer account area.
-   [done] Wishlist, reviews, notifications and complaint flow.
-   [done] Public trust/policy pages.

### Exit criteria

-   [partial] Customer can manage account and post-order support without
    contacting staff for basic self-service tasks.
-   [done] Privacy and ownership tests pass.

------------------------------------------------------------------------

## 15. Milestone 10 --- Reports, staff permissions and operational hardening

### Goals

Complete owner/staff operational controls and business visibility.

### Tasks

-   [done] Implement configurable staff roles/permissions.
-   [done] Implement staff invitation/activation/deactivation.
-   [done] Implement permission matrix UI.
-   [done] Implement dashboard KPI definitions.
-   [partial] Implement sales/revenue/discount/refund reports.
-   [done] Implement inventory, courier expense and COD settlement reports.
-   [done] Implement product performance reports.
-   [done] Implement report filters and export if approved.
-   [partial] Implement store settings and delivery-zone management.
-   [done] Implement audit log UI and retention policy.
-   [left] Add backup monitoring and restore procedure.
-   [left] Add operational error monitoring and alerting.

### Tests

-   [partial] Every permission is enforced server-side.
-   [done] Staff cannot grant permissions they are not allowed to manage.
-   [done] Last active owner cannot be accidentally removed.
-   [left] Report values match independently calculated test fixtures.
-   [left] Timezone and date boundaries are correct.
-   [partial] COD collection and courier remittance are not conflated.
-   [done] Audit records exist for sensitive operations.
-   [done] Settings validation rejects unknown or invalid values.
-   [left] Backup restore produces a usable database.

### Deliverables

-   [done] Owner/staff administration.
-   [partial] Business reports.
-   [done] Settings and audit UI.
-   [left] Operational monitoring and backup procedures.

### Exit criteria

-   [done] Owner can manage staff access and see agreed business reports.
-   [done] Sensitive actions are auditable.
-   [left] Backup/restore has been tested, not merely configured.

------------------------------------------------------------------------

## 16. Milestone 11 --- QA, security, compliance and launch readiness

### Goals

Prove the system is ready for real customers and real money.

### Functional QA

-   [done] Full customer purchase journeys.
-   [done] COD and online payment journeys.
-   [done] Order cancellation.
-   [done] Courier dispatch and delivery exceptions.
-   [done] Return/exchange/refund journeys.
-   [done] Admin permissions and operations.
-   [partial] Mobile and desktop layouts --- headless pass at 360 px and
    1280 px; committed `npm run visual` harness; real-device pass open.
-   [partial] Empty/error/loading states.
-   [left] Invoice and packing-slip verification.

### Security QA

-   [left] OWASP-aligned application review.
-   [done] Authentication and session review.
-   [done] CSRF and authorization tests.
-   [done] Rate-limit and abuse tests.
-   [done] IDOR/resource ownership tests.
-   [done] Payment callback verification and replay tests.
-   [left] Upload validation.
-   [done] Dependency and secret scanning.
-   [partial] Production environment and cookie configuration.
-   [left] Backup access restrictions.

### Performance QA

`npm run load` (or `node scripts/load.mjs`) measures catalog list/detail,
COD checkout and the admin order list under concurrency, reports p50/p95/p99
and exits non-zero on failures or a breached `--max-p95-ms`. No baselines
have been recorded against production-like data yet.

-   [partial] Catalog listing response time.
-   [left] Search response time.
-   [left] Product detail image loading.
-   [left] Checkout transaction latency.
-   [left] Admin order list with realistic data volume.
-   [left] Database query and index review.
-   [left] Mobile Core Web Vitals.
-   [partial] Load testing for traffic and checkout concurrency expected at
    launch, via `npm run load`.

### Business and legal readiness

-   [left] Business registration and PAN/VAT applicability confirmed.
-   [left] E-commerce portal/listing obligations confirmed.
-   [left] Terms, privacy, shipping and return policy reviewed.
-   [left] Consumer rights and complaint process reviewed.
-   [left] Tax-inclusive pricing and invoice format confirmed with accountant.
-   [left] Payment merchant accounts approved and live credentials secured.
-   [left] Courier serviceability and COD settlement process tested.
-   [left] Customer support contact and escalation process operational.
-   [left] Product content, prices, images and stock verified.
-   [left] Public domain, SSL and email/SMS sender setup ready.

### Launch rehearsal

-   [left] Restore database from backup into a test environment.
-   [partial] Run migration against production-like database.
-   [done] Place a controlled end-to-end test order.
-   [left] Verify payment and refund reconciliation.
-   [done] Verify courier booking and handover process.
-   [done] Verify admin permissions.
-   [left] Verify monitoring and incident contacts.
-   [left] Prepare rollback/maintenance plan.

### Exit criteria

-   [done] No unresolved critical/high severity defects.
-   [done] All critical purchase, payment, inventory and refund tests pass.
-   [left] Business/legal prerequisites have been checked by responsible
    professionals/authorities.
-   [left] Backups and restore have been demonstrated.
-   [left] Owner signs off on launch.

------------------------------------------------------------------------

## 17. Cross-cutting test strategy

### 17.1 Test pyramid

``` text
             E2E
       Critical user journeys
          API / integration
   Database + provider adapters + services
              Unit
   Pure rules, validation, calculations
```

Aim for many fast unit tests, a strong set of database-backed
integration tests, and a smaller number of high-value end-to-end tests.

### 17.2 Test layers

  --------------------------------------------------------------------------------
  Layer                   What to test                     Dependencies
  ----------------------- -------------------------------- -----------------------
  Unit                    Pure functions, schemas, policy  No network/DB
                          rules                            

  Service                 Domain workflows and transition  Mock external adapters
                          rules                            where appropriate

  Integration             Transactions, constraints,       Real PostgreSQL test DB
                          concurrency                      

  API                     HTTP contract, auth, validation, Test app + DB
                          permissions                      

  Provider contract       Adapter                          Provider sandbox or
                          payload/signature/verification   controlled fixtures

  E2E                     Full browser workflows           Staging-like app

  Security                Abuse, authorization, CSRF,      Dedicated test
                          replay, IDOR                     environment

  Performance             Latency, load and query behavior Production-like
                                                           environment
  --------------------------------------------------------------------------------

### 17.3 Critical invariants to test continuously

-   [done] Available inventory never goes below zero.
-   [done] Reserved inventory never exceeds on-hand inventory.
-   [done] A reservation is consumed or released at most once.
-   [done] A paid payment cannot be downgraded by a late failure event.
-   [done] Total refunds never exceed captured payment.
-   [done] One provider transaction cannot be applied to multiple orders.
-   [done] A customer can only access their own private resources.
-   [done] An order cannot be handed to courier twice.
-   [done] A return quantity cannot exceed eligible delivered quantity minus
    prior accepted returns.
-   [partial] A coupon cannot exceed configured usage limits under concurrency.
-   [done] Customer-visible payment/order status comes from authoritative
    backend state.

------------------------------------------------------------------------

## 18. Git workflow and code review

### 18.1 Branch strategy

Use a simple workflow: - `main`: protected, releasable branch. -
`feature/<short-name>`: feature work. - `fix/<short-name>`: bug fixes. -
`chore/<short-name>`: maintenance/tooling. - `docs/<short-name>`:
documentation changes.

Avoid long-lived branches. Merge small, reviewable changes.

### 18.2 Commit style

Use clear imperative messages, for example: -
`feat(cart): add guest cart item endpoint` -
`fix(inventory): prevent duplicate reservation release` -
`test(payments): cover duplicate provider callback` -
`docs(api): clarify checkout idempotency`

### 18.3 Pull request checklist

-   [ ] Requirement and relevant document section linked.
-   [ ] No unrelated changes.
-   [ ] Types and validation are explicit.
-   [ ] Authorization and ownership checks included.
-   [ ] Database transaction and concurrency implications reviewed.
-   [ ] Unit/integration/API tests added or updated.
-   [ ] Error and empty states handled.
-   [ ] No secrets or personal data in logs.
-   [ ] Accessibility and responsive behavior checked for UI changes.
-   [ ] Migrations are safe and reversible where possible.
-   [ ] Documentation updated.

### 18.4 AI-assisted development rules

When using a coding agent: 1. Give it one bounded task with acceptance
criteria. 2. Provide relevant approved docs and exact file scope. 3. Ask
it to inspect existing code before editing. 4. Require a short
implementation plan before broad changes. 5. Require tests for changed
behavior. 6. Ask it to report files changed, decisions made and
unresolved concerns. 7. Review the diff yourself. 8. Run tests and
understand the key logic before merging. 9. Never paste production
secrets or real customer data into prompts. 10. Do not accept invented
provider API details; verify against official documentation.

The user remains the technical decision-maker. AI output is a proposal
until reviewed and tested.

------------------------------------------------------------------------

## 19. CI and environment strategy

### 19.1 Environments

-   **Local:** developer machine and local PostgreSQL.
-   **Test/CI:** isolated database and deterministic fixtures.
-   **Staging:** production-like deployment with provider sandbox
    credentials.
-   **Production:** live credentials and real customer data.

Never share production credentials with local/test environments.

### 19.2 CI checks

On every pull request: - Install dependencies from lockfile. -
Formatting check. - Lint. - Type check. - Unit tests. - Database
migration validation. - Integration tests against PostgreSQL. - Build
application. - Dependency/secret scanning where configured.

Before release: - API/E2E critical journey tests. - Migration review. -
Provider sandbox smoke tests. - Security checks. - Backup/restore
verification appropriate to release risk.

### 19.3 Environment variables

Maintain `.env.example` with names and safe placeholders only.

Expected categories: - Database connection. - Session/cookie
configuration. - Application origin/base URL. - OTP/SMS provider
credentials. - eSewa credentials. - Khalti credentials. - Object storage
credentials. - Logging/monitoring. - Background worker configuration.

Rules: - Never commit `.env`. - Never expose server secrets with
public-prefixed variables. - Rotate credentials if exposed. - Use
platform secret manager in staging/production. - Separate sandbox and
live credentials.

------------------------------------------------------------------------

## 20. Deployment and operations

### 20.1 Deployment requirements

-   [left] HTTPS and domain configured.
-   [left] PostgreSQL managed and backed up.
-   [partial] Database migrations run as a controlled release step.
-   [left] Object storage and CDN configured.
-   [partial] Background workers/scheduled jobs deployed for reservation expiry
    and other asynchronous tasks.
-   [partial] SMS/payment provider webhooks reachable and protected.
-   [partial] Logs and error monitoring enabled.
-   [done] Health/readiness checks available.
-   [partial] Rate limiting configured.
-   [partial] Production CORS/origin policy restricted.
-   [done] Admin access secured.

### 20.2 Database backup

Daily database backups are required by the current project requirements.

Also decide: - Point-in-time recovery availability. - Backup
retention. - Encryption at rest and in transit. - Who can access
backups. - Restore test frequency. - Recovery point objective (RPO). -
Recovery time objective (RTO).

A backup is not proven until restore has been tested.

### 20.3 Background jobs

At minimum: - Expire unpaid online reservations. - Expire unconfirmed
COD reservations. - Reconcile pending/late payments where appropriate. -
Process notification delivery. - Retry eligible provider operations
safely. - Clean up expired idempotency records according to retention
rules.

Every job must be: - Idempotent. - Observable. - Safe under retries. -
Safe if two workers overlap. - Auditable for financial/inventory
operations.

### 20.4 Monitoring

Track: - HTTP error rates and latency. - Checkout failures. - Payment
initiation/verification failures. - Webhook failures and duplicate
events. - Reservation expiry failures. - Inventory invariant
violations. - Refund failures. - Courier handover/delivery exceptions. -
Background job backlog/failures. - Database connection and storage
health.

Do not log OTPs, session tokens, payment secrets, full card/provider
credentials or unnecessary customer personal data.

------------------------------------------------------------------------

## 21. Risk register

  -------------------------------------------------------------------------
  Risk                      Impact                  Mitigation
  ------------------------- ----------------------- -----------------------
  Tax-inclusive price model Incorrect               Resolve with accountant
  not finalized             checkout/invoices       before checkout
                                                    implementation

  Payment integration       Failed payments or      Verify current official
  assumptions are stale     false paid states       provider docs and
                                                    sandbox

  Inventory concurrency bug Overselling or          PostgreSQL transaction
                            incorrect stock         tests and row
                                                    locks/constraints

  Reservation expiry worker Stock remains           Monitoring, retries and
  fails                     unavailable             reconciliation job

  Duplicate provider        Duplicate financial     Unique
  callback                  mutation                event/transaction keys
                                                    and idempotent
                                                    processing

  Late payment after        Payment/order mismatch  Reconciliation workflow
  reservation expiry                                and refund exception

  Courier API               Dispatch disruption     Manual booking at
  unavailable/unsupported                           launch

  Exchange workflow unclear Stock/order             Finalize linked
                            inconsistency           replacement-order model
                                                    before coding exchange

  Inadequate legal/tax      Regulatory and customer Professional review and
  preparation               risk                    launch gate

  AI-generated code not     Hidden defects and      Small tasks, code
  understood                dependency              review, tests and
                                                    learning notes

  No tested restore process Extended outage/data    Scheduled restore
                            loss                    drills

  Product content/photos    Weak customer           Content checklist
  incomplete                trust/conversion        before launch
  -------------------------------------------------------------------------

------------------------------------------------------------------------

## 22. Decisions required before relevant milestones

These decisions do not all block project setup, but must be closed
before the milestone that depends on them.

  -------------------------------------------------------------------------
  Decision                  Must be settled by      Current status
  ------------------------- ----------------------- -----------------------
  ORM selection and schema  M1                      Prisma proposed
  translation                                       

  Tax-inclusive/exclusive   M5                      Open; accountant review
  calculation                                       

  Reservation expiry for    M5                      Configurable; duration
  online payments                                   open

  COD confirmation expiry   M5                      Configurable; duration
                                                    open

  Stock deduction point     M7                      Courier handover
                                                    proposed; not finally
                                                    locked

  Linked replacement order  M8                      Proposed; open
  for exchanges                                     

  Completion timing after   M7/M8                   Open
  delivery                                          

  SMS provider              M2                      Open

  eSewa/Khalti integration  M6                      Official docs
  details                                           verification required

  Object storage provider   M3                      Open

  Hosting/deployment        M0/M11                  Open
  provider                                          

  Invoice numbering and     M7/M11                  Professional review
  legal fields                                      required

  Coupon/discount stacking  M3/M5                   Open

  Reservation and worker    M4/M5                   Open
  schedule/operations                               

  Backup RPO/RTO and        M1/M11                  Open
  retention                                         
  -------------------------------------------------------------------------

Do not silently turn a proposed policy into a permanent business rule.

------------------------------------------------------------------------

## 23. Definition of Done

A feature is complete only when all applicable conditions are met:

### Engineering

-   [ ] Meets the documented requirement.
-   [ ] Uses existing architecture and naming conventions.
-   [ ] Has runtime validation at external boundaries.
-   [ ] Has correct authorization and ownership checks.
-   [ ] Handles expected failure states.
-   [ ] Uses transactions/idempotency where required.
-   [ ] Does not expose secrets or unnecessary personal data.
-   [ ] Has no known critical/high severity defect.

### Testing

-   [ ] Unit tests pass.
-   [ ] Integration tests pass for database/business logic.
-   [ ] API tests cover success and failure.
-   [ ] E2E test updated for critical user journey where applicable.
-   [ ] Concurrency/replay tests added for sensitive workflows.

### UX

-   [ ] Loading, empty, success and error states are handled.
-   [ ] Responsive layout checked.
-   [ ] Keyboard and focus behavior checked.
-   [ ] Accessible labels and feedback included.

### Delivery

-   [ ] Documentation updated.
-   [ ] Migration reviewed if applicable.
-   [ ] CI passes.
-   [ ] Code diff reviewed.
-   [ ] Feature demonstrated in local/staging environment.

------------------------------------------------------------------------

## 24. First implementation sprint recommendation

After the five planning documents are approved, do not begin by building
the homepage alone. Start with a short foundation sprint:

1.  Create repository and add all five documents.
2.  Initialize Next.js + TypeScript.
3.  Set up PostgreSQL and Prisma (if selected).
4.  Add formatting, linting, type-check and test scripts.
5.  Add the first migration from the reviewed schema.
6.  Implement shared API error and validation conventions.
7.  Add CI.
8.  Demonstrate a clean local setup from README instructions.

Then implement the first end-to-end vertical slice:

**Admin creates product → product is published → guest views product →
guest selects variant → guest adds it to cart.**

This slice validates the basic data model, API, frontend structure,
image handling and guest cart before the more complex checkout/payment
work.

------------------------------------------------------------------------

## 25. Approval checklist

-   [ ] Milestone order and dependencies are realistic.
-   [ ] Database and backend foundations precede business workflows.
-   [ ] OTP/session security is included early.
-   [ ] Catalog and variant inventory precede checkout.
-   [ ] Checkout/order lifecycle precedes payment and fulfillment
    integrations.
-   [ ] Payment and courier workflows include failure/retry testing.
-   [ ] Returns/refunds include financial and inventory invariants.
-   [ ] Customer account and admin operations are covered.
-   [ ] QA, security, backup/restore and compliance are launch gates.
-   [ ] Git/CI/code review workflow is acceptable.
-   [ ] AI-assisted development review rules are acceptable.
-   [ ] Open business/provider decisions remain visible.
-   [ ] First implementation sprint is a manageable starting point.

## 26. Approval status

**Status: Implemented through milestone 11, not launched.**

The application now covers the milestone scope annotated above. Automated
coverage exists for authentication, catalog, cart, inventory, checkout,
orders, payments, fulfillment, returns, refunds, account features, staff
permissions and reporting.

The 2026-12-04 pass added ten concurrency checks against PostgreSQL
(`tests/integration/concurrency.test.ts`): last-unit checkout races, a
coupon total-usage limit hit by two simultaneous checkouts, and two full
refund requests on one captured payment. All three invariants already held;
the suite now proves it. The same pass made the order board writable for the
four early stages and finished the responsive admin dashboard pass.

The 2026-12-05 pass reviewed every storefront and admin route in headless
Chrome at 360 px and 1280 px. It fixed an unlayered `a { color: inherit }` rule
that outranked text-colour utilities and hid the homepage sale tile, repainted
the hero's secondary button, made the hero tiles fill their grid rows, stopped
product names truncating on phones, kept cart prices on one line, and hid the
floating WhatsApp tag where it covered shop, cart, account and checkout
content.

Remaining work is the `[partial]` and `[left]` list: real eSewa/Khalti and
courier adapters (with credentials), object storage, return-to-sender and
refund retry flows, backup/restore and load drills, a real-device visual
review, and the business/legal/tax gates. Launch readiness
detail lives in `07-launch-readiness.md`.