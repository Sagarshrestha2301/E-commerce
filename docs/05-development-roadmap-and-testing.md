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

------------------------------------------------------------------------

## 5. Milestone 0 --- Project foundation and decision closure

### Goals

Create a reliable development workspace and resolve decisions that could
otherwise cause expensive rework.

### Tasks

-   Create Git repository.
-   Add the five approved/reviewed design documents.
-   Create Next.js TypeScript application.
-   Establish formatting, linting and type-check scripts.
-   Establish environment variable conventions and `.env.example`.
-   Choose package manager and pin runtime/tool versions.
-   Set up PostgreSQL development database.
-   Select ORM approach (Prisma is proposed).
-   Confirm migration workflow.
-   Decide test tools.
-   Decide image/object storage provider.
-   Decide hosting/deployment target.
-   Identify SMS provider and obtain sandbox credentials if available.
-   Review current eSewa and Khalti integration documentation.
-   Confirm Nepal tax/invoice assumptions with an accountant.
-   Verify business registration, PAN/VAT applicability and e-commerce
    portal obligations before public launch.

### Deliverables

-   Repository with documented setup instructions.
-   Running Next.js application.
-   Working database connection.
-   CI baseline.
-   Decision log for hosting, storage, SMS and payment integrations.

### Exit criteria

-   A new developer can clone the repository, configure local
    environment and run the app.
-   Lint, type-check and test commands run in CI.
-   No secrets are committed.
-   Critical open architecture decisions have owners and target
    resolution dates.

------------------------------------------------------------------------

## 6. Milestone 1 --- Database and backend foundations

### Goals

Implement the approved schema safely and establish backend conventions.

### Tasks

-   Translate Document 01 into Prisma schema and PostgreSQL migrations.
-   Review SQL-specific constraints and indexes.
-   Implement shared money/currency utilities.
-   Implement ID and timestamp conventions.
-   Implement centralized error types and response mapping.
-   Implement request validation approach.
-   Implement structured logging and request IDs.
-   Implement permission model primitives.
-   Implement idempotency storage/service.
-   Add database seed for development-only reference data.
-   Establish transaction helpers and integration-test database.

### Important design checks

-   Verify variant option uniqueness with nullable dimensions.
-   Verify inventory constraints: on-hand, reserved and available.
-   Verify foreign-key order and delete behavior.
-   Verify immutable order snapshots.
-   Verify payment/refund relationships.
-   Resolve tax-inclusive versus tax-exclusive calculation before
    finalizing checkout constraints and migration behavior.
-   Ensure all monetary amounts use integer paisa.
-   Ensure timestamps use `TIMESTAMPTZ`.
-   Confirm database backup and restore process.

### Tests

-   Migration applies to an empty database.
-   Migration applies to a previous schema version.
-   Constraints reject invalid negative quantities/prices where
    applicable.
-   Variant option combination uniqueness works.
-   Inventory invariant is enforced.
-   Money utility has rounding and boundary tests.
-   Transaction rollback works on injected failure.

### Deliverables

-   Initial database migrations.
-   Typed data access layer.
-   Shared backend foundation.
-   Database integration-test setup.

### Exit criteria

-   A clean database can be created entirely from migrations.
-   Core constraints are verified by automated tests.
-   No production feature depends on manual database edits.

------------------------------------------------------------------------

## 7. Milestone 2 --- Authentication and customer identity

### Goals

Implement phone OTP login and secure customer/staff sessions.

### Tasks

-   Implement OTP request and verification domain services.
-   Integrate SMS provider adapter.
-   Store OTP hashes only.
-   Implement challenge expiry and attempt limits.
-   Implement session creation, cookie handling and token hashing.
-   Implement logout and session revocation.
-   Implement `/auth/session`.
-   Implement customer profile read/update.
-   Implement address CRUD and default address.
-   Implement account deactivation workflow.
-   Add CSRF and origin protections for cookie-authenticated mutations.
-   Add staff login/session handling using the same secure foundation,
    with staff authorization.

### Tests

