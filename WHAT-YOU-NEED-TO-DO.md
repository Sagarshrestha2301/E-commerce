# What you need to do yourself

Everything the code can do for you is built and tested. This file is the list of
things **only you can do**: create accounts, pay for services, make
business/legal decisions, and check the real thing on a phone.

Companion docs: [`docs/07-launch-readiness.md`](docs/07-launch-readiness.md)
(status), [`docs/05-development-roadmap-and-testing.md`](docs/05-development-roadmap-and-testing.md)
(annotated roadmap), [`README.md`](README.md) (how the app is put together).

---

## 0. One-time local setup

- [ ] Install Node 22 (`.nvmrc` says 22) and npm 10.
- [ ] Create `.env` from `.env.example` and fill in real local values.
- [ ] Start a PostgreSQL database (Prisma Dev, Docker, or local Postgres).

```bash
cp .env.example .env
npm install
npx prisma migrate deploy
npm run db:seed
npm run dev
```

- [ ] Run the automated gates once so you know your machine is healthy:

```bash
npm run check              # lint + typecheck + 14 unit tests
npm run test:integration   # 10 suites, 78 checks; needs the dev server + OTP_DEV_MODE=true
npm run build
npm run security
node scripts/smoke.mjs http://localhost:3000
```

Integration tests write to the same database as development. Do not point them
at production. They create test products, orders and users.

- [ ] Log in locally with a phone number (the dev OTP is shown on the login
      screen while `OTP_DEV_MODE=true`). Owner account is `+9779800000001`.

---

## 1. Decide and buy the external services

These are decisions, not code. Nothing below is connected yet.

| Decision | What to create | Where it goes |
| --- | --- | --- |
| Hosting | Vercel, a VPS, or a Node host that supports Next.js 16 | Deployment target |
| Production database | Managed PostgreSQL (Neon, Supabase, RDS, etc.) with daily backups | `DATABASE_URL` |
| SMS gateway | A Nepali SMS provider with an approved sender ID | `SMS_API_URL`, `SMS_API_KEY` |
| Payments | eSewa and/or Khalti merchant accounts (sandbox first) | `PAYMENT_WEBHOOK_SECRET`; real adapter still needs building |
| Courier | Pathao merchant account and/or Nepal Can Move | Booking refs are manual today; API still needs building |
| Image storage | S3-compatible bucket or Cloudinary (images are URL/metadata only today) | New upload flow + env vars |
| Shared rate limiting | Upstash Redis (only needed once you run more than one instance) | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` |
| Error monitoring | Sentry or similar (logs are structured JSON, but nothing ships them anywhere yet) | DSN + integration |

- [ ] Pick one option in each row and write the choice down.
- [ ] Do not paste credentials into chat, issues, or the repo. Keep them in the
      host's secret manager and your local `.env` only.

---

## 2. Deploy the app

- [ ] Create the production database and copy its connection string.
- [ ] Generate long random secrets (do not reuse the dev ones):

```bash
openssl rand -hex 32   # OTP_PEPPER
openssl rand -hex 32   # PAYMENT_WEBHOOK_SECRET
openssl rand -hex 32   # JOB_RUNNER_SECRET
```

- [ ] Set these production environment variables:

```text
DATABASE_URL=postgresql://...        # with sslmode=require for managed Postgres
APP_BASE_URL=https://your-domain.com
NEXT_PUBLIC_APP_URL=https://your-domain.com
OTP_PEPPER=<random 64 hex chars>
OTP_DEV_MODE=false                   # MUST be false
PAYMENT_WEBHOOK_SECRET=<random 64 hex chars>
PAYMENT_SANDBOX=false                # simulator is disabled in production
JOB_RUNNER_SECRET=<random 64 hex chars>
SMS_API_URL=<provider endpoint>
SMS_API_KEY=<provider key>
LOG_LEVEL=info
UPSTASH_REDIS_REST_URL=<optional, for shared rate limits>
UPSTASH_REDIS_REST_TOKEN=<optional, for shared rate limits>
```

- [ ] Deploy, then confirm `https://your-domain.com/api/health` returns
      `{"status":"ok","database":"up"}`.
- [ ] Confirm the site is HTTPS-only and the session cookie is `Secure`
      (browser dev tools → Application → Cookies → `session_token`).
- [ ] Run migrations as a controlled release step, not from the app:

```bash
npx prisma migrate deploy
```

