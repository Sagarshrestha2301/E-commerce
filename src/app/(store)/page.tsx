import Link from "next/link";
import { ProductCard } from "@/components/store/ProductCard";
import { Hero } from "@/components/store/Hero";
import { listProducts } from "@/server/services/catalog";

export const dynamic = "force-dynamic";

const categories = [
  { label: "Women", href: "/shop?audience=women", image: "/images/products/ivory-linen-shirt-2.jpg" },
  { label: "Men", href: "/shop?audience=men", image: "/images/products/charcoal-relaxed-tee-2.jpg" },
  { label: "Traditional", href: "/shop/traditional", image: "/images/products/handwoven-heritage-kurta-2.jpg" },
  { label: "Dresses", href: "/shop/dresses", image: "/images/products/terracotta-pleated-dress-2.jpg" }
];

const serviceNotes = [
  {
    title: "Cash on delivery",
    body: "Pay when your order arrives, anywhere in Nepal.",
    icon: (
      <>
        <rect x="2.5" y="6" width="19" height="12" rx="2" />
        <circle cx="12" cy="12" r="2.6" />
      </>
    )
  },
  {
    title: "Delivery across Nepal",
    body: "Kathmandu Valley in 1–2 days, other districts in 2–7.",
    icon: (
      <>
        <path d="M2.5 6.5h10v9h-10z" />
        <path d="M12.5 10h4l3 3v2.5h-7z" />
        <circle cx="6" cy="17.5" r="1.6" />
        <circle cx="16.5" cy="17.5" r="1.6" />
      </>
    )
  },
  {
    title: "3-day exchange",
    body: "Unused pieces can be exchanged within three days.",
    icon: (
      <>
        <path d="M4 8h13l-2.5-2.5" />
        <path d="M20 16H7l2.5 2.5" />
      </>
    )
  },
  {
    title: "Help before you buy",
    body: "Questions on size or fabric? Talk to us first.",
    icon: (
      <>
        <path d="M6 3.5h3l1.5 4-2 1.5a11 11 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4 5.7 2 2 0 0 1 6 3.5Z" />
      </>
    )
  }
];

