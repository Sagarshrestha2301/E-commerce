# AARAM — Nepal clothing e-commerce

Full-stack single-brand clothing store for Nepal, built from the specification in
`docs/`. Storefront, customer accounts, admin operations, catalogue, inventory,
checkout, payments, fulfilment, returns/refunds, reports and access control are
implemented as one Next.js App Router application.

## Stack

- Next.js 16 (App Router), React 19, TypeScript
- PostgreSQL with Prisma 7 (`prisma-client` generator + `@prisma/adapter-pg`)
- Tailwind CSS 4
- REST API under `/api/v1`; responses are `{ data }` or
  `{ error: { code, message, details } }`
- Money is stored as integer **paisa** (`BigInt`) and displayed tax-inclusive
- All timestamps are `timestamptz`

## Design

The interface uses exactly three brand colours — paper `#F2EDE4`, ink `#1A1714`
and natural indigo `#2E4152` — with Fraunces for display and Schibsted Grotesk
for text. Tints are derived from those three; red and green appear only as
functional states.

The storefront follows Nepali single-brand fashion conventions: a four-link
`Women / Men / New in / Sale` navigation, COD and returns in the header
ticker, a banner-and-promo homepage, NPR pricing and phone contact up front.

[`docs/06-visual-direction-2026.md`](docs/06-visual-direction-2026.md) records
the 2026 design research, the Nepal storefront research, the token rules and
the garment-tag / cloth-unroll motion system.

## Getting started

Requirements: Node 20+, npm, and a PostgreSQL database (local or the Prisma Dev
server bundled with Prisma 7).

```bash
npm install
cp .env.example .env      # then fill in DATABASE_URL and secrets

npx prisma migrate deploy # apply migrations
npx prisma db seed        # roles, catalogue, zones, coupons, demo orders
npm run dev               # http://localhost:3000
```

`npm install` runs `prisma generate` (postinstall) to build the typed client in
`src/generated/prisma`. Run `npx prisma generate` after any `schema.prisma`
edit; the generated folder is not committed.

Using Prisma's local dev database instead of installing PostgreSQL:

```bash
npx prisma dev -d -n ecommerce --db-port 5433
npx prisma dev ls         # copy the DATABASE_URL into .env
```

The Prisma Dev ports are allocated dynamically; update `DATABASE_URL` after a
restart if the printed URL changes. On Windows the dev server must be started
detached with `-d`, otherwise it exits with the terminal.

### Demo sign-in

Phone OTP is used for every account. In development (`OTP_DEV_MODE=true`) the
code is returned in the login response and shown on the login screen.

| Role | Phone |
| --- | --- |
| Owner (full admin) | `+9779800000001` |
| Staff (operations) | `+9779800000002` |
| Customer (demo orders) | `+9779811111111` |

Admin is at `/admin`; customers use `/account`. OTP requests are limited to five
per phone per ten minutes.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / serve |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Unit tests (`tsx --test`) |
| `npm run security` | Secret scan, tracked-env check and dependency audit |
| `npm run load` | Catalog, checkout and admin-order load test (dev/staging only) |
| `npm run db:migrate` | Prisma migrate (see limitation below) |
| `npm run db:seed` | Seed reference and demo data |

## What is implemented

- **Milestone 0–1** — foundation, schema, migrations, seed, money/error/API/auth
  helpers, audit log, idempotency, settings.
- **Milestone 2** — phone OTP authentication, hashed codes, resend/attempt
  limits, database-backed sessions, customer/staff roles.
- **Milestone 3** — catalogue, categories, audiences, variants, images, admin
  product CRUD, publish/archive, public search and filters.
- **Milestone 4** — inventory with on-hand/reserved quantities, adjustments,
  guest cart with merge on login, wishlist.
- **Milestone 5** — address book, delivery zones, quote, atomic stock
  reservation, order placement with `Idempotency-Key`, order history, customer
  cancellation before courier handover, reservation expiry job.
- **Milestone 6** — Cash on Delivery confirmation with expiry, online payment
  attempts, signed provider webhooks with replay protection, sandbox simulator,
  server-verified payment state only.
