import Link from "next/link";
import { ProductCard } from "@/components/store/ProductCard";
import { listProducts } from "@/server/services/catalog";

export const dynamic = "force-dynamic";

export default async function SearchPage({
  searchParams
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const query = (q ?? "").trim();
  const result = query.length >= 2 ? await listProducts({ q: query }, 1, 48) : { total: 0, products: [] };

  return (
    <div className="shell py-14">
      <p className="eyebrow">Search</p>
      <h1 className="page-title mt-3">
        {query ? `Results for “${query}”` : "What are you looking for?"}
      </h1>
      <form method="get" className="mt-6 flex max-w-xl gap-2">
        <input
          name="q"
          defaultValue={query}
          placeholder="Linen shirt, wool coat, kurta…"
          aria-label="Search products"
          className="input"
        />
        <button type="submit" className="btn">Search</button>
      </form>

      {query.length >= 2 && result.total === 0 ? (
        <div className="mt-14 border border-dashed border-[var(--line)] px-6 py-16 text-center">
          <p className="text-lg">No pieces matched that search.</p>
          <p className="mt-2 text-sm text-[var(--muted)]">
            Try a broader word, or browse the collection.
          </p>
          <Link href="/shop" className="btn btn-outline mt-6">Browse the collection</Link>
        </div>
      ) : null}

      {query.length < 2 ? (
        <p className="mt-8 max-w-lg text-sm text-[var(--muted)]">
          Search by product name, fabric or style. You can also browse{" "}
          <Link href="/shop" className="underline">all clothing</Link>.
        </p>
      ) : null}

      {result.products.length ? (
        <>
          <p role="status" className="eyebrow mt-8 tabular-nums">
            {result.total} {result.total === 1 ? "piece" : "pieces"} found
          </p>
          <div className="stagger mt-6 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
            {result.products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
