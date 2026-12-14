# 06 Visual direction (2026 revision)

**Status:** Implemented on the storefront and the admin shell, 14 Dec 2026. Replaces the 2026-12-05 build.
**Not verified yet:** axe run, keyboard pass on checkout, screen reader pass, 200% zoom, and the ViewTransition and Motion layers in section 6.
**Applies to:** storefront, account area, admin
**Supersedes:** paper / ink / indigo palette, Fraunces + Schibsted Grotesk, garment-tag motif, fabric-motion system

How to read the evidence labels in this doc:

- **Verified** means I found it in a primary or reputable source (listed in References).
- **Computed** means I calculated it (contrast ratios, with the script in the migration notes).
- **Proposed** means it is a design decision or a target, not a fact.
- **Carried over** means it came from the previous revision and was not re-checked.

---

## 1. Why the old direction is being replaced

The previous revision was already a correction away from the common generated look, but it still lands close to it: an off-white ground, a serif display face, a single restrained accent, small tracked labels, hairline rules and a slow parallax drift. Webflow's 2026 trend review names the underlying problem as visual sameness and says the response is a visual language that is recognisably yours, built from custom effects and full color systems instead of one accent color (Webflow, Dec 2025, Verified).

Three further reasons:

1. **The accent system was too narrow.** One indigo accent across storefront and admin gave no way to separate action, information and promotion without borrowing tints.
2. **No dark mode.** The old doc specified one light theme only.
3. **Some of its accessibility claims were off or untested** (section 8).

The Nepal retail conventions from the previous revision stay: four navigation items, a service strip with COD and returns, a banner-led homepage, NPR prices, visible discounts, trust cues near the buy button, mobile first. Those were Carried over and the store counts and traffic figures in them were not re-checked here.

---

## 2. Strategy: what the design has to achieve

Framed with the ux-strategy method (outcome, job, opportunity, metric, ethics check). All targets are Proposed until there is baseline data.

**Product outcome.** A shopper on a mid-range phone can choose a size and place a cash-on-delivery order without calling the shop.

**Main job.** When I find a piece I like on my phone, I want to know it will fit, arrive, and be returnable, so I can order without risk.

**Opportunities (customer words, no solutions):**

| # | Opportunity |
|---|---|
| 1 | I can't tell whether my size is in stock until I tap it. |
| 2 | I don't trust paying before I see the cloth. |
| 3 | I lose the page when I go back from a product to the list. |
| 4 | The site is slow on my data connection. |
| 5 | I can't read or use the page comfortably (low vision, one hand, bright sun). |

**Metrics (HEART, Proposed).**

| Dimension | Metric | Starting target |
|---|---|---|
| Happiness | Post-order one-question rating | Collect baseline first |
| Engagement | Product views per session | Collect baseline first |
| Adoption | Share of visitors who add to bag | Collect baseline first |
| Retention | Repeat purchasers in 90 days | Collect baseline first |
| Task success | COD checkout completion on mobile | Collect baseline first |

Core Web Vitals at the 75th percentile are the only targets with a standard behind them: LCP at or under 2.5 s, INP at or under 200 ms, CLS at or under 0.1 (web.dev, Verified).

**Responsibility check.**

| Dimension | Risk | Decision |
|---|---|---|
| Harm | Dark patterns on sale urgency | No countdown timers, no fake scarcity. Stock counts show real stock. |
| Access | Low bandwidth, older Android, low vision, Nepali readers | Performance budget in section 11, contrast and target rules in section 8, Devanagari-capable type in section 5. |
| Sustainability | Heavy motion and large images waste data | CSS-first motion, compressed images, one hero image per page. |

---

## 3. Direction: the stitch

The brand idea is tailoring. A running stitch is the one signature device, and it appears in three places only:

1. a dashed thread that draws down the left edge of long pages as you scroll (reading progress),
2. the divider between sections and inside tables,
3. the active-state mark under the current navigation item.