-   Valid OTP authenticates once.
-   Expired/incorrect/reused OTP fails.
-   OTP resend and attempt limits work.
-   Session cookie has correct production flags.
-   Database contains only session-token hash.
-   Logout revokes session.
-   Deactivated user cannot authenticate.
-   Customer A cannot access Customer B's addresses/profile.
-   CSRF request from an untrusted origin is rejected.
-   SMS provider timeout/failure is handled safely.

### Deliverables

-   Working OTP login.
-   Customer profile and address APIs.
-   Protected customer/admin session infrastructure.

### Exit criteria

-   Authentication works in local/staging environments with a provider
    sandbox or controlled test adapter.
-   Security and ownership tests pass.
-   OTP/session secrets do not appear in logs or browser storage.

------------------------------------------------------------------------

## 8. Milestone 3 --- Catalog and admin product management

### Goals

Allow the owner/staff to create products and customers to browse them.

### Tasks

-   Implement category and audience services.
-   Implement product/variant/image data model integration.
-   Implement product list/detail/search APIs.
-   Implement admin product CRUD.
-   Implement product publish/archive actions.
-   Implement variant creation and option-combination validation.
-   Implement image upload intent and object-storage adapter.
-   Implement product image metadata and ordering.
-   Implement product listing and detail pages.
-   Implement filters, sorting and search.
-   Implement responsive product cards and image gallery.
-   Add basic SEO metadata.

### Tests

-   Draft/unpublished products are not public.
-   Published products appear in catalog.
-   Slugs and SKUs are unique.
-   Duplicate variant option combinations fail.
-   Invalid price/variant data is rejected.
-   Product image upload cannot attach another user's/unowned object.
-   Filters operate against real purchasable variants.
-   Search input cannot inject SQL.
-   Product detail displays correct option-to-variant mapping.
-   Product page is usable on mobile and keyboard.

### Deliverables

-   Admin can create and publish products.
-   Customer can browse categories, search and view product detail.
-   Product images load responsively.

### Exit criteria

-   At least a small representative catalog can be entered and reviewed
    end-to-end.
-   Public catalog never exposes draft products or internal stock
    quantities.
-   Product and variant data passes automated tests.

------------------------------------------------------------------------

## 9. Milestone 4 --- Inventory and guest cart

### Goals

Implement accurate variant-level inventory and guest shopping.

### Tasks

-   Implement inventory read and adjustment services.
-   Implement stock movement ledger.
-   Implement inventory reservation service.
-   Implement reservation expiry worker interface.
-   Implement guest cart token/cookie lifecycle.
-   Implement authenticated cart.
-   Implement add/update/remove/clear cart.
-   Implement guest-to-customer cart merge.
-   Implement cart UI and empty/unavailable states.
-   Add admin inventory table, detail and adjustment dialog.

### Tests

-   Available quantity equals on-hand minus reserved.
-   Reservation cannot exceed available stock.
-   Two concurrent reservations cannot oversell.
-   Duplicate reservation command does not reserve twice.
-   Expired reservation releases stock once.
-   Cancellation releases reservation once.
-   Guest cart cannot be accessed by guessing another token.
-   Cart merge is idempotent.
-   Cart quantity cannot exceed configured limits or available stock.
-   Inactive variants cannot be added.
-   Inventory adjustment creates a movement and audit event.

### Deliverables

-   Guest and authenticated cart.
-   Variant inventory overview.
-   Reservation and stock movement foundations.

### Exit criteria

-   Concurrent stock tests pass against PostgreSQL.
-   Guest can browse and add to cart without logging in.
-   Cart remains coherent after login/merge.

------------------------------------------------------------------------

## 10. Milestone 5 --- Checkout and order lifecycle

### Goals

Create orders with reliable snapshots and stock reservations.

### Tasks

-   Implement delivery zones and fee calculation.
-   Implement address serviceability validation.
-   Implement coupon validation and promotion calculation.
-   Finalize tax-inclusive/exclusive formula with professional input.
-   Implement checkout quote.
-   Implement order creation transaction.
-   Create order/item/address/price snapshots.
-   Reserve all required variants atomically.
-   Implement customer order list/detail.
-   Implement cancellation eligibility and command.
-   Implement COD confirmation request and confirmation command.
-   Implement configurable reservation-expiry settings and worker.
-   Implement customer-facing order timeline.
-   Build checkout and order detail UI.

