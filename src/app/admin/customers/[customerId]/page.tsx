import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-page";
import { getCustomerForAdmin } from "@/server/services/users";
import { formatPaisa } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function AdminCustomerDetailPage({
  params
}: {
  params: Promise<{ customerId: string }>;
}) {
  await requireAdminPage("customers.read");
  const { customerId } = await params;
  const customer = await getCustomerForAdmin(customerId);

  return (
    <div>
      <Link
        href="/admin/customers"
        className="inline-flex min-h-11 items-center text-[10px] uppercase tracking-[0.12em] text-[var(--muted)] underline"
      >
        ← All customers
      </Link>
      <h1 className="mt-2 text-3xl">{customer.displayName ?? "Customer"}</h1>
      <p className="mt-1 text-[11px] text-[var(--muted)]">{customer.phone} · {customer.email ?? "No email"} · Joined {customer.createdAt.toLocaleDateString("en-NP", { dateStyle: "medium" })}</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_300px]">
        <section className="card p-5">
          <h2 className="text-lg">Order history</h2>
          <div className="overflow-x-auto">
            <table className="table mt-2">
              <thead>
                <tr>
                  <th scope="col">Order</th>
                  <th scope="col">Date</th>
                  <th scope="col">Total</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {customer.orders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <Link href={`/admin/orders/${order.publicId}`} className="underline">
                        {order.orderNumber}
                      </Link>
                    </td>
                    <td>{order.placedAt.toLocaleDateString("en-NP", { dateStyle: "medium" })}</td>
                    <td>{formatPaisa(order.grandTotalPaisa)}</td>
                    <td>
                      <span className="badge">{order.status.replace(/_/g, " ")}</span>
                    </td>
                  </tr>
                ))}
                {!customer.orders.length ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-[var(--muted)]">
                      No orders yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </section>
        <aside className="card p-5">
          <h2 className="text-lg">Addresses</h2>
          <div className="mt-3 space-y-3 text-[12px]">
            {customer.addresses.map((address) => (
              <div key={address.publicId} className="border-b border-[var(--line)] pb-2">
                <p>
                  {address.recipientName}
                  {address.isDefault ? (
                    <>
                      {" "}
                      <span className="badge ml-1">Default</span>
                    </>
                  ) : null}
                </p>
                <p className="text-[var(--muted)]">
                  {address.streetAddress}, {address.municipality}, {address.district}, {address.province}
                </p>
                <p className="text-[var(--muted)]">{address.phone}</p>
              </div>
            ))}
            {!customer.addresses.length ? <p className="text-[var(--muted)]">No saved addresses.</p> : null}
          </div>
        </aside>
      </div>
    </div>
  );
}
