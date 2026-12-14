import Link from "next/link";

export function Hero({ newCount }: { newCount: number }) {
  return (
    <section className="relative isolate overflow-hidden bg-ink text-white">
      <div className="hero-settle absolute inset-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/products/terracotta-pleated-dress-3.jpg"
          alt="Terracotta dress from the new collection, worn on the coast"
          fetchPriority="high"
          className="h-full w-full object-cover object-[50%_22%]"
        />
      </div>
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[linear-gradient(to_top,rgb(20_16_42/0.82)_0%,rgb(20_16_42/0.42)_38%,rgb(20_16_42/0.05)_68%)]"
      />
      {/* The copy sits bottom-left, so the scrim leans left and keeps the
          right of the photograph bright. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[linear-gradient(to_right,rgb(20_16_42/0.74)_0%,rgb(20_16_42/0.38)_38%,transparent_66%)]"
      />

      <div className="relative flex min-h-[76svh] flex-col justify-end pb-10 pt-24 md:min-h-[84svh] md:pb-16">
        <div className="shell">
          {newCount > 0 ? (
            <p className="mb-4 inline-flex items-center rounded-full bg-highlight px-3 py-1 text-[13px] font-semibold text-[#1b1530]">
              {newCount} new pieces this week
            </p>
          ) : null}
          <div className="hero-copy">
            <h1 className="max-w-[15ch] text-white">
              New season.
              <br />
              Easy pieces.
            </h1>
            <p className="mt-4 max-w-sm text-[15px] leading-6 text-white/85">
              Natural fibres, cut for Kathmandu weather. Cash on delivery across
              Nepal.
            </p>
            <div className="mt-7">
              <Link href="/shop?sort=newest" className="btn btn-light">
                Shop new in
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
