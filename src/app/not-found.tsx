import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col">
      <div className="band">
        <div aria-hidden="true" className="woven-band" />
        <div className="shell flex h-16 items-center justify-between">
          <Link href="/" className="font-display text-[1.6rem] leading-none tracking-[-0.03em]">
            AARAM
          </Link>
          <Link href="/shop" className="text-[14px] text-on-band/80 hover:text-on-band">
            Shop
          </Link>
        </div>
      </div>

      <div className="shell flex flex-1 items-center py-16">
        <div className="grid w-full gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-end">
          <p
            aria-hidden="true"
            className="font-display text-[clamp(7rem,18vw,15rem)] leading-[0.75] tracking-[-0.06em] text-action"
          >
            404
          </p>
          <div>
            <hr className="stitch-rule" />
            <h1 className="mt-6 max-w-[18ch] text-[clamp(2rem,3.8vw,3.2rem)]">
              We can&apos;t find that page.
            </h1>
            <p className="mt-4 max-w-[44ch] text-[15px] leading-7 text-muted">
              The link may be old, or the piece sold out and was retired. The
              collection is still here.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/shop?sort=newest" className="btn">
                Go to New In
              </Link>
              <Link href="/" className="btn btn-outline">
                Return home
              </Link>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