- [ ] Seed **reference data only** in production (permissions, roles, courier
      and delivery-zone rows). `npm run db:seed` also inserts demo products and
      demo orders, so either ask me to split a reference-only seed or clean the
      demo rows out before launch.
- [ ] Change or remove the seeded owner phone `+9779800000001` if it is not
      your real number; promote your own account to owner instead.

---

## 3. Schedule the background worker

Reservations expire and unpaid orders are cancelled by a job, not by a timer
inside the app.

- [ ] Call this every 5–15 minutes from your host's cron/scheduler:

```bash
curl -X POST https://your-domain.com/api/v1/jobs/run \
  -H "Authorization: Bearer $JOB_RUNNER_SECRET"
```

- [ ] Verify it returns `{"data":{"expired":N,"checked":N}}` and that a test
      unpaid order becomes `cancelled` after its reservation window.

---

## 4. Payments (the biggest open item)

The eSewa and Khalti adapters are built and selected automatically once their
credentials are set (`src/server/modules/payments/README.md`). Without
credentials the app falls back to the sandbox simulator, so local development
and the test suites keep working.

- [ ] Open merchant/sandbox accounts with eSewa and Khalti.
- [ ] Set `ESEWA_PRODUCT_CODE`, `ESEWA_SECRET_KEY`, `KHALTI_SECRET_KEY` (and
      `KHALTI_BASE_URL=khalti.com/api/v2` plus the production eSewa URLs when
      going live). Keep them in the host's secret manager, never in the repo.
- [ ] Confirm `APP_BASE_URL` is the public HTTPS origin. The return URLs given
      to each provider are built from it:

```text
https://your-domain.com/api/v1/payments/returns/esewa/{reference}
https://your-domain.com/api/v1/payments/returns/khalti/{reference}
```

- [ ] Test in sandbox: success, customer cancellation, expiry, duplicate return,
      late success, wrong amount, and a refund.
- [ ] Khalti refunds are sent through the merchant refund API when configured.
      **eSewa has no public refund API** — refund in the eSewa merchant panel,
      then complete the refund in `/admin` with the bank reference.
- [ ] Only then set `PAYMENT_SANDBOX=false` and take real money.

Until this is done, keep online payments off or clearly labelled as a demo.

---

## 5. SMS

- [ ] Get a sender ID approved and test delivery to a real Nepali number.
- [ ] Set `SMS_API_URL` and `SMS_API_KEY`.
- [ ] Switch `OTP_DEV_MODE=false`.
- [ ] Request an OTP on a real phone and verify the code arrives and logs in.
- [ ] Confirm a provider outage shows an error rather than a fake "code sent"
      screen (the app returns a 500 when SMS delivery fails).

---

## 6. Courier and COD

- [ ] Decide whether the first launch is manual booking (current state) or API
      booking.
- [ ] If manual: train staff on assign → book (tracking number) → hand over →
      mark delivered → record COD settlement.
- [ ] If API: get Pathao / Nepal Can Move API credentials and docs; this is
      still to be built.
- [ ] Agree the COD remittance schedule with the courier and record settlements
      in `/admin` so collected cash is not confused with money received.
- [ ] Do one real test parcel end to end, including a failed delivery attempt.

Staff accounts with `orders.read` already receive an unread alert for each new
order: a count on the admin navigation and a list on the dashboard. Agree who
watches it and how quickly an order must be acted on.

---

## 7. Images and product content

- [ ] Choose image storage (see §1). Today the admin can attach an image URL or
      storage key, but there is no upload flow.
- [ ] Once storage is chosen, I can add signed uploads and wire the product
      form to it.
- [ ] Enter the real catalogue: names, descriptions, fabric/fit/care, sizes,
      colours, SKUs, prices, stock and at least one image per product.
- [ ] Check a product on a phone: size selector, add to cart, checkout.
- [ ] Confirm every policy page (`/policies/shipping`,
      `/policies/returns-exchanges`, `/policies/privacy`, `/policies/terms`)
      matches how you actually operate. They currently say "last updated
      4 December 2026" and are marked as drafts in `docs/07`.

---

## 8. Backups, monitoring and incidents

- [ ] Turn on the database provider's daily backups **and** point-in-time
      recovery if available.
- [ ] Do a restore drill on staging and time it. The local `pg_dump` 18.6 client
      cannot dump the Prisma Dev PostgreSQL 19 server, so use a matching client
      on staging.
- [ ] Confirm you can restore yesterday's data into a fresh database.
- [ ] Wire the structured logs (`http.request`, `http.unhandled_error`) and
      `/api/health` into your host's log/alerting service.
