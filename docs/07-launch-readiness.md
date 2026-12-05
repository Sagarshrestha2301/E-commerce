# 07 — Launch readiness (Milestone 11)

**Status:** In progress — engineering gates automated, business/legal and
provider gates open.
**Companion document:** `05-development-roadmap-and-testing.md` §16.

This document is the working checklist for Milestone 11. It records what is
proven by an automated check in this repository, what is only partially
covered, and what still needs an external owner (accountant, lawyer, payment
provider, courier, hosting).

## How to run the readiness checks

```bash
npm run typecheck
npm run lint
npm test
npm run test:integration
npm run build
npm run security
npm run visual
node scripts/smoke.mjs http://localhost:3000
```

`npm run security` scans the working tree for committed secrets, fails if a
real `.env` file is tracked, and audits production dependencies against the
npm advisory database. Accepted findings live in
`scripts/security-allowlist.json` with a reason and a review date; the scan
starts failing once that date passes.

`scripts/smoke.mjs` is the HTTP end-to-end gate. It needs a migrated and
seeded database, a running server and `OTP_DEV_MODE=true`.

`npm run visual` is the browser layout gate. It captures ten routes at 360 px
and 1280 px in headless Chrome — the public storefront as a guest, account
overview/orders/wishlist as the seeded customer, and admin
dashboard/orders/settings as the seeded owner — then repeats the homepage with
`prefers-reduced-motion: reduce`. It fails on overflow, missing titles, error
pages, a redirect away from a protected route, JavaScript exceptions, a header
that does not hide/return, a missing scroll progress bar, or reveals that stay
clipped. It needs the dev server, seeded demo accounts, `OTP_DEV_MODE=true` and
Chrome (`CHROME_PATH` overrides auto-detection); sessions are cached in the OS
temp directory, and `--skip-auth` runs the public pages only.

`npm run test:integration` runs ten suites (78 checks) against the same
running app and database. It covers OTP/session/CSRF/ownership, catalog
publishing and search safety, cart and reservation invariants, checkout
idempotency and rollback, provider callbacks and refunds, dispatch and
delivery outcomes, returns/exchanges/refunds, wishlist/reviews/
notifications/complaints, and staff permissions, settings and reports.

## Functional QA

| Item | Status | Evidence / gap |
| --- | --- | --- |
| Storefront browse → product → cart → checkout quote | Automated | `scripts/smoke.mjs` |
| COD order placement, idempotent retry, COD confirmation | Automated | `scripts/smoke.mjs` |
| Online payment journey (eSewa/Khalti) | Partial | Sandbox simulator only; no real provider adapter or credentials |
| Order cancellation | Automated | `tests/unit/order-status.test.ts` and `tests/integration/checkout-orders.test.ts` |
| Courier dispatch, delivery exceptions, handover | Automated | `tests/integration/fulfillment.test.ts` (transitions, handover once, payment guard, failed-attempt state) |
| Returns, exchanges, refunds | Automated | `tests/integration/returns-refunds.test.ts` (eligibility, window, restock, exchange, refunds) |
| Staff new-order alerts | Automated | Each order creates an unread `order.new` notification per staff member holding `orders.read`; the dashboard summary lists them until marked read (`tests/integration/admin.test.ts`) |
| Concurrent stock, coupon-limit and refund caps | Automated | `tests/integration/concurrency.test.ts` races last-unit checkouts, two coupon redemptions and two full refunds against one payment |
| Admin permissions and operations | Automated | All 39 admin API routes call a permission guard; `tests/integration/admin.test.ts` checks role boundaries, last-owner guard, deactivation and settings validation |
| Mobile and desktop layouts | Reviewed headlessly | 12 routes captured at 360 px and 1280 px on 5 Dec 2026 and issues fixed; committed `npm run visual` now checks 10 routes (4 public, 3 customer, 3 admin) plus reduced-motion visibility. Real devices still open |
| Empty/error/loading states | Partial | Branded `error.tsx` and `not-found.tsx`; empty states exist per page, not systematically reviewed |
| Invoice and packing-slip output | Automated | `tests/integration/fulfillment.test.ts` asserts both printable pages render and are staff-only |
| Admin pages render with real data | Automated | 18 admin pages plus order and product detail in `scripts/smoke.mjs` |
| Customer pages render with real data | Automated | 19 customer pages in `scripts/smoke.mjs` |

## Security QA