Everything else stays plain so the stitch carries the identity. A woven geometric band, drawn from Dhaka cloth patterns, appears in exactly two places: the footer's top edge and the 404 page. Treat this as a design reference to confirm with whoever owns the brand story.

### Principles

| Principle | What it means in practice |
|---|---|
| Photography leads | Real product photographs fill the grid. No illustration, no gradients as decoration. |
| One memorable thing | The stitch. If a new element competes with it, cut the new element. |
| Few words | Short headings, one line of support, facts near the buy button. |
| Motion answers an action | Scroll progress, route changes, bag and size changes. No ambient loops. |
| Works on a bad phone | Budget in section 11 gates every addition. |

### Layout concept (mobile first, left aligned, ragged right)

```
Service strip (static, 2 lines: COD, returns, phone)
Header: logo | Women  Men  New In  Sale | search  wishlist  bag(n)
Hero: one full-bleed photo, headline bottom-left, one action
Promo: one wide tile + one narrow tile (asymmetric)
Shop by type: 4 image tiles, horizontal snap on mobile
New arrivals: 2 columns mobile, 4 desktop, image first, price under
Feature: one product, sticky detail panel on desktop
Best sellers
Service notes: delivery window, returns, COD, phone
Footer: woven band, links, one oversized wordmark
```

Corner radius follows hierarchy: 0 on photographs, 12px on panels and drawers, full pill on buttons and tags. Line length stays under 70 characters.

---

## 4. Palette

Five brand colors plus cool neutrals, replacing the three-color rule. Each color has one job. Names come from Nepali words for the thing each color is taken from; token names describe the role so the code stays readable.

### Light theme (Computed contrast against the listed background)

| Role token | Name | Hex | Job | Contrast |
|---|---|---|---|---|
| `--bg` | Himal (snow) | `#F2F5F7` | Page ground | n/a |
| `--surface` | Himal deep | `#E3E9ED` | Bands, table rows, inputs | n/a |
| `--raised` | White | `#FFFFFF` | Drawers, dialogs, form panels | ink on it 17.55:1 |
| `--ink` | Kaalo | `#1B1530` | Text, dark bands, focus ring | 16.03:1 on `--bg` |
| `--muted` | Kaalo soft | `#4B4560` | Secondary text | 8.27:1 on `--bg`, 7.39:1 on `--surface` |
| `--action` | Gurans (rhododendron) | `#C1124A` | Buy and primary actions, sale price, errors with icon | white on it 6.08:1, as text on `--bg` 5.55:1 |
| `--link` | Tal (lake) | `#0E6B67` | Links, in-stock, information | 5.78:1 on `--bg`, 5.17:1 on `--surface` |
| `--highlight` | Sayapatri (marigold) | `#F5B301` | Sale and new tags, filled only | Kaalo text on it 9.47:1 |

Rules:

- Marigold only appears as a fill with Kaalo text on it. Against the light ground it is 1.69:1, so it never carries meaning alone and never appears as text, an icon or a border on light.
- Gurans carries buy actions and sale prices. Because crimson also reads as "error", every error uses an icon and a text label as well (WCAG 1.4.1).
- Success states use Tal with a check icon and text. No separate green is introduced.
- Hover and pressed states come from `color-mix` on the base token. Re-check contrast whenever a mix is added.

### Dark theme (Computed against `--bg` unless noted)

| Role token | Hex | Contrast |
|---|---|---|
| `--bg` | `#14102A` | n/a |
| `--surface` | `#1F1A38` | n/a |
| `--ink` (text) | `#EEF1F4` | 16.29:1 |
| `--muted` | `#ABA6C0` | 7.87:1 on `--bg`, 7.08:1 on `--surface` |
| `--action` | `#FF7096` | 7.04:1 as text; Kaalo-dark text on it 7.04:1 |
| `--link` | `#4FC3BC` | 8.67:1 on `--bg`, 7.81:1 on `--surface` |
| `--highlight` | `#F5B301` | 9.96:1 on `--bg` |