- [ ] Write down who is called when the site is down, payments fail, or stock is
      wrong.
- [ ] Rotate the dev secrets before launch. If a secret was ever pasted
      somewhere public, rotate it again.

---

## 9. Legal, tax and business (external professionals)

The storefront policy pages state current practice, not approved legal text.
Keep the site private or clearly marked as a demo until these are done.

- [ ] Register the business and confirm PAN/VAT applicability.
- [ ] Confirm e-commerce portal/listing obligations in Nepal.
- [ ] Have an accountant approve tax-inclusive pricing and the invoice fields
      (the invoice currently says prices include applicable taxes and is not a
      VAT tax invoice).
- [ ] Have a lawyer review the terms, privacy, shipping and returns/exchanges
      policies, and the consumer-complaint process.
- [ ] Confirm the voluntary size-exchange window (`orders.exchangeWindowDays`,
      default 3 days) does not undercut statutory remedies.
- [ ] Confirm the refund method and timeline for COD orders (bank transfer with
      a recorded reference is enforced in code).
- [ ] Publish a real support phone/email and escalation path, and put the
      registered business name, PAN/VAT and address on the terms page.

---

## 10. Accessibility and devices (checked by a person, not a test)

The storefront and admin were rewritten for keyboard and screen-reader use, 44 px
targets and AA contrast, but that was verified in code and rendered HTML only.
A human has to confirm it on real hardware.

- [ ] Tab through the storefront: header, shop filters, product size selector,
      add to bag, cart, checkout, login. Focus should always be visible.
- [ ] Do the same through admin: orders board, order detail, product form,
      settings. Every control should announce a useful name.
- [ ] Use a screen reader on one phone (VoiceOver or TalkBack): browse → product
      → add to bag → checkout. Confirm form errors and "added to bag" messages
      are announced.
- [ ] Check 200% browser zoom and large-text settings: nothing should overlap
      or be cut off.
- [ ] Check the palette on a real phone outdoors; the `--muted` grey is the
      first thing to fail in sunlight.
- [ ] Turn on "reduce motion" and confirm the page still works without the
      entrance animations.

---

## 11. Manual QA before launch (things tests cannot judge)

- [ ] Walk the full customer journey on a real phone, on mobile data:
      browse → product → cart → login → address → COD checkout → confirm COD.
- [ ] Do the same journey as staff on desktop: order → dispatch → handover →
      delivered → COD settlement.
- [ ] Request a return and an exchange; confirm the customer sees a clear status.
- [ ] Check empty states (empty cart, no orders, no notifications, empty
      wishlist), error pages, and slow-network loading.
- [ ] Review every page at 360 px and on a laptop in a real browser. A headless
      pass at both widths on 5 December 2026 fixed hero contrast, invisible
      sale-tile text, product-card truncation, cart price wrapping and the
      floating WhatsApp tag covering content. Re-run `npm run visual` (needs the
      dev server, seeded demo accounts and `OTP_DEV_MODE=true`) after design
      changes, then confirm the result on your own hardware.
- [ ] Review the admin order list on a laptop screen with realistic order counts.
- [ ] Spot-check the printed invoice and packing slip on paper.

---

## 12. Known code gaps you can hand back to me

These are not blockers you must do yourself — they are remaining build items:

- [ ] Real eSewa/Khalti adapters and courier API integration.
- [ ] Object-storage upload flow.
- [ ] Return-to-sender workflow and automated refund retry/reconciliation.
- [ ] Run `npm run load` on production-like data (disposable database — it
      places real COD orders) and record the p50/p95/p99 results.
- [ ] Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` before running
      more than one app instance so rate limits are shared (without them each
      instance keeps its own window).
- [ ] Error-monitoring SDK once you pick a provider.

---

## 13. Launch-day checklist

- [ ] `OTP_DEV_MODE=false`, `PAYMENT_SANDBOX=false`, real secrets set.
- [ ] Migrations applied; reference data seeded; demo data absent.
- [ ] `/api/health` green; HTTPS and Secure cookie confirmed.
- [ ] SMS sends a real OTP; login works on a real phone.
- [ ] One real COD order placed, confirmed, dispatched, delivered, settled.
- [ ] One real payment (sandbox) captured and refunded.
- [ ] Scheduler running and reservations expiring.
- [ ] Backups on; restore tested; support contacts published.
- [ ] Owner sign-off recorded in `docs/07-launch-readiness.md`.
