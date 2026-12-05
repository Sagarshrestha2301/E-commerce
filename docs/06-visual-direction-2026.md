# 06 — Visual direction (2026)

**Status:** Implemented\
**Applies to:** storefront, account area, admin

## Why this direction

The 2026 design conversation has moved away from the “editorial brutalism”
template that AI tools reproduce: an off-white canvas, a neon accent, a serif
display face, uppercase micro-labels above every section, and a parallax hero.
That combination is now so common that it reads as a template rather than a
brand.

Current guidance points the other way:

- **Nature distilled.** Muted, earthy palettes drawn from skin, wood and soil,
  with subtle texture and warm light. Wix names this the defining 2026
  aesthetic, alongside Pantone's Cloud Dancer.
- **Slow browsing.** Shopify's 2026 UX research describes calmer storefronts:
  fewer competing banners, more space around products, stronger photography and
  one clear action per screen.
- **Analog-inspired, tactile interfaces.** Paper-like surfaces, hairline rules
  and honest materials instead of glassy gradients.
- **Confident type, less copy.** Large, well-set headings; short supporting
  text; real product photographs.
- **Homogeneity is the risk.** Shopify's design leads call out how repeated
  layouts and fonts make stores indistinguishable. Distinctiveness has to come
  from the brand's own materials — here, Kathmandu's brick, cotton and indigo.
- **Accessibility and speed are design concerns.** WCAG 2.2 contrast, visible
  focus, reduced-motion support and Core Web Vitals are part of the brief, not a
  QA afterthought.

Sources: Wix “Biggest Web Design Trends of 2026”, Shopify “UX Design Trends:
6 Ecommerce Trends for 2026”, Envato Elements “Web design trends for 2026”,
Amariq “What lasted and what to skip”, Figma “Top Web Design Trends for 2026”.

## Nepal retail conventions (what this store borrows)

We reviewed live Nepali fashion storefronts — Divaa, Aadima, Fives Lifestyle,
Laconic, Tudoholic and 6K Thrifts — plus Nepal-specific commerce guidance from
Gurkha Technology, Ignited Nepal and Rewa Soft. The successful single-brand
shops share a narrow pattern:

- Four navigation items at most: **Women / Men / New in / Sale**, plus search,
  account, wishlist and a bag with a count.
- A service ticker or strip above the header: **cash on delivery, easy returns,
  realistic delivery window, phone contact**.
- A banner-led homepage: one hero, one or two promo tiles, category tiles, then
  new arrivals and best sellers. Very little brand storytelling above the fold.
- Product cards with real photos, NPR prices, visible discounts and an
  out-of-stock state.
- Trust repeated near the buy button: COD, exchange window, delivery coverage,
  and a phone number a shopper can call.
- Mobile-first everything: industry estimates put mobile at roughly 85–90% of
  marketplace traffic, and 68% of shoppers prefer COD.

Nepal sources: Divaa (`divaa.com.np`), Aadima (`aadimanepal.com`), Fives
Lifestyle (`fiveslifestyle.com.np`), Laconic (`laconicnepal.com`), Tudoholic
(`tudoholic.com`), 6K Thrifts (`6kthrifts.com`); Gurkha Technology, “The Nepali
E-commerce Funnel”; Ignited Nepal, “Ecommerce in Nepal: The Complete 2026
Guide”; Rewa Soft, “Launch Your Ecommerce Store in Nepal”; NepTechPal, “UX
Design for Nepali Audiences”; US ITA, “Nepal — eCommerce”.

### What changed in this build

- Navigation reduced from six category links plus “Our story” to four
  shopper-intent links.
- The “made in Kathmandu” hero, atelier band, category index and brand-story
  copy were removed from the homepage. Product facts and delivery information
  replaced them.
- Homepage is now hero + promo tiles + category tiles + new arrivals + a
  product feature + best sellers + service notes.
- A **Sale** filter and page were added, since discounted shopping is a primary
  Nepali browsing behaviour.
- Contact phone and delivery/return promises are in the ticker and footer, not
  buried in an about page.

### The unique touch

Instead of another editorial layout, the store uses a **garment-tag motif**:
paper tags with a punched hole mark discounts, new arrivals and sold-out
pieces. The hero image **unrolls like a bolt of cloth** on load, the service
strip **runs as a slow ticker**, cards **reveal on scroll**, and the bag count
**bumps** when it changes. All motion is CSS-first, short, and disabled by
`prefers-reduced-motion`.

The 2026-12-05 pass extended this into a full **fabric-motion system**: a
scroll-linked ink hairline for reading progress, a header that steps aside on
the way down and returns on scroll-up or keyboard focus, editorial photographs
that unroll as they enter, one slow hero settle and drift, a check that draws
itself when a piece is added, and a single oversized footer wordmark. The
scroll-linked pieces use CSS scroll/view timelines, so they run off the main
thread and resolve to their final static state in browsers that do not support
them.

## The palette — exactly three colours