- **Milestone 7** — admin fulfilment, courier booking/handover (stock consumed at
  handover), tracking events, delivery attempts and COD settlement.
- **Milestone 8** — return/exchange requests, eligibility windows, approval,
  receiving, inspection with restock, replacement orders and refunds with
  remaining-balance checks.
- **Milestone 9** — account overview, orders, tracking, addresses, profile,
  returns, notifications, verified-purchase reviews, complaints, policy pages.
- **Milestone 10** — admin dashboard, returns, promotions, review moderation,
  complaints, reports, staff/roles, settings, audit log.
- **Milestone 11 (partial)** — responsive layouts, security headers,
  authorization checks on every admin route, same-origin checks on mutations,
  branded error and not-found states, per-request storefront rendering, focused
  unit tests, an end-to-end smoke script, and launch plumbing: a canonical
  `APP_BASE_URL`, `/api/health`, `robots.txt`, a catalogue-backed sitemap, a
  secret/dependency scan (`npm run security`) and a launch-readiness checklist
  in `docs/07-launch-readiness.md`.

## Verification

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run security
node scripts/smoke.mjs http://localhost:3000
```

The smoke script signs in with OTP, adds an item, quotes and places a COD order,
checks idempotency, confirms COD, verifies customer/admin authorization, and
renders every admin page. It reuses saved sessions in
`/tmp/aaram-smoke-sessions.json` to avoid OTP rate limits. It needs the dev
server and database running.

For latency under concurrency, run the load harness against a dev or staging app:

```bash
npm run load
node scripts/load.mjs --base http://localhost:3000 --concurrency 10 \
  --catalog-requests 200 --checkout-orders 5 --admin-requests 100 \
  --max-p95-ms 800
```

It measures catalog list/detail, COD checkout and the admin order list, prints
p50/p95/p99 and exits non-zero on failures or when `--max-p95-ms` is exceeded.
Checkout places real COD orders and reserves stock, so use a disposable
database. It needs `OTP_DEV_MODE=true` and seeded data.

## Architecture

```
src/app/(store)        storefront pages
src/app/admin          admin pages
src/app/api/v1         REST route handlers
src/components         storefront and admin UI
src/lib                auth, money, errors, API, validation, idempotency, settings
src/server/services    domain logic (catalog, cart, checkout, orders, payments,
                       inventory, shipments, returns, users, engagement, admin)
prisma/schema.prisma   data model
prisma/seed.ts         seed data
docs/                  product, API, state-machine and testing specifications
```

Stock is reserved with conditional SQL updates (`on_hand_qty - reserved_qty >=
quantity`) inside a serializable transaction; reservations are released on
cancellation/expiry and converted to stock deductions at courier handover.

## Known limitations and launch tasks

- **eSewa/Khalti are sandbox simulators.** No real provider adapter or
  credentials are wired. Webhooks are HMAC-verified against
  `PAYMENT_WEBHOOK_SECRET`, but a production integration must follow the
  providers' current server-to-server verification documentation.
- **SMS is not configured.** Without `SMS_API_URL`/`SMS_API_KEY`, development
  logs the OTP; production must supply an SMS gateway.
- **`prisma migrate dev` fails against the local Prisma Dev shadow database**
  (`relation "users" already exists`). Apply committed migrations with
  `prisma migrate deploy`; for schema changes, write the migration SQL manually
  and mark it with `prisma migrate resolve --applied`.
- **Storage uploads are metadata-only.** Product images are referenced by URL or
  object-storage key; a signed-upload flow is still required.
- **Milestone 11 launch readiness is not complete.** Real payment/courier
  credentials, legal/accounting review of tax-inclusive invoices and policies,
  load testing, backup/restore rehearsal, cross-route rate limiting and owner
  sign-off remain open; `docs/07-launch-readiness.md` tracks each item. Set
  `APP_BASE_URL` to the production origin so metadata, sitemap and same-origin
  checks do not fall back to localhost.
