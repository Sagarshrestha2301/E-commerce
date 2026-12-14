# AARAM — Nepal clothing e-commerce

A single-brand clothing store for Nepal: storefront, customer accounts, admin
operations, catalogue, inventory, checkout, payments, fulfilment,
returns/refunds, reports and access control in one Next.js App Router
application. It is built from the specifications in [`docs/`](docs/).

## Stack

- Next.js 16 (App Router), React 19, TypeScript 5.9
- PostgreSQL with Prisma 7 (`prisma-client` generator + `@prisma/adapter-pg`)
- Tailwind CSS 4, Motion for the small number of page transitions
- Zod for request and form validation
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
`Women / Men / New in / Sale` navigation, exchanges and delivery promises in
the header ticker, a banner-and-promo homepage, NPR pricing and phone contact
up front.

Motion follows the same material logic: the hero unrolls, editorial images
reveal as they enter, a 2 px ink hairline tracks reading progress, the header
steps aside on scroll and returns on scroll-up or keyboard focus, and the
add-to-bag button draws a check when it succeeds. Scroll-linked motion uses CSS
scroll/view timelines (off the main thread) and every entrance resolves to a
static state under `prefers-reduced-motion`.

Accessibility is part of the visual system rather than a later pass:

- Interactive rows, links, buttons and form controls have a 44 px target
  (`.tap`, `min-h-11`); the focus ring is contrast-checked against both paper
  and indigo surfaces.
- Secondary text uses the `--muted` token (ink at 62% on paper), which meets
  WCAG AA at body sizes; decorative low-opacity text was removed.
- Navigation is semantic — labelled `nav` elements with `aria-current`, real
  `fieldset`/`legend` groups, `scope`-ed tables and headings that match the
  page outline — not a visual tab bar built from links.
- Async results are announced (`role="status"` / `role="alert"`), errors focus
  the error heading on the error page, and `prefers-reduced-motion` disables
  the motion system.

[`docs/06-visual-direction-2026.md`](docs/06-visual-direction-2026.md) records
the 2026 design research, the Nepal storefront research, the token rules, the
garment-tag / cloth-unroll motion system and the storefront/admin
accessibility rules.

## Getting started

Requirements: Node 22 (`.nvmrc`), npm 10, and a PostgreSQL database (local or
the Prisma Dev server bundled with Prisma 7).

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

### Start the local database

This project keeps a PostgreSQL cluster in `.pgdata` on port 51214. Git ignores
that folder. The connection string is already in `.env`.

```bash
npm run db:start   # start the database
npm run db:stop    # stop it when you finish for the day
npm run db:seed    # load the demo catalogue (first run only)
```

If the terminal says `pg_ctl` was not found, add the PostgreSQL `bin` folder to
your PATH. If PostgreSQL stops with a shared memory error (code 487), run
`npm run db:stop`, then `npm run db:start` again.

### Demo sign-in

Phone OTP is used for every account. In development (`OTP_DEV_MODE=true`) the
code is returned in the login response and shown on the login screen.

| Role | Phone |
| --- | --- |
| Owner (full admin) | `+9779800000001` |
| Staff (operations) | `+9779800000002` |
| Customer (demo orders) | `+9779811111111` |