The theme follows `prefers-color-scheme` by default, with a visible toggle that stores the choice per browser.

### Tokens (Tailwind v4, CSS-first)

Tailwind v4 moves configuration into CSS through `@theme` and accepts hex, RGB, HSL or OKLCH values (LogRocket, Laravel News, Verified). The values below use hex so they match the contrast table exactly.

```css
@import "tailwindcss";

@theme {
  --color-bg: #F2F5F7;
  --color-surface: #E3E9ED;
  --color-raised: #FFFFFF;
  --color-ink: #1B1530;
  --color-muted: #4B4560;
  --color-action: #C1124A;
  --color-link: #0E6B67;
  --color-highlight: #F5B301;

  --radius-panel: 12px;
  --ease: cubic-bezier(.2, 0, 0, 1);
  --ease-out: cubic-bezier(.22, 1, .36, 1);
  --dur-1: 140ms;
  --dur-2: 240ms;
  --dur-3: 420ms;
}

:root { color-scheme: light dark; }

@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --color-bg: #14102A;
    --color-surface: #1F1A38;
    --color-raised: #1F1A38;
    --color-ink: #EEF1F4;
    --color-muted: #ABA6C0;
    --color-action: #FF7096;
    --color-link: #4FC3BC;
  }
}
:root[data-theme="dark"] {
  --color-bg: #14102A;
  --color-surface: #1F1A38;
  --color-raised: #1F1A38;
  --color-ink: #EEF1F4;
  --color-muted: #ABA6C0;
  --color-action: #FF7096;
  --color-link: #4FC3BC;
}
```

Text on `--color-action` is white in light mode and `#14102A` in dark mode. Define that as its own token (`--color-on-action`) so buttons do not hard-code it.

Focus ring: a two-tone ring, 2px `--ink` with a 2px `--bg` offset, on every interactive element. It stays visible on photographs, on the action color and on dark bands.

---

## 5. Typography

| Role | Family | Why |
|---|---|---|
| Display | Bricolage Grotesque (variable, width and optical size axes) | A characterful grotesque with a width axis, so a condensed heavy setting can carry headlines on a phone. |
| Text and UI | Mukta | Humanist, with Latin and Devanagari in one family, so product names and prices in Nepali sit well beside English. |
| Devanagari fallback | Noto Sans Devanagari | Fallback if Mukta weights are missing. |

Proposed, and not verified in this revision: confirm weights, axes, licence and Devanagari coverage on Google Fonts before committing, and load through `next/font` so files are self-hosted. This swaps out Fraunces and Schibsted Grotesk entirely.

Scale: 16px body at 1.6 line height; headings use `clamp()` from 2.5rem to 5rem. Sentence case for buttons, body, helper text and errors. Title Case for page titles and navigation (section 9). No tracked all-caps labels above headings. All-caps stays for acronyms only (COD, NPR, SKU).

---

## 6. Motion system

Rule of thumb: use CSS where CSS can do it, and Motion where it can't.

**Why CSS first now.** Scroll-driven animations became Baseline newly available on 27 October 2026 when Firefox 159 enabled them, joining Chrome and Edge 115 and Safari 26 (web.dev, InfoQ, Verified). They run on the compositor thread, so they stay smooth when the main thread is busy. Keep an `@supports (animation-timeline: scroll())` guard so older browsers render the final state. Write `animation-timeline` as its own declaration, not inside the `animation` shorthand, and give the animation a non-zero duration such as `1ms` for Firefox (dev.to, MDN notes via InfoQ, Verified).

