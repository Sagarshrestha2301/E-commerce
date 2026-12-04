import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-page";
import { listCustomersForAdmin } from "@/server/services/users";
import { formatPaisa } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function AdminCustomersPage({
  searchParams
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requireAdminPage("customers.read");
  const { q } = await searchParams;
  const customers = await listCustomersForAdmin(q);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Support</p>
          <h1 className="mt-2 text-3xl">Customers</h1>
        </div>
        <form method="get" className="flex gap-2">
          <input
            name="q"
            defaultValue={q ?? ""}
            placeholder="Phone, name or email"
            aria-label="Search customers by phone, name or email"
            className="input !w-52"
          />
          <button type="submit" className="btn btn-outline">
            Search
          </button>
        </form>
      </div>
      <div className="mt-6 overflow-x-auto card">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Customer</th>
              <th scope="col">Phone</th>
              <th scope="col">Email</th>
              <th scope="col">Orders</th>
              <th scope="col">Delivered value</th>
              <th scope="col">Joined</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((customer) => (
              <tr key={customer.publicId}>
                <td>
                  <Link href={`/admin/customers/${customer.publicId}`} className="underline">
                    {customer.displayName ?? "Unnamed customer"}
                  </Link>
                </td>
                <td>{customer.phone}</td>
                <td>{customer.email ?? "—"}</td>
                <td>{customer._count.orders}</td>
                <td>
                  {formatPaisa(
                    customer.orders.reduce((sum, order) => sum + Number(order.grandTotalPaisa), 0)
                  )}
                </td>
                <td>{customer.createdAt.toLocaleDateString("en-NP", { dateStyle: "medium" })}</td>
              </tr>
            ))}
            {!customers.length ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[var(--muted)]">
                  {q ? `No customers match “${q}”.` : "No customers yet."}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[10px] text-[var(--muted)]">
        Customer contact data is shown only to staff with customer access. Avoid copying personal data into notes or logs.
      </p>
    </div>
  );
}
