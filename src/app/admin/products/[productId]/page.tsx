import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-page";
import { getProductForAdmin, listAudiences, listCategories } from "@/server/services/catalog";
import { ProductForm } from "@/components/admin/ProductForm";
import { VariantForm } from "@/components/admin/VariantForm";
import { AdminActionButton } from "@/components/admin/AdminActionButton";
import { prisma } from "@/lib/prisma";
import { formatPaisa } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function EditProductPage({
  params
}: {
  params: Promise<{ productId: string }>;
}) {
  await requireAdminPage("products.read");
  const { productId } = await params;
  const product = await getProductForAdmin(productId);
  const [categories, audiences, sizes, colors, materials] = await Promise.all([
    listCategories(),
    listAudiences(),
    prisma.sizeOption.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    prisma.colorOption.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    prisma.materialOption.findMany({ where: { isActive: true }, orderBy: { name: "asc" } })
  ]);

  return (
    <div>
      <Link
        href="/admin/products"
        className="inline-flex min-h-11 items-center text-[10px] uppercase tracking-[0.12em] text-[var(--muted)] underline"
      >
        ← All products
      </Link>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl">{product.name}</h1>
          <p className="mt-1 text-[11px] text-[var(--muted)]">
            {product.status} · {product.variants.length} variants · base {formatPaisa(product.basePricePaisa)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {product.status !== "active" ? (
            <AdminActionButton
              endpoint={`/api/v1/admin/products/${product.publicId}/publish`}
              label="Publish"
              ariaLabel={`Publish ${product.name}`}
              variant="primary"
            />
          ) : (
            <AdminActionButton
              endpoint={`/api/v1/admin/products/${product.publicId}/archive`}
              label="Archive"
              ariaLabel={`Archive ${product.name}`}
              variant="danger"
              confirmText="Archive this product? It will be removed from the public catalog."
            />
          )}
          <Link
            href={`/product/${product.slug}`}
            className="btn btn-outline"
            target="_blank"
            rel="noopener noreferrer"
          >
            View storefront<span className="sr-only"> (opens in a new tab)</span>
          </Link>
        </div>
      </div>

      <div className="mt-6">
        <ProductForm
          productId={product.publicId}
          categories={categories.map((category) => ({ id: category.id, name: category.name }))}
          audiences={audiences}
          initial={{
            name: product.name,
            slug: product.slug,
            shortDescription: product.shortDescription,
            description: product.description,
            brandLabel: product.brandLabel,
            fabricDetails: product.fabricDetails,
            fitDescription: product.fitDescription,
            careInstructions: product.careInstructions,
            measurementGuide: product.measurementGuide,
            manufacturer: product.manufacturer,
            countryOfOrigin: product.countryOfOrigin,
            warrantyDetails: product.warrantyDetails,
            basePricePaisa: Number(product.basePricePaisa),
            compareAtPaisa: product.compareAtPaisa ? Number(product.compareAtPaisa) : null,
            status: product.status as "draft" | "active" | "archived",
            categoryIds: product.categories.map((entry) => entry.category.publicId),
            audienceCodes: product.audiences.map((entry) => entry.audience.code)
          }}
        />
      </div>

      <section className="mt-10">
        <h2 className="text-2xl">Variants &amp; stock</h2>
        <div className="mt-3 overflow-x-auto card">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">SKU</th>
                <th scope="col">Options</th>
                <th scope="col">Price</th>
                <th scope="col">On hand</th>
                <th scope="col">Reserved</th>
                <th scope="col">Active</th>
              </tr>
            </thead>
            <tbody>
              {product.variants.map((variant) => (
                <tr key={variant.publicId}>
                  <td>{variant.sku}</td>
                  <td>{[variant.size?.label, variant.color?.name, variant.material?.name].filter(Boolean).join(" / ") || "—"}</td>
                  <td>{formatPaisa(variant.priceOverridePaisa ?? product.basePricePaisa)}</td>
                  <td>{variant.inventory?.onHandQty ?? 0}</td>
                  <td>{variant.inventory?.reservedQty ?? 0}</td>
                  <td>{variant.isActive ? "Yes" : "No"}</td>
                </tr>
              ))}
              {!product.variants.length ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[var(--muted)]">
                    No variants yet. Add one below before publishing.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <div className="mt-4">
          <VariantForm
            productId={product.publicId}
            baseSku={product.slug.split("-").slice(0, 2).join("-")}
            sizes={sizes.map((size) => ({ code: size.code, label: size.label }))}
            colors={colors.map((color) => ({ code: color.code, name: color.name }))}
            materials={materials.map((material) => ({ code: material.code, name: material.name }))}
          />
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-2xl">Images</h2>
        <p className="mt-1 text-[11px] text-[var(--muted)]">
          Images are referenced by object-storage key. A production upload flow issues a signed upload
          intent and verifies ownership before attaching the key.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {product.images.map((image) => (
            <div key={image.publicId} className="card p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image.imageUrl ?? `/images/${image.storageKey}`} alt={image.altText ?? product.name} className="aspect-[3/4] w-full object-cover" />
              <p className="mt-1 truncate text-[10px] text-[var(--muted)]">{image.storageKey}</p>
            </div>
          ))}
        </div>
        <div className="mt-3">
          <AdminActionButton
            endpoint={`/api/v1/admin/products/${product.publicId}/images`}
            label="Attach image metadata"
            ariaLabel={`Attach image metadata to ${product.name}`}
            fields={[
              { name: "storageKey", label: "Storage key", required: true, placeholder: "products/name.jpg" },
              { name: "imageUrl", label: "Public URL (optional)", placeholder: "/images/products/name.jpg" },
              { name: "altText", label: "Alt text" }
            ]}
          />
        </div>
      </section>
    </div>
  );
}