| Moment | Tool | Spec |
|---|---|---|
| Stitch progress line | CSS `scroll()` timeline | Draws with scroll position. Static and fully drawn under reduced motion. |
| Section and card reveal | CSS `view()` timeline, `animation-range: entry` | One reveal per region, not per element. Opacity and a 12px transform only. |
| Card to product page | React `<ViewTransition>` with Next.js `<Link transitionTypes>` | Shared image morphs from card to product hero. App Router only. Next.js 16.2 added `transitionTypes` (Next.js, Verified). |
| Size selector mark, bag drawer, quantity change | Motion (`motion/react`) with `layoutId`, `AnimatePresence`, springs | Motion handles layout and exit animations that CSS cannot (motion.dev, Verified). |
| Add to bag confirmation | Motion or one CSS keyframe | The check draws once. The bag count bumps once. |
| Hero | CSS, plays once | One 600ms settle on load. No continuous drift. |

Motion details:

- Load features lazily with `LazyMotion` to hold bundle size down. Motion documents this under "Reduce bundle size".
- Spring starting values: stiffness 200, damping 18, mass 1, taken from Motion's own example. Tune by feel, then freeze them as tokens.
- Respect reduced motion in both layers: `@media (prefers-reduced-motion: reduce)` in CSS and `useReducedMotion()` in React.
- Animate transform, opacity, clip-path and color only. No width, height or top.

Removed from the previous revision: the infinite service ticker, the hero and feature parallax drift, the garment-tag swing, the cloth-unroll image reveal. Reasons are in section 8.

---

## 7. Components and 21st.dev

21st.dev is a community registry of React components built on Tailwind and Radix UI, installed through the shadcn CLI, for example `npx shadcn@latest add "https://21st.dev/r/shadcn/accordion"` (21st.dev GitHub, Verified). Its directory also lists third-party registries that ship Motion-based components on Tailwind v4. Treat everything there as code you are adopting, not a library you trust.

Where to use it:

| Need | Component type |
|---|---|
| Product details and FAQ | Accordion |
| Bag drawer, filters on mobile | Sheet or dialog |
| Search | Command palette |
| Add-to-bag confirmation | Toast |
| Image gallery | Carousel with button controls |

Adoption checklist, to run per component before it merges:

1. Built on Radix or Base UI primitives, so keyboard and screen reader behavior come with it.
2. Restyled with the tokens in section 4. No hard-coded colors, no demo copy.
3. Visible two-tone focus ring and a 44px hit area (house rule; WCAG 2.5.8 AA minimum is 24px).
4. Respects reduced motion.
5. No remote image URLs and no unpinned third-party scripts.
6. Licence checked and the source recorded in `docs/third-party-ui.md` with the component name, registry URL and date installed. For a portfolio, this record is also what shows you can tell your code from adopted code.
7. Any drag interaction has a button alternative (WCAG 2.5.7).

Cap the adopted set at around six components. Anything beyond that is a sign the design is being assembled instead of designed.

**UI UX Pro Max.** The repo describes a design-system generator that goes from product to style, palette, type, effects, anti-patterns and a pre-delivery checklist (GitHub, Verified). I used that sequence as a structure for this revision but did not run its CLI. If you want its output as a second opinion, install it per its README and run its `--design-system` search against this brief, then compare it with sections 3 to 5 and note where it disagrees.

---

## 8. Accessibility

Target: WCAG 2.2 AA. The European Accessibility Act has applied to digital products since June 2025 and tracks WCAG, per a secondary source (dev.to). Confirm the legal position against the Act itself if you sell into the EU; this store is a Nepal retail build, so treat it as a quality bar.

### Audit of the previous revision (from the doc only; the running site was not tested)