Admin is at `/admin`; customers use `/account`. OTP requests are limited to five
per phone per ten minutes. Staff holding `orders.read` receive an unread
notification for each new order, surfaced as a count on the admin navigation and
in the dashboard summary until it is marked read.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / serve |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run check` | Lint + typecheck + unit tests |
| `npm test` | Unit tests (`tsx --test`), 14 checks |
| `npm run test:integration` | HTTP integration suites against a running app |
| `npm run security` | Secret scan, tracked-env check and dependency audit |
| `npm run load` | Catalog, checkout and admin-order load test (dev/staging only) |
| `npm run visual` | Storefront, account and admin screenshots at 360/1280 px + reduced-motion checks |
| `npm run db:migrate` | Prisma migrate (see limitation below) |
| `npm run db:migrate:deploy` | Apply committed migrations |
| `npm run db:seed` | Seed reference and demo data |
| `npm run db:studio` | Prisma Studio |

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
- **Milestone 10** — admin dashboard, order board, returns, promotions, review
  moderation, complaints, reports, staff/roles, settings, audit log, staff
  new-order alerts.
- **Milestone 11 (partial)** — responsive layouts, security headers,
  authorization checks on every admin route, same-origin checks on mutations,
  branded error and not-found states, per-request storefront rendering,
  keyboard- and screen-reader-oriented storefront and admin surfaces, focused
  unit tests, ten integration suites (78 checks), an end-to-end smoke script,
  a load harness, a headless visual pass over all twelve storefront and admin
  routes at 360 px and 1280 px, a secret/dependency scan (`npm run security`)
  and a launch-readiness checklist in `docs/07-launch-readiness.md`.

Correctness under concurrency is covered explicitly: stock is reserved with
conditional SQL, so two customers cannot buy the last unit, and
`tests/integration/concurrency.test.ts` also races coupon redemptions and
double refunds against the same rows.

## Verification

```bash
npm run check                  # lint + typecheck + 14 unit tests
npm run test:integration       # 10 suites, 78 checks
npm run build
npm run security
npm run visual                 # screenshots + reduced-motion checks
node scripts/smoke.mjs http://localhost:3000
```

`npm run test:integration` needs the dev server, the database and
`OTP_DEV_MODE=true`. It writes real products, users and orders, so never point
it at production.

The smoke script signs in with OTP, adds an item, quotes and places a COD order,
checks idempotency, confirms COD, verifies customer/admin authorization, and
renders every admin and customer page. It reuses saved sessions in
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

`npm run visual` captures ten routes at 360 px and 1280 px in headless Chrome:
the public storefront (home, shop, product, cart) as a guest, account overview,
orders and wishlist as the seeded customer, and the admin dashboard, orders and
settings as the seeded owner. It then repeats the homepage with
`prefers-reduced-motion: reduce` forced. It fails on horizontal overflow, a
missing title, a rendered error page, a redirect away from a protected route,
a JavaScript exception, a header that does not hide and return correctly, a
reading-progress bar that does not track scroll, or a reveal that stays clipped
when motion is reduced. Screenshots are written to the git-ignored
`visual-review/`. It needs the dev server, seeded demo accounts and Chrome;
the signed-in routes also need `OTP_DEV_MODE=true`. Sessions are cached in the
OS temp directory so repeat runs do not exhaust the OTP limit; use
`--skip-auth` for a public-only run, `CHROME_PATH` if Chrome is not in a
standard location, and `--only`, `--width` or `--out` to narrow a run.

What these gates do **not** cover: real phones, screen reader passes,
production-like performance baselines, and admin or checkout actions. The
harness renders pages but does not place orders or press destructive controls,
so flows such as dispatch, refunds and address edits still need the integration
suites or a human. Screens, screen readers and outdoor contrast also need a
human. Those are manual launch tasks listed in
[`WHAT-YOU-NEED-TO-DO.md`](WHAT-YOU-NEED-TO-DO.md) and
[`docs/07-launch-readiness.md`](docs/07-launch-readiness.md).

## Architecture

```
src/app/(store)        storefront pages (shop, product, cart, checkout, account,
                       wishlist, policies, about, contact, complaint, search)
src/app/admin          admin pages
src/app/api/v1         REST route handlers
src/components         storefront and admin UI
src/lib                auth, money, errors, API, validation, idempotency,
                       settings, rate limiting
src/server/services    domain logic (catalog, cart, checkout, orders, payments,
                       inventory, shipments, returns, users, engagement, admin)
prisma/schema.prisma   data model
prisma/seed.ts         seed data
docs/                  product, API, state-machine, design and testing specs
scripts/               smoke, load and security-scan harnesses
```

Stock is reserved with conditional SQL updates (`on_hand_qty - reserved_qty >=
quantity`) inside a serializable transaction; reservations are released on
cancellation/expiry and converted to stock deductions at courier handover.
Mutating API calls are rate limited per IP in `src/middleware.ts`; set
`UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` so the window is shared
by every instance instead of per process.

## Known limitations and launch tasks

- **eSewa/Khalti adapters exist but are unconfigured.** Set
  `ESEWA_PRODUCT_CODE`/`ESEWA_SECRET_KEY` and `KHALTI_SECRET_KEY` to switch
  online payments from the sandbox simulator to the real providers (see
  `src/server/modules/payments/README.md`). Payment state is only set from
  server-to-server verification: eSewa response signature plus its status API,
  Khalti `/epayment/lookup/`. Khalti refunds call the merchant refund API;
  eSewa has no public refund API, so its refunds stay manual with a bank
  reference. Re-check both providers' docs before taking real money.
- **SMS is not configured.** Without `SMS_API_URL`/`SMS_API_KEY`, development
  logs the OTP; production must supply an SMS gateway.
- **`prisma migrate dev` fails against the local Prisma Dev shadow database**
  (`relation "users" already exists`). Apply committed migrations with
  `prisma migrate deploy`; for schema changes, write the migration SQL manually
  and mark it with `prisma migrate resolve --applied`.
- **Storage uploads are metadata-only.** Product images are referenced by URL or
  object-storage key; a signed-upload flow is still required.
- **The visual review covers two headless viewports, not real hardware.** All
  twelve storefront and admin routes were captured at 360 px and 1280 px and the
  layout issues found were fixed; the committed `npm run visual` harness now
  re-checks ten public, customer and admin routes, including reduced motion.
  Real phones, screen readers, 200% zoom and outdoor contrast still need a
  manual pass.
- **Milestone 11 launch readiness is not complete.** Real payment/courier
  credentials, legal/accounting review of tax-inclusive invoices and policies,
  production load baselines, backup/restore rehearsal, owner sign-off and
  error monitoring remain open; `docs/07-launch-readiness.md` tracks each item.
  Set `APP_BASE_URL` to the production origin so metadata, sitemap and
  same-origin checks do not fall back to localhost.
