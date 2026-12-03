"use client";

import Link from "next/link";

export default function ErrorPage({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-screen items-center">
      <div className="shell py-16">
        <p className="eyebrow">Something went wrong</p>
        <h1 className="mt-4 max-w-xl text-[clamp(2.2rem,4vw,3.4rem)]">
          We could not finish loading this page.
        </h1>
        <p className="mt-4 max-w-md text-[13.5px] leading-7 text-[var(--muted)]">
          Your bag and order are safe. Try the page again, or continue browsing
          the collection while we recover.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <button type="button" className="btn" onClick={reset}>
            Try again
          </button>
          <Link href="/shop" className="btn btn-outline">
            Continue shopping
          </Link>
        </div>
        {error.digest ? (
          <p className="mt-8 text-[11px] tabular-nums text-[var(--muted)]">
            Reference: {error.digest}
          </p>
        ) : null}
      </div>
    </main>
  );
}