| Token | Hex | Role |
| --- | --- | --- |
| Paper | `#F2EDE4` | Page ground, text on ink |
| Ink | `#1A1714` | Primary text, dark bands, primary buttons |
| Indigo | `#2E4152` | The single accent: links, selection, active nav, sale marks, focus |

Everything else is a tint mixed from those three (`color-mix` in
`src/app/globals.css`): `--surface`, `--line`, `--muted`, `--card`. No fourth
brand hue is introduced.

Functional states are the only exception: a low-chroma brick red for errors and
a deep green for success. They are never used decoratively.

Contrast: indigo on paper is ~8.8:1; paper on ink is ~16:1; muted body text is
kept at or above 4.5:1.

## Typography

- **Display — Fraunces.** A variable serif with optical sizing and a warm,
  slightly wonky character. Used for headings and dashboard figures.
  It replaces the generic Instrument Serif / Playfair look.
- **Text — Schibsted Grotesk.** A contemporary grotesque with open forms and
  good small-size legibility. Used for body copy, UI, forms and tables.
- Scale: 16px body / 1.62 line height; headings `clamp()` from 2.75rem to
  4.75rem. Collection and product titles use the full display step; interior
  pages and account screens use `.page-title` (2.25rem–3.4rem). Micro-labels
  are 11px with 0.14em tracking (`.eyebrow`), used sparingly.
- Sentence case everywhere except genuine micro-labels. The old build tracked
  and uppercased almost every string; that is removed.

## Layout and detail

- A 78rem shell, generous vertical rhythm (`clamp(4rem, 7.5vw, 6.5rem)`).
- Hairline rules and section borders instead of a grid of rounded cards.
- Square-ish 2px corners; images are not framed with heavy borders.
- Catalogue images use a 3:4 ratio, product detail 3:4, editorial 5:4.
- Paper grain appears only on dark photographic bands, at 4.5% opacity.
- Motion is deliberate and short: a cloth-unroll hero reveal, a slow service
  ticker, one scroll reveal per section/card group, a 1.5% image scale on
  hover, a tag swing, and a bag-count bump. One restrained parallax drift on
  the hero and feature image; no scroll hijacking, cursor followers or animated
  layout properties.
- The only gradient is a functional scrim behind hero text.
- Focus rings are indigo on paper and paper on ink; a skip link is present.

## Motion system

| Token | Value | Use |
| --- | --- | --- |
| `--dur-1` | 140ms | direct feedback: colour, pressed states |
| `--dur-2` | 240ms | state change: panels, header, image swap |
| `--dur-3` | 420ms | arrivals: grids and section copy |
| `--ease` | `cubic-bezier(.2, 0, 0, 1)` | default easing |
| `--ease-out` | `cubic-bezier(.22, 1, .36, 1)` | entrances and reveals |

Rules the implementation follows:

- Motion answers an action or explains a change. Decorative loops are limited
  to the ticker and the garment-tag swing.
- One orchestrated entrance per region, not a fade-up on every element.
- Scroll-linked animation uses `animation-timeline: view()` / `scroll()` so it
  is compositor-driven; where unsupported, the element renders in its final
  state.
- No animation of width, height or top. Transforms, opacity, clip-path and
  colour only.
- `prefers-reduced-motion: reduce` removes every entrance, scroll-linked
  reveal, progress bar and header transition, and leaves all content visible.

## Accessibility details in this build

- Every icon control and purchase control (bag, search, wishlist, colour, size,
  quantity, remove) has at least a 44x44px hit area.
- Footer links are 44px rows. Small text on dark bands and placeholder text
  were raised to meet the 4.5:1 contrast minimum.
- Async feedback is announced: add-to-bag confirmation and cart or checkout
  errors use live regions or alert roles.
- Out-of-stock sizes stay focusable and announce their state instead of being
  silently removed from the keyboard order.
- The product details panel is open by default so the size and measurements
  link points at visible content, and review stars expose a text rating.

## Admin

The admin moves from a dark sidebar to a paper sidebar with ink text and an
indigo active rule, so dense operational screens stay readable. The dashboard
drops six identical cards for ruled statistic columns and plain tables.

- Every admin form control is bound to a real label, with hints for slugs,
  discount caps and usage limits. Errors use alert roles, successes use status
  roles, and row actions carry the order number, SKU or customer name in their
  accessible name so repeated "Adjust", "Refund" and "Publish" buttons stay
  distinguishable.
- The orders table/board switch is a labelled navigation with `aria-current`,
  not a tablist, because it changes the URL. The board is a named region with
  one labelled section per stage.
- Icon-free text links in dense tables keep a 44px hit area, and outline and
  ghost buttons use the indigo focus ring so the indicator stays visible on
  paper.

## References in code

- Tokens and base components: `src/app/globals.css`
- Fonts and metadata: `src/app/layout.tsx`
- Storefront chrome: `src/components/store/{Header,Hero,Footer,ProductCard}.tsx`
- Admin shell: `src/app/admin/layout.tsx`
- Error states: `src/app/not-found.tsx`, `src/app/error.tsx`