export default async function HomePage() {
  const [newest, bestSellers, sale] = await Promise.all([
    listProducts({ sort: "newest" }, 1, 4),
    listProducts({ sort: "popular" }, 1, 4),
    listProducts({ sale: true }, 1, 6)
  ]);

  const maxDiscount = Math.max(
    0,
    ...sale.products.map((product) =>
      product.compareAt
        ? Math.round(
            ((product.compareAt.amountPaisa - product.price.amountPaisa) /
              product.compareAt.amountPaisa) *
              100
          )
        : 0
    )
  );

  return (
    <>
      <Hero newCount={newest.total} />

      {/* Two tiles, deliberately unequal: one wide photograph, one narrow panel. */}
      <section className="shell mt-3 grid gap-3 md:mt-4 lg:h-[26rem] lg:grid-cols-[1.65fr_1fr]">
        <Link href="/shop?sort=newest" className="group relative block overflow-hidden bg-surface">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/products/ivory-linen-shirt-3.jpg"
            alt="Ivory linen shirt from the new arrivals"
            loading="lazy"
            className="h-56 w-full object-cover object-top transition-transform duration-700 sm:h-72 lg:h-full"
          />
          <div className="absolute inset-0 bg-[linear-gradient(to_top,rgb(20_16_42/0.78),rgb(20_16_42/0.25)_45%,transparent_66%)]" />
          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 text-white sm:p-6">
            <div>
              <p className="text-[13px] text-white/80">Just in</p>
              <p className="font-display text-[clamp(1.6rem,3vw,2.4rem)] leading-none">
                New arrivals
              </p>
            </div>
            <span aria-hidden="true" className="text-xl transition-transform group-hover:translate-x-1">
              →
            </span>
          </div>
        </Link>

        <div className="flex flex-col justify-between gap-6 rounded-[12px] bg-action p-6 text-on-action sm:p-8">
          <div>
            <span className="inline-flex rounded-full bg-highlight px-3 py-1 text-[13px] font-semibold text-[#1b1530]">
              Sale
            </span>
            <p className="mt-5 font-display text-[clamp(2rem,3.4vw,2.9rem)] leading-[0.95]">
              {maxDiscount > 0 ? `Up to ${maxDiscount}% off` : "Selected styles on sale"}
            </p>
            <p className="mt-3 max-w-[26ch] text-[14px] leading-6 text-on-action/85">
              Last sizes of the season, priced down until they go.
            </p>
          </div>
          <Link
            href="/shop?sale=true"
            className="link-underline w-fit text-[14px] font-semibold text-on-action decoration-on-action/60 hover:decoration-on-action"
          >
            Shop the sale
          </Link>
        </div>
      </section>

      {/* Shop by type: a snap rail on phones, four tiles on wider screens. */}
      <section className="shell mt-12 md:mt-16">
        <div className="flex items-end justify-between gap-4">
          <h2>Shop by type</h2>
          <Link href="/shop" className="link-underline shrink-0 text-[13.5px] text-ink">
            All pieces
          </Link>
        </div>
        <hr className="stitch-rule mt-4" />
        <div className="-mx-4 mt-6 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0">
          {categories.map((category) => (
            <Link key={category.label} href={category.href} className="group block w-[68%] shrink-0 snap-start sm:w-auto">
              <div className="image-shell aspect-[3/4] overflow-hidden bg-surface">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={category.image}
                  alt={category.label}
                  loading="lazy"
                  className="h-full w-full object-cover object-top"
                />
              </div>
              <p className="mt-2.5 text-[14px] font-semibold text-ink group-hover:text-action">
                {category.label}
              </p>
            </Link>
          ))}
        </div>
      </section>

      <section className="shell mt-14 md:mt-20">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2>New arrivals</h2>
            <p className="mt-2 text-[14px] text-muted">Just added to the shop.</p>
          </div>
          <Link href="/shop?sort=newest" className="link-underline shrink-0 text-[13.5px] text-ink">
            View all
          </Link>
        </div>
        <hr className="stitch-rule mt-4" />

        <div className="reveal mt-6 grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-4 md:gap-x-4">
          {newest.products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* Feature: one piece, photograph left, detail panel sticking on desktop. */}
      <section className="mt-16 border-y border-line bg-surface md:mt-20">
        <div className="shell grid gap-6 py-8 md:py-12 lg:grid-cols-[1.25fr_0.75fr] lg:items-start lg:gap-12">
          <Link href="/product/espresso-wool-coat" className="group block overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/products/espresso-wool-coat-2.jpg"
              alt="Espresso wool coat in longline cut"
              loading="lazy"
              className="aspect-[4/5] w-full object-cover object-[50%_18%] transition-transform duration-700 group-hover:scale-[1.015] md:aspect-[16/11]"
            />
          </Link>

          <div className="lg:sticky lg:top-28 lg:py-4">
            <p className="eyebrow">The winter layer</p>
            <h2 className="mt-2 max-w-[16ch]">A coat for cold mornings.</h2>
            <p className="mt-4 max-w-[46ch] text-[15px] leading-7 text-muted">
              Longline wool, softly structured shoulders and pockets that hold
              things. Cut to layer over a kurta or a tee.
            </p>
            <dl className="mt-6 space-y-2.5 text-[14px]">
              <div className="flex justify-between gap-4 border-b border-dashed border-line-strong pb-2.5">
                <dt className="text-muted">Fabric</dt>
                <dd>Wool blend, brushed</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-dashed border-line-strong pb-2.5">
                <dt className="text-muted">Sizes</dt>
                <dd>S, M, L</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Delivery</dt>
                <dd>1–2 days in the valley</dd>
              </div>
            </dl>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/product/espresso-wool-coat" className="btn">
                View the coat
              </Link>
              <Link href="/shop/outerwear" className="btn btn-outline">
                Shop outerwear
              </Link>
            </div>
            <p className="mt-4 text-[13px] text-muted">
              Pay in cash when it arrives. Delivery in 1–2 days.
            </p>
          </div>
        </div>
      </section>

      <section className="shell mt-14 md:mt-20">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2>Best sellers</h2>
            <p className="mt-2 text-[14px] text-muted">The pieces customers come back for.</p>
          </div>
          <Link href="/shop?sort=popular" className="link-underline shrink-0 text-[13.5px] text-ink">
            View all
          </Link>
        </div>
        <hr className="stitch-rule mt-4" />

        <div className="reveal mt-6 grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-4 md:gap-x-4">
          {bestSellers.products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      <section className="shell mt-14 md:mt-20">
        <div className="reveal grid gap-x-6 gap-y-8 border-t border-line pt-8 sm:grid-cols-2 lg:grid-cols-4">
          {serviceNotes.map((note) => (
            <div key={note.title}>
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-5 w-5 text-link"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {note.icon}
              </svg>
              <p className="mt-3 text-[14px] font-semibold">{note.title}</p>
              <p className="mt-1 text-[13.5px] leading-6 text-muted">{note.body}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
