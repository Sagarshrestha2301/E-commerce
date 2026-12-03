import { requireAdminPage } from "@/lib/admin-page";
import { listAdminCategories } from "@/server/services/admin";
import { CategoryForm } from "@/components/admin/CategoryForm";

export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage() {
  await requireAdminPage("categories.manage");
  const categories = await listAdminCategories();

  return (
    <div>
      <p className="eyebrow">Catalog</p>
      <h1 className="mt-2 text-3xl">Categories</h1>
      <div className="mt-6 overflow-x-auto card">
        <table className="table">
          <thead><tr><th>Name</th><th>Slug</th><th>Parent</th><th>Products</th><th>Active</th></tr></thead>
          <tbody>
            {categories.map((category) => (
              <tr key={category.publicId}>
                <td>{category.name}</td>
                <td>{category.slug}</td>
                <td>{category.parent?.name ?? "—"}</td>
                <td>{category._count.products}</td>
                <td>{category.isActive ? "Yes" : "No"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2 className="mt-8 text-xl">Add a category</h2>
      <div className="mt-3"><CategoryForm /></div>
    </div>
  );
}