| Item | Status | Evidence / gap |
| --- | --- | --- |
| Secret scanning | Automated | `npm run security` |
| Dependency advisory scan | Automated | `npm run security`; accepted findings below |
| `.env` never tracked | Automated | `npm run security` |
| Security headers (nosniff, frame deny, referrer, permissions, HSTS) | Configured | `next.config.ts` |
| Session cookies httpOnly/lax/secure-in-production | Configured | `src/lib/auth.ts` |
| OTP hashed, attempt limits, resend cooldown | Automated | `tests/integration/auth.test.ts` |
| Same-origin check on cookie-authenticated mutations | Automated | `tests/integration/auth.test.ts` (untrusted Origin rejected) |
| Authorization on admin routes | Automated | Permission guard in all 39 admin API routes; role boundary exercised in `tests/integration/admin.test.ts` |
| IDOR / resource ownership | Automated | Addresses, profile, orders, payments and returns exercised in the integration suites |
| Payment callback signature and replay protection | Automated | `tests/integration/payments.test.ts` (signature, amount, currency, replay, out-of-order, late capture) |
| Upload validation | Open | Uploads are metadata-only; a signed-upload flow still has to be built before real image uploads |
| Rate limiting across public mutations | Partial | `src/middleware.ts` limits every mutating API call per IP (auth bucket 120/min, writes 600/min). The window is shared through a Redis REST endpoint when `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN` are set, with an in-process fallback per instance; OTP and complaints also have durable limits. Set the two variables before scaling past one instance |
| Structured logging and request IDs | Automated | `src/middleware.ts` issues `x-request-id` and logs one JSON line per API request; `src/instrumentation.ts` logs unhandled errors |
| Production cookie/origin configuration | Open | `APP_BASE_URL` must be set to the real origin; HTTPS enforced at hosting |

## Performance QA

`npm run load` exercises catalog list/detail, COD checkout and the admin order
list under concurrency and reports p50/p95/p99. It has only been run against
the local dev database, so no production-like baseline exists yet. Before
launch, record:

- Catalogue listing and search response time on a production-like data volume.
- Product detail image loading and mobile Core Web Vitals.
- Checkout transaction latency under concurrent reservations.
- Admin order list with realistic order counts.
- Query plans for catalogue search, order listing and report queries.

## Business and legal readiness (external)

- Business registration, PAN/VAT applicability and e-commerce listing
  obligations confirmed by an accountant/lawyer.
- Tax-inclusive price display and invoice fields approved.
- Terms, privacy, shipping and returns policies reviewed.
- Consumer-rights and complaint process reviewed.
- Live eSewa/Khalti merchant accounts approved and credentials stored in the
  hosting secret manager.
- SMS sender/gateway configured (`SMS_API_URL`, `SMS_API_KEY`).
- Courier serviceability and COD remittance process tested with the partners.
- Support contact, escalation and incident contacts published.
- Product content, prices, images and stock verified.

## Launch rehearsal

| Step | Status |
| --- | --- |
| Apply committed migrations to an empty database | Passed (2026-12-03) |
| Seed reference and demo data | Passed (2026-12-03) |
| Controlled COD order end to end | Passed (`scripts/smoke.mjs`) |
| Payment and refund reconciliation | Open — sandbox only |
| Courier booking and handover | Open — manual workflow |
| Admin permission walkthrough | Passed against automated role checks; a human walkthrough is still recommended |
| Backup and restore drill | Blocked — the local `pg_dump` client (18.6) cannot dump the Prisma dev server (PostgreSQL 19); use a matching client on staging |
| Monitoring and health endpoint | Partial — `/api/health` reports database reachability and structured request logs exist; no external error-monitoring service is wired |
| Rollback / maintenance plan | Open |

## Known accepted dependency findings

`npm run security` reports three high-severity advisories in the Prisma CLI
toolchain (`prisma`, `@prisma/config`, `effect`, advisory
GHSA-7589-6fvf-x4pw). They are reachable only from the development CLI, which
is not part of the Next.js runtime bundle, and the only offered fix is a
breaking downgrade to Prisma 6.12.0. They are recorded in
`scripts/security-allowlist.json` until 2027-03-01 and must be revisited when
Prisma 8 is stable.

## Exit criteria

- [x] No unresolved critical/high severity defects found by the automated suites (four defects were found and fixed in this pass).
- [x] Critical purchase, inventory, payment, return and COD tests pass (`npm test`, `npm run test:integration`, smoke).
- [x] Dependency and secret scanning wired into the release checks.
- [ ] Real payment and courier integrations verified in sandbox.
- [ ] Business/legal prerequisites confirmed by professionals.
- [ ] Backup and restore demonstrated on production-like infrastructure.
- [ ] Owner sign-off.