### Tests

-   Server recalculates all totals.
-   Client-submitted prices are ignored.
-   Order and reservations commit atomically.
-   Failure halfway through checkout rolls back order and reservations.
-   Idempotent repeat order request returns original result.
-   Same idempotency key with changed payload is rejected.
-   Address must belong to customer.
-   Unserviceable delivery zone is rejected.
-   Coupon limits and expiry are enforced under concurrency.
-   COD confirmation and expiry cannot both win.
-   Online unpaid expiry releases stock.
-   Customer cannot read another customer's order.
-   Cancellation is rejected after courier handover.

### Deliverables

-   Complete customer checkout.
-   COD order creation and confirmation.
-   Customer order history and detail.
-   Tested order and reservation lifecycle.

### Exit criteria

-   A customer can complete a COD order in staging.
-   Order snapshots and stock reservations are correct under concurrent
    requests.
-   All order state changes pass through domain services.

------------------------------------------------------------------------

## 11. Milestone 6 --- Online payments and COD confirmation

### Goals

Integrate eSewa and Khalti safely and normalize payment states.

### Tasks

-   Review current official eSewa integration documentation.
-   Review current official Khalti integration documentation.
-   Implement provider adapter interfaces.
-   Configure sandbox credentials securely.
-   Implement payment-attempt creation.
-   Implement provider initiation and redirect/checkout handoff.
-   Implement server-side verification/callback flow as required by each
    provider.
-   Store provider event records and unique transaction references.
-   Implement duplicate/replay handling.
-   Implement late payment success reconciliation.
-   Implement customer payment status page.
-   Implement admin payment lookup and reconciliation view.
-   Implement COD confirmation UI and expiry behavior.

### Tests

-   Valid provider success is verified server-side.
-   Browser return alone cannot mark payment paid.
-   Wrong amount/order/currency is rejected.
-   Invalid signature/token is rejected.
-   Duplicate callback is idempotent.
-   Out-of-order callback does not regress paid state.
-   Late success after reservation expiry enters reconciliation path.
-   Provider timeout does not create false success.
-   Payment retry creates a distinct attempt under the same
    payment/order policy.
-   Customer sees pending/failed/paid state from backend.

### Deliverables

-   eSewa sandbox integration.
-   Khalti sandbox integration.
-   COD confirmation experience.
-   Payment attempt and event auditability.

### Exit criteria

-   Each provider's current sandbox flow passes end-to-end tests.
-   No financial state is based only on browser redirect parameters.
-   Failure, retry, duplicate and late-success cases are handled.

------------------------------------------------------------------------

## 12. Milestone 7 --- Admin fulfillment and courier workflow

### Goals

Allow staff to process, pack and hand orders to courier partners.

### Tasks

-   Build admin shell and permission-aware navigation.
-   Build dashboard summary and recent orders.
-   Build order table and Kanban views.
-   Build order detail and action panel.
-   Implement processing/packing/ready-for-dispatch commands.
-   Implement courier assignment for Pathao and Nepal Can Move.
-   Implement manual booking workflow.
-   Implement tracking number and shipment events.
-   Implement delivery attempt and failure handling.
-   Implement handover command.
-   On handover, atomically consume reservation and reduce on-hand
    inventory, if this remains the approved policy.
-   Implement invoice and packing-slip PDF generation.
-   Implement admin new-order notification.

### Tests

-   Staff without order permission cannot read/manage orders.
-   Invalid state transition is rejected.
-   Handover is idempotent.
-   Handover consumes stock exactly once.
-   Handover cannot occur without required payment/COD conditions.
-   Manual booking records courier reference and cost.
-   Failed delivery is distinct from customer return.
-   Return-to-sender is tracked separately.
-   PDF uses immutable order snapshot.
-   Kanban action cannot bypass backend transition validation.

