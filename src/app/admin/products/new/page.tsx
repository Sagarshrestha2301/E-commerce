import { requireAdminPage } from "@/lib/admin-page";
import { ProductForm } from "@/components/admin/ProductForm";
import { listCategories, listAudiences } from "@/server/services/catalog";

export const dynamic = "force-dynamic";

export default async function NewProductPage() {
  await requireAdminPage("products.write");
  const [categories, audiences] = await Promise.all([listCategories(), listAudiences()]);
  return (
    <div>
      <p className="eyebrow">Catalog</p>
      <h1 className="mt-2 text-3xl">New product</h1>
      <p className="mt-1 text-[11px] text-[var(--muted)]">
        Create the product as a draft, then add at least one in-stock variant and an image before publishing.
      </p>
      <div className="mt-6">
        <ProductForm
          categories={categories.map((category) => ({ id: category.id, name: category.name }))}
          audiences={audiences}
        />
      </div>
    </div>
  );
}
