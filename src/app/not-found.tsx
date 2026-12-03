import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center">
      <div className="shell grid gap-10 py-16 lg:grid-cols-[0.9fr_1.1fr] lg:items-end">
        <div>
          <p className="eyebrow">Page not found</p>
          <p
            aria-hidden="true"
            className="mt-4 font-display text-[clamp(6rem,16vw,12rem)] leading-[0.8] tracking-[-0.05em] text-accent"
          >
            404
          </p>
        </div>
        <div className="border-t border-line pt-6">
          <h1 className="max-w-md text-[clamp(2rem,3.6vw,3rem)]">
            This page has left the studio.
          </h1>
          <p className="mt-4 max-w-sm text-[13.5px] leading-7 text-[var(--muted)]">
            The link may be old, or the piece may have sold out and been retired.
            The collection is still here.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/shop" className="btn">
              Shop the collection
            </Link>
            <Link href="/" className="btn btn-outline">
              Return home
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