### Deliverables

-   Operational order dashboard.
-   Manual courier workflow.
-   Invoice and packing slip.
-   Tested stock consumption at handover, if confirmed.

### Exit criteria

-   Staff can move a valid order from confirmation through dispatch.
-   Stock is neither double-consumed nor silently released.
-   Customer sees a safe tracking timeline.

------------------------------------------------------------------------

## 13. Milestone 8 --- Returns, exchanges and refunds

### Goals

Support customer requests and staff processing for post-delivery issues.

### Tasks

-   Finalize linked replacement-order model for exchanges.
-   Implement return/exchange request creation.
-   Implement eligibility checks.
-   Implement admin approval/rejection.
-   Implement received-item and inspection workflow.
-   Implement stock disposition after inspection.
-   Implement partial/full refund calculations.
-   Implement eSewa/Khalti refund support if provider APIs permit it.
-   Implement COD bank-transfer refund recording.
-   Implement refund status and retry/reconciliation.
-   Build customer and admin return/refund interfaces.

### Tests

-   Customer can only request for own delivered order.
-   Voluntary exchange window is enforced without restricting mandatory
    legal remedies.
-   Quantity cannot be returned/exchanged twice.
-   Replacement stock is reserved correctly.
-   Inspection result controls stock disposition.
-   Partial and full refunds are supported.
-   Refund total cannot exceed captured amount.
-   Concurrent refund requests cannot over-refund.
-   Duplicate refund command is idempotent.
-   Failed refund does not display as completed.
-   COD refund requires bank-transfer reference/confirmation.

### Deliverables

-   Customer return/exchange request UI.
-   Admin return inspection workflow.
-   Partial/full refund workflow.
-   Exchange fulfillment path after policy approval.

### Exit criteria

-   Return, exchange and refund lifecycle tests pass.
-   Inventory and financial ledgers remain consistent.
-   Customer-visible status is clear and accurate.

------------------------------------------------------------------------

## 14. Milestone 9 --- Customer account and support features

### Goals

Complete the customer self-service experience.

### Tasks

-   Account overview.
-   Order history and detail refinement.
-   Address management UI.
-   Profile update and deactivation.
-   Wishlist.
-   Notifications and read state.
-   Verified-purchase reviews and moderation.
-   Complaint submission form and admin queue.
-   Shipping/returns/privacy/terms/contact content.
-   Account and policy navigation.

### Tests

-   All customer resources enforce ownership.
-   Wishlist requires login and handles unavailable variants.
-   Reviews require verified purchase.
-   Review moderation state cannot be self-assigned.
-   Notification read state is customer-specific.
-   Complaint rate limits work.
-   Deactivation revokes sessions and follows retention policy.
-   Policy links are reachable on mobile.

### Deliverables

-   Complete customer account area.
-   Wishlist, reviews, notifications and complaint flow.
-   Public trust/policy pages.

### Exit criteria

-   Customer can manage account and post-order support without
    contacting staff for basic self-service tasks.
-   Privacy and ownership tests pass.

------------------------------------------------------------------------

## 15. Milestone 10 --- Reports, staff permissions and operational hardening

### Goals

Complete owner/staff operational controls and business visibility.

### Tasks

-   Implement configurable staff roles/permissions.
-   Implement staff invitation/activation/deactivation.
-   Implement permission matrix UI.
-   Implement dashboard KPI definitions.
-   Implement sales/revenue/discount/refund reports.
-   Implement inventory, courier expense and COD settlement reports.
-   Implement product performance reports.
-   Implement report filters and export if approved.
-   Implement store settings and delivery-zone management.
-   Implement audit log UI and retention policy.
-   Add backup monitoring and restore procedure.
-   Add operational error monitoring and alerting.

### Tests

-   Every permission is enforced server-side.
-   Staff cannot grant permissions they are not allowed to manage.
-   Last active owner cannot be accidentally removed.
-   Report values match independently calculated test fixtures.
-   Timezone and date boundaries are correct.
-   COD collection and courier remittance are not conflated.
-   Audit records exist for sensitive operations.
-   Settings validation rejects unknown or invalid values.
-   Backup restore produces a usable database.

