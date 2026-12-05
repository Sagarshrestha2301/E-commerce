import Link from "next/link";
import { ProductCard } from "@/components/store/ProductCard";
import { Hero } from "@/components/store/Hero";
import { Reveal } from "@/components/motion/Reveal";
import { listProducts } from "@/server/services/catalog";

export const dynamic = "force-dynamic";

const categories = [
  { label: "Women", href: "/shop?audience=women", image: "/images/products/ivory-linen-shirt.jpg" },
  { label: "Men", href: "/shop?audience=men", image: "/images/products/charcoal-relaxed-tee.jpg" },
  { label: "Traditional", href: "/shop/traditional", image: "/images/products/handwoven-heritage-kurta.jpg" },
  { label: "Dresses", href: "/shop/dresses", image: "/images/products/terracotta-pleated-dress.jpg" }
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
      <Hero newCount={newest.total} maxDiscount={maxDiscount} />

      <section className="shell pt-3 pb-12 md:pb-16">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {categories.map((category, index) => (
            <Reveal key={category.label} delay={index * 0.05}>
              <Link href={category.href} className="group block">
                <div className="image-shell media-reveal aspect-[3/4] overflow-hidden bg-surface">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={category.image}
                    alt={category.label}
                    loading="lazy"
                    className="h-full w-full object-cover object-top"
                  />
                </div>
                <div className="mt-3 flex items-baseline justify-between border-b border-line pb-2.5">
                  <span className="font-display text-[1.35rem] transition-colors group-hover:text-accent">
                    {category.label}
                  </span>
                  <span
                    aria-hidden="true"
                    className="text-sm text-[var(--muted)] transition-transform group-hover:translate-x-1"
                  >
                    →
                  </span>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="border-t border-line">
        <div className="shell section-pad">
          <Reveal>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2>New arrivals</h2>
                <p className="mt-2 text-[13px] text-[var(--muted)]">
                  Just added to the shop.
                </p>
              </div>
              <Link href="/shop?sort=newest" className="link-underline text-[12.5px]">
                View all new in
              </Link>
            </div>
          </Reveal>

          <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-9 md:grid-cols-4">
            {newest.products.map((product, index) => (
              <Reveal key={product.id} delay={index * 0.05}>
                <ProductCard product={product} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-line bg-surface">
        <div className="shell grid gap-8 py-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:gap-14 lg:py-12">
          <Reveal>
            <div>
              <p className="eyebrow">The winter layer</p>
              <h2 className="mt-3 max-w-sm">A coat for cold mornings.</h2>
              <p className="mt-3 max-w-sm text-[13px] leading-6 text-[var(--muted)]">
                Longline wool, softly structured shoulders and pockets that
                actually hold things. Sizes S–L.
              </p>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <Link href="/shop/outerwear" className="btn">
                  Shop outerwear
                </Link>
                <Link href="/product/espresso-wool-coat" className="btn btn-outline">
                  View the coat
                </Link>
              </div>
            </div>
          </Reveal>

          <Reveal delay={0.1}>
            <Link href="/product/espresso-wool-coat" className="group block">
              <div className="image-shell media-reveal aspect-[16/10] overflow-hidden bg-paper">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/products/espresso-wool-coat.jpg"
                  alt="Espresso wool coat"
                  loading="lazy"
                  className="editorial-parallax h-full w-full object-cover object-[50%_18%]"
                />
              </div>
            </Link>
          </Reveal>
        </div>
      </section>

      <section className="shell section-pad">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2>Best sellers</h2>
              <p className="mt-2 text-[13px] text-[var(--muted)]">
                The pieces customers come back for.
              </p>
            </div>
            <Link href="/shop?sort=popular" className="link-underline text-[12.5px]">
              View all best sellers
            </Link>
          </div>
        </Reveal>

        <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-9 md:grid-cols-4">
          {bestSellers.products.map((product, index) => (
            <Reveal key={product.id} delay={index * 0.05}>
              <ProductCard product={product} />
            </Reveal>
          ))}
        </div>
      </section>

      <section className="border-t border-line">
        <div className="shell grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4">
          {serviceNotes.map((note, index) => (
            <Reveal key={note.title} delay={index * 0.05}>
            <div className="border-t border-ink/50 pt-4 sm:border-t-0 sm:pt-0">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-5 w-5 text-accent"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {note.icon}
              </svg>
              <p className="mt-3 text-[13px] font-medium">{note.title}</p>
              <p className="mt-1 text-[12px] leading-5 text-[var(--muted)]">{note.body}</p>
            </div>
            </Reveal>
          ))}
        </div>
      </section>
    </>
  );
}