| # | Finding | Criterion | Severity | Fix in this revision |
|---|---|---|---|---|
| 1 | Service ticker scrolled continuously with no stated way to pause | 2.2.2 Pause, Stop, Hide (A) | Major | Replaced with a static strip. |
| 2 | Continuous hero and feature drift | 2.2.2, vestibular comfort | Minor | Hero settles once; drift removed. |
| 3 | Header hides on scroll down, returns on up or focus | 2.4.11 Focus Not Obscured (AA) | Minor, verify | Set `scroll-padding-top` to the header height and test tabbing with the header visible and hidden. |
| 4 | Contrast figures in the doc were stated as about 8.8:1 and about 16:1 | n/a | Minor, documentation | Recomputed: indigo on paper is 9.03:1, paper on ink is 15.31:1. Superseded by section 4. |
| 5 | Red and green functional states | 1.4.1 Use of Color | Minor, verify | Every state pairs an icon with text. |
| 6 | Authentication method not specified | 3.3.8 Accessible Authentication (AA) | Open | No puzzle CAPTCHAs, allow paste and password managers, offer email or OTP that can be pasted. |
| 7 | Checkout flow not specified | 3.3.7 Redundant Entry (A) | Open | Billing defaults to shipping. Do not ask for the same data twice. |
| 8 | Phone number placement | 3.2.6 Consistent Help (A) | Open | Same contact location on every page: strip and footer. |

### Requirements for this build

| Area | Requirement |
|---|---|
| Contrast | Text 4.5:1, large text and UI parts 3:1, both themes. Values in section 4. |
| Targets | 44px for icons and purchase controls. Never below the 24px AA minimum (W3C, noibu, Verified). |
| Focus | Two-tone ring everywhere. Sticky elements must not cover the focused item (2.4.11). |
| Forms | Visible label on every field, errors tied to the field and announced, no placeholder-only fields. |
| Stock states | Sold-out sizes stay focusable and announce "sold out". |
| Motion | No auto-playing movement over 5 seconds without a pause control. Reduced motion removes entrance, scroll-linked and header animations and leaves content visible. |
| Dragging | Any swipe or drag has a button alternative. |
| Admin | Product image upload requires alt text. Row actions carry the order number, SKU or customer in their accessible name. |
| Testing | axe in CI, keyboard-only pass on checkout, one screen reader pass (NVDA or VoiceOver), 200% zoom. Automated scanning catches only part of the issues, and the new 2.2 criteria are weakly covered by scanners. |

---

## 9. Microcopy

Applied from the ux-writing method: purposeful, concise, conversational, clear. Capitalization: Title Case for page titles, dialog titles and navigation; sentence case for everything else; no all-caps outside acronyms. Contact hours and delivery windows below are placeholders to be replaced with the shop's real numbers.

| Element | Copy |
|---|---|
| Navigation | Women, Men, New In, Sale |
| Service strip | Cash on delivery. Easy returns. Call [phone], [hours]. |
| Primary action | Add to bag |
| Checkout action | Place order |
| COD note under the action | Pay in cash when it arrives. Delivery in [n] days. |
| Size not chosen | Choose a size to add this to your bag. |
| Sold-out size (announced) | Size M, sold out |
| Sold-out panel | Size M is sold out. Choose another size or get a restock message. |
| Added | Added to bag |
| Empty bag | Your bag is empty. See what's new. |
| Page title | Your Bag |
| Payment or order failure | Couldn't place your order. The connection dropped. Check your network and try again. |
| Field error | Phone number must be 10 digits |
| Order success | Order placed. We'll call to confirm delivery. |
| 404 | We can't find that page. Go to New In. |

Link text names the destination ("Read the returns policy"), never "click here".

---

## 10. Stack and architecture

You asked for the MERN stack with Postgres. Swapping MongoDB for PostgreSQL makes it PERN (Postgres, Express, React, Node), and I'll use that name.

| Layer | Choice | Evidence |
|---|---|---|
| Database | PostgreSQL 18 | Released 25 Sep 2025. Adds asynchronous I/O (up to 3x faster storage reads in the release notes) and a built-in `uuidv7()`, which gives time-ordered IDs that index better than random UUIDs (postgresql.org, Verified). |
| ORM | Prisma 7 or Drizzle (decision D-2) | Prisma 7 ships a Rust-free TypeScript client, reported by Prisma as about 90% smaller output and about 3x faster queries. Drizzle's runtime is still smaller, and Prisma's own docs and Vercel's comparison agree on that (Prisma, Vercel, Verified). |
| API | Express 5.1 | `latest` on npm since 31 Mar 2025. Rejected promises in async handlers reach the error handler automatically. Requires Node 18 or higher (Express blog, Verified). |
| Runtime | Node 24 | Ships npm 11 and V8 13.6. Its release post schedules LTS for October 2025; confirm current status on nodejs.org before pinning (Node.js, Verified). |
| React layer | Next.js 16 with React 19.2 | Turbopack stable and default, stable React Compiler, Cache Components, View Transitions, `<Activity/>` (Next.js, Verified). |
| Styling | Tailwind CSS v4 | CSS-first `@theme` configuration (Tailwind, Verified). |
| Motion | `motion/react` | Layout, gesture and scroll animation, `useReducedMotion` (motion.dev, Verified). |