### Deliverables

-   Owner/staff administration.
-   Business reports.
-   Settings and audit UI.
-   Operational monitoring and backup procedures.

### Exit criteria

-   Owner can manage staff access and see agreed business reports.
-   Sensitive actions are auditable.
-   Backup/restore has been tested, not merely configured.

------------------------------------------------------------------------

## 16. Milestone 11 --- QA, security, compliance and launch readiness

### Goals

Prove the system is ready for real customers and real money.

### Functional QA

-   Full customer purchase journeys.
-   COD and online payment journeys.
-   Order cancellation.
-   Courier dispatch and delivery exceptions.
-   Return/exchange/refund journeys.
-   Admin permissions and operations.
-   Mobile and desktop layouts.
-   Empty/error/loading states.
-   Invoice and packing-slip verification.

### Security QA

-   OWASP-aligned application review.
-   Authentication and session review.
-   CSRF and authorization tests.
-   Rate-limit and abuse tests.
-   IDOR/resource ownership tests.
-   Payment callback verification and replay tests.
-   Upload validation.
-   Dependency and secret scanning.
-   Production environment and cookie configuration.
-   Backup access restrictions.

### Performance QA

-   Catalog listing response time.
-   Search response time.
-   Product detail image loading.
-   Checkout transaction latency.
-   Admin order list with realistic data volume.
-   Database query and index review.
-   Mobile Core Web Vitals.
-   Load testing for traffic and checkout concurrency expected at
    launch.

### Business and legal readiness

-   Business registration and PAN/VAT applicability confirmed.
-   E-commerce portal/listing obligations confirmed.
-   Terms, privacy, shipping and return policy reviewed.
-   Consumer rights and complaint process reviewed.
-   Tax-inclusive pricing and invoice format confirmed with accountant.
-   Payment merchant accounts approved and live credentials secured.
-   Courier serviceability and COD settlement process tested.
-   Customer support contact and escalation process operational.
-   Product content, prices, images and stock verified.
-   Public domain, SSL and email/SMS sender setup ready.

### Launch rehearsal

-   Restore database from backup into a test environment.
-   Run migration against production-like database.
-   Place a controlled end-to-end test order.
-   Verify payment and refund reconciliation.
-   Verify courier booking and handover process.
-   Verify admin permissions.
-   Verify monitoring and incident contacts.
-   Prepare rollback/maintenance plan.

### Exit criteria

-   No unresolved critical/high severity defects.
-   All critical purchase, payment, inventory and refund tests pass.
-   Business/legal prerequisites have been checked by responsible
    professionals/authorities.
-   Backups and restore have been demonstrated.
-   Owner signs off on launch.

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

-   Available inventory never goes below zero.
-   Reserved inventory never exceeds on-hand inventory.
-   A reservation is consumed or released at most once.
-   A paid payment cannot be downgraded by a late failure event.
-   Total refunds never exceed captured payment.
-   One provider transaction cannot be applied to multiple orders.
-   A customer can only access their own private resources.
-   An order cannot be handed to courier twice.
-   A return quantity cannot exceed eligible delivered quantity minus
    prior accepted returns.
-   A coupon cannot exceed configured usage limits under concurrency.
-   Customer-visible payment/order status comes from authoritative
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

-   HTTPS and domain configured.
-   PostgreSQL managed and backed up.
-   Database migrations run as a controlled release step.
-   Object storage and CDN configured.
-   Background workers/scheduled jobs deployed for reservation expiry
    and other asynchronous tasks.
-   SMS/payment provider webhooks reachable and protected.
-   Logs and error monitoring enabled.
-   Health/readiness checks available.
-   Rate limiting configured.
-   Production CORS/origin policy restricted.
-   Admin access secured.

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

**Status: Draft --- not approved for implementation yet.**

Review the milestone order, tests, launch gates and AI-assisted
workflow. Once approved, the five-document planning baseline is complete
and the next step is repository setup and the first foundation
sprint---not generating the whole application in one pass.
