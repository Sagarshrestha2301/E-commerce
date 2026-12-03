import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-page";
import { listOrdersForAdmin } from "@/server/services/orders";
import { formatPaisa } from "@/lib/money";

export const dynamic = "force-dynamic";

const statuses = [
  "pending",
  "confirmed",
  "processing",
  "packed",
  "ready_for_dispatch",
  "shipped",
  "delivered",
  "completed",
  "cancelled",
  "delivery_failed",
  "returned"
];

export default async function AdminOrdersPage({
  searchParams
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  await requireAdminPage("orders.read");
  const { status, q } = await searchParams;
  const { orders, total } = await listOrdersForAdmin({ status, q }, 1, 100);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Operations</p>
          <h1 className="mt-2 text-3xl">Orders</h1>
          <p className="mt-1 text-[11px] text-[var(--muted)]">{total} orders matching the current filter</p>
        </div>
        <form method="get" className="flex gap-2">
          <select name="status" defaultValue={status ?? ""} className="select !w-auto">
            <option value="">All statuses</option>
            {statuses.map((value) => (
              <option key={value} value={value}>{value.replace(/_/g, " ")}</option>
            ))}
          </select>
          <input name="q" defaultValue={q ?? ""} placeholder="Order, phone, name" className="input !w-48" />
          <button type="submit" className="btn btn-outline">Filter</button>
        </form>
      </div>

      <div className="mt-6 overflow-x-auto card">
        <table className="table">
          <thead>
            <tr>
              <th>Order</th><th>Placed</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id}>
                <td><Link href={`/admin/orders/${order.id}`} className="underline">{order.orderNumber}</Link></td>
                <td className="whitespace-nowrap">{new Date(order.placedAt).toLocaleDateString("en-NP", { dateStyle: "medium" })}</td>
                <td>{order.customer?.displayName ?? order.customer?.phone}</td>
                <td>{order.items.reduce((sum, item) => sum + item.quantity, 0)}</td>
                <td>{order.totals.grandTotal}</td>
                <td className="whitespace-nowrap uppercase">
                  {order.payment ? `${order.payment.method} · ${order.payment.status}` : "—"}
                </td>
                <td><span className="badge">{order.status.replace(/_/g, " ")}</span></td>
              </tr>
            ))}
            {!orders.length ? (
              <tr><td colSpan={7} className="py-10 text-center text-[var(--muted)]">No orders match this filter.</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[10px] text-[var(--muted)]">
        Showing up to 100 orders. Kanban-style workflow actions live on each order page and every
        action is validated by the backend state machine.
      </p>
      <p className="mt-1 text-[10px] text-[var(--muted)]">Captured value shown: {formatPaisa(orders.reduce((sum, order) => sum + order.totals.grandTotalPaisa, 0))}</p>
    </div>
  );
}
