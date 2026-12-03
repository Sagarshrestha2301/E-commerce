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
        <div className="flex gap-2">
          <form method="get" className="flex gap-2">
            <input name="q" defaultValue={q ?? ""} placeholder="Search products" className="input !w-44" />
            <button className="btn btn-outline" type="submit">Search</button>
          </form>
          <Link href="/admin/products/new" className="btn">New product</Link>
        </div>
      </div>

      <div className="mt-6 overflow-x-auto card">
        <table className="table">
          <thead>
            <tr><th>Product</th><th>Status</th><th>Price</th><th>Variants</th><th>On hand</th><th></th></tr>
          </thead>
          <tbody>
            {products.map((product) => {
              const stock = product.variants.reduce((sum, variant) => sum + (variant.inventory?.onHandQty ?? 0), 0);
              return (
                <tr key={product.publicId}>
                  <td>
                    <Link href={`/admin/products/${product.publicId}`} className="underline">{product.name}</Link>
                    <div className="text-[10px] text-[var(--muted)]">{product.slug}</div>
                  </td>
                  <td><span className={`badge ${product.status === "active" ? "badge-success" : ""}`}>{product.status}</span></td>
                  <td>{formatPaisa(product.basePricePaisa)}</td>
                  <td>{product._count.variants}</td>
                  <td>{stock}</td>
                  <td>
                    <Link href={`/product/${product.slug}`} className="text-[10px] underline" target="_blank">View</Link>
                  </td>
                </tr>
              );
            })}
            {!products.length ? (
              <tr><td colSpan={6} className="py-10 text-center text-[var(--muted)]">No products found.</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
