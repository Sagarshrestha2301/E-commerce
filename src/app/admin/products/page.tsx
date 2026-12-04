import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-page";
import { listAdminProducts } from "@/server/services/admin";
import { formatPaisa } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage({
  searchParams
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requireAdminPage("products.read");
  const { q } = await searchParams;
  const products = await listAdminProducts(q);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Catalog</p>
          <h1 className="mt-2 text-3xl">Products</h1>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <form method="get" className="flex w-full min-w-0 gap-2 sm:w-auto">
            <input
              name="q"
              defaultValue={q ?? ""}
              placeholder="Search products"
              aria-label="Search products by name or slug"
              className="input min-w-0 flex-1 sm:!w-44 sm:flex-none"
            />
            <button className="btn btn-outline" type="submit">
              Search
            </button>
          </form>
          <Link href="/admin/products/new" className="btn">New product</Link>
        </div>
      </div>

      <div className="mt-6 overflow-x-auto card">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Product</th>
              <th scope="col">Status</th>
              <th scope="col">Price</th>
              <th scope="col">Variants</th>
              <th scope="col">On hand</th>
              <th scope="col">
                <span className="sr-only">Storefront</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {products.map((product) => {
              const stock = product.variants.reduce((sum, variant) => sum + (variant.inventory?.onHandQty ?? 0), 0);
              return (
                <tr key={product.publicId}>
                  <td>
                    <Link href={`/admin/products/${product.publicId}`} className="underline">
                      {product.name}
                    </Link>
                    <div className="text-[10px] text-[var(--muted)]">{product.slug}</div>
                  </td>
                  <td>
                    <span className={`badge ${product.status === "active" ? "badge-success" : ""}`}>
                      {product.status}
                    </span>
                  </td>
                  <td>{formatPaisa(product.basePricePaisa)}</td>
                  <td>{product._count.variants}</td>
                  <td>{stock}</td>
                  <td>
                    <Link
                      href={`/product/${product.slug}`}
                      className="inline-flex min-h-11 items-center text-[10px] underline"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      View<span className="sr-only"> {product.name} on the storefront (opens in a new tab)</span>
                    </Link>
                  </td>
                </tr>
              );
            })}
            {!products.length ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[var(--muted)]">
                  {q ? `No products match “${q}”.` : "No products yet. Create the first one."}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
