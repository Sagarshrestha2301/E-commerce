import Link from "next/link";

export function Hero({
  newCount,
  maxDiscount
}: {
  newCount: number;
  maxDiscount: number;
}) {
  return (
    <section className="shell pt-4 md:pt-6">
      <div className="grid gap-3 lg:grid-cols-[1.72fr_1fr]">
        <div className="relative overflow-hidden bg-ink text-paper">
          <div className="hero-parallax">
            <div className="unroll h-[460px] sm:h-[520px] lg:h-[560px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/products/terracotta-pleated-dress.jpg"
                alt="Terracotta pleated dress from the new collection"
                fetchPriority="high"
                className="h-full w-full object-cover object-[50%_20%]"
              />
            </div>
          </div>
          <div className="absolute inset-0 bg-gradient-to-r from-ink/90 via-ink/50 to-ink/10" />
          <div className="absolute inset-0 flex flex-col justify-end p-6 md:p-10">
            <div className="hero-copy">
              <h1 className="max-w-[13ch] text-[clamp(2.5rem,4.6vw,4.1rem)] text-paper">
                New season. Easy pieces.
              </h1>
              <p className="mt-3 max-w-sm text-[13.5px] leading-6 text-paper/70">
                New arrivals, warm layers and easy essentials. Cash on delivery
                available across Nepal.
              </p>
              <div className="on-dark mt-6 flex flex-wrap gap-2.5">
                <Link href="/shop?sort=newest" className="btn btn-light">
                  Shop new in
                </Link>
                <Link href="/shop" className="btn">
                  All pieces
                </Link>
              </div>
            </div>
          </div>
          <span className="absolute left-4 top-4 md:left-6 md:top-6">
            <span className="tag tag-accent tag-swing">
              {newCount > 0 ? `${newCount} new pieces` : "New in"}
            </span>
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Link
            href="/shop?sort=newest"
            className="hero-tile group relative min-h-[180px] overflow-hidden bg-surface sm:min-h-[220px] lg:min-h-0"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/products/ivory-linen-shirt.jpg"
              alt="Ivory linen shirt"
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover object-top"
            />
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between border-t border-line bg-paper/95 px-4 py-3 backdrop-blur-sm">
              <div>
                <p className="text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">Just in</p>
                <p className="font-display text-[1.45rem] leading-tight">New arrivals</p>
              </div>
              <span aria-hidden="true" className="text-lg transition-transform group-hover:translate-x-1">→</span>
            </div>
          </Link>

          <Link
            href="/shop?sale=true"
            className="hero-tile group relative flex min-h-[180px] flex-col justify-between overflow-hidden bg-ink p-5 text-paper sm:min-h-[220px] lg:min-h-0"
          >
            <div>
              <span className="tag tag-accent">Sale</span>
              <p className="mt-4 font-display text-[clamp(1.8rem,2.4vw,2.3rem)] leading-[1.02]">
                Up to {maxDiscount > 0 ? `${maxDiscount}% off` : "selected styles"}
              </p>
              <p className="mt-1.5 text-[12px] leading-5 text-paper/55">
                Selected pieces, while sizes last.
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-2 text-[12px]">
              Shop the sale
              <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">→</span>
            </span>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-10 -right-8 h-32 w-32 rounded-full border border-paper/10"
            />
          </Link>
        </div>
      </div>
    </section>
  );
}
