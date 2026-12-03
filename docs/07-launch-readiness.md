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
npm run build
npm run security
node scripts/smoke.mjs http://localhost:3000
```

`npm run security` scans the working tree for committed secrets, fails if a
real `.env` file is tracked, and audits production dependencies against the
npm advisory database. Accepted findings live in
`scripts/security-allowlist.json` with a reason and a review date; the scan
starts failing once that date passes.

`scripts/smoke.mjs` is the HTTP end-to-end gate. It needs a migrated and
seeded database, a running server and `OTP_DEV_MODE=true`.

## Functional QA

| Item | Status | Evidence / gap |
| --- | --- | --- |
| Storefront browse → product → cart → checkout quote | Automated | `scripts/smoke.mjs` |
| COD order placement, idempotent retry, COD confirmation | Automated | `scripts/smoke.mjs` |
| Online payment journey (eSewa/Khalti) | Partial | Sandbox simulator only; no real provider adapter or credentials |
| Order cancellation | Unit | State-machine tests in `tests/unit/order-status.test.ts` |
| Courier dispatch, delivery exceptions, handover | Partial | Service-level rules and admin pages; no browser E2E |
| Returns, exchanges, refunds | Partial | Service rules and admin pages; no browser E2E |
| Admin permissions and operations | Partial | All 39 admin API routes call a permission guard; smoke asserts a customer cannot use the admin API. No per-role matrix test |
| Mobile and desktop layouts | Not verified | Responsive CSS exists; this pass did not include a visual review |
| Empty/error/loading states | Partial | Branded `error.tsx` and `not-found.tsx`; empty states exist per page, not systematically reviewed |
| Invoice and packing-slip output | Not re-verified | Implemented in Milestone 7; no automated content assertion |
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
| OTP hashed, attempt limits, resend cooldown | Implemented | `src/lib/auth.ts`; no automated test |
| Same-origin check on cookie-authenticated mutations | Implemented | `assertSameOrigin` in 48 route files |
| Authorization on admin routes | Implemented | Permission guard in all 39 admin API routes |
| IDOR / resource ownership | Implemented | Service-level ownership filters; only the admin-boundary case is smoke-tested |
| Payment callback signature and replay protection | Implemented | HMAC verification plus unique provider event keys; no automated test |
| Upload validation | Open | Uploads are metadata-only; a signed-upload flow still has to be built before real image uploads |
| Rate limiting across public mutations | Partial | OTP request/verify and complaints are limited; checkout, payment attempts and reviews are not |
| Production cookie/origin configuration | Open | `APP_BASE_URL` must be set to the real origin; HTTPS enforced at hosting |

## Performance QA

No measurements have been taken yet. Before launch, record:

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
| Admin permission walkthrough | Partial — boundary checked, roles not |
| Backup and restore drill | Blocked — the local `pg_dump` client (18.6) cannot dump the Prisma dev server (PostgreSQL 19); use a matching client on staging |
| Monitoring and health endpoint | Partial — `/api/health` reports database reachability |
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

- [ ] No unresolved critical/high severity defects.
- [x] Critical purchase, inventory and COD tests pass (`npm test`, smoke).
- [x] Dependency and secret scanning wired into the release checks.
- [ ] Real payment and courier integrations verified in sandbox.
- [ ] Business/legal prerequisites confirmed by professionals.
- [ ] Backup and restore demonstrated on production-like infrastructure.
- [ ] Owner sign-off.