### Decisions you need to make

**D-1: Where does Express go?** The file references in this repo (`src/app/...`) point to Next.js App Router, which already does server work through Route Handlers and Server Actions.

| Option | Gain | Cost |
|---|---|---|
| A. Next.js only | Fewer moving parts, uses Cache Components directly | No standalone API to show, and "Express" is not on the résumé line for this project |
| B. Next.js front end plus a separate Express 5 API | Shows API design, validation, rate limiting and tests as separate work, matches the PERN label | Two deploys, CORS, a second auth boundary, more to test |

My recommendation is A unless you can commit to B with an OpenAPI spec, request validation and API tests. A half-finished B reads worse in review than a clean A. This is your call, and it changes the migration plan.

**D-2: Prisma or Drizzle?** Pick Prisma 7 if you want schema-first migrations and fast onboarding. Pick Drizzle if one of your goals is SQL fluency, since you write queries closer to SQL. Either is defensible. Make the choice once and record it as an ADR.

Design-relevant data requirements, whichever option you choose: per-size stock (drives the sold-out state), a sale price and original price, alt text per image (required), an image focal point for cropping, and an optional Nepali name field.

---

## 11. Performance budget (Proposed)

| Metric | Target | Basis |
|---|---|---|
| LCP | at or under 2.5 s | web.dev threshold, Verified |
| INP | at or under 200 ms | web.dev threshold, Verified |
| CLS | at or under 0.1 | web.dev threshold, Verified |
| Test conditions | Throttled slow mobile connection, mid-range Android | My choice for the Nepal audience |
| First-load JavaScript per route | Set after the first build from the real number, then hold the line | No figure is claimed here |

Rules: set width and height on every image, mark only the hero as priority, serve AVIF or WebP through `next/image`, keep one hero per page, load Motion features lazily. Measure in field data once there is traffic; use lab runs until then and say which one a number came from.

---

## 12. Portfolio packaging

Reviewers read the README before they open the app. Put these in the repository:

1. A case study at the top of the README: the problem, the decision on stack, three screenshots, and what you would change.
2. An architecture diagram and the ADR log (D-1 and D-2 first).
3. Test evidence: what runs in CI, and the real coverage number.
4. An accessibility statement: what you tested, with which tools, and what you did not test.
5. Core Web Vitals or Lighthouse results with the date, device and conditions.
6. A live demo with seeded data, plus a 90-second screen recording.
7. `docs/third-party-ui.md` crediting every adopted component (section 7).

Only claim what you measured. "Passes WCAG 2.2 AA" is a claim you need an audit to support; "keyboard tested on checkout, axe clean on 6 templates" is one you can support today.

---

## 13. Migration checklist

Do these in order, each as its own commit, so you can review and revert each step.

1. Replace tokens in `src/app/globals.css` with section 4, add the dark theme and the focus ring. Run the contrast script against any new pair.
2. Swap fonts in `src/app/layout.tsx` through `next/font`; verify Devanagari renders.
3. Rebuild `Header` (four links, stitch active mark, static service strip above it), then `Footer` (woven band, one wordmark).
4. Rebuild `Hero` (single photo, one 600ms settle) and `ProductCard` (image first, price under, sold-out and sale states with icon and text).
5. Add the stitch scroll line and the CSS `view()` reveal behind `@supports`.
6. Add card to product `<ViewTransition>` with `transitionTypes`.
7. Add Motion for the size selector, bag drawer and quantity, loaded through `LazyMotion`.
8. Adopt 21st.dev components one at a time with the section 7 checklist.
9. Restyle admin: Himal ground, Kaalo text, Gurans for destructive and primary actions, Tal for links. Require alt text on upload.
10. Run axe, a keyboard pass on checkout, a screen reader pass and a 200% zoom pass. Fix, then record results in the README.
11. Update this doc's status from Proposed to Implemented, and only then.

Contrast check script used for the tables above (WCAG relative luminance):

```python
def lin(c):
    c /= 255
    return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4

def lum(h):
    h = h.lstrip('#')
    r, g, b = (int(h[i:i+2], 16) for i in (0, 2, 4))
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)

def ratio(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)
```

---

## 14. Open items

| Item | Status |
|---|---|
| Real product photography | Required. The direction fails without it. |
| Brand name, voice and story for the woven band | Needs the owner. |
| Font weights, axes, licence, Devanagari coverage | Not verified. |
| Nepal mobile share (85 to 90%) and COD preference (68%) | Carried over, not re-checked. |
| Payment methods beyond COD | Not covered by this doc. |
| Node 24 LTS status today | Confirm on nodejs.org. |
| EAA legal scope for this store | Secondary source only. |
| D-1 (Express or not) and D-2 (ORM) | Your decision. |

---

## References

Design and trends

- Webflow, "8 web design trends to watch in 2026": https://webflow.com/blog/web-design-trends-2026
- Wix, Shopify, Envato, Amariq and Figma trend pieces cited in the previous revision were not re-checked here.

Platform and framework

- Next.js 16: https://nextjs.org/blog/next-16
- Next.js 16.2 (`transitionTypes`): https://nextjs.org/blog/next-16-2
- Scroll-driven animations reach Baseline, web.dev, October 2026: https://web.dev/blog/web-platform-10-2026
- Firefox 159 and scroll-driven animations, InfoQ: https://infoq.com/news/2026/12/firefox-159-scroll-animations
- Scroll-driven animations implementation notes: https://dev.to/richicodes/scroll-driven-animations-are-baseline-at-last-3c8g
- Motion for React: https://motion.dev/docs/react
- Motion documentation index: https://motion.dev/llms.txt
- Tailwind CSS v4 announcement coverage: https://laravel-news.com/tailwind-css-v4-is-now-released
- Tailwind v4 `@theme` and color formats: https://blog.logrocket.com/getting-ready-tailwind-v4

Backend

- PostgreSQL 18 release: https://www.postgresql.org/about/news/postgresql-18-released-3142/
- Prisma 7 announcement: https://www.prisma.io/blog/announcing-prisma-orm-7-0-0
- Prisma and Drizzle comparison, Vercel: https://vercel.com/i/prisma-vs-drizzle-orms
- Express 5 release: https://expressjs.com/2024/10/15/v5-release
- Express 5.1 as npm default: https://expressjs.com/de/blog/2025-03-31-v5-1-latest-release
- Node.js 24 release: https://nodejs.org/en/blog/release/v24.0.0

Accessibility and performance

- W3C, What's New in WCAG 2.2: https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/
- WCAG 2.2 for online stores, Noibu: https://www.noibu.com/blog/wcag-2-2-online-store
- WCAG 2.2 and EAA enforcement (secondary): https://dev.to/accesscheck/wcag-22-the-9-new-success-criteria-explained-with-real-examples-549f
- Core Web Vitals thresholds, web.dev: https://web.dev/articles/defining-core-web-vitals-thresholds

UI sources

- 21st.dev registry and install command: https://github.com/theswerd/21st
- 21st.dev shadcn directory: https://21st.dev/community/shadcn-directory
- UI UX Pro Max skill: https://github.com/nextlevelbuilder/ui-ux-pro-max-skill