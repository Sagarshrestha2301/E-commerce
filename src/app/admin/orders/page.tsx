import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-page";
import { listOrdersForAdmin } from "@/server/services/orders";
import { formatPaisa } from "@/lib/money";
import clsx from "clsx";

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

const boardColumns = [
  { key: "pending", label: "New", statuses: ["pending"] },
  { key: "confirmed", label: "Confirmed", statuses: ["confirmed", "processing"] },
  { key: "packing", label: "Packing", statuses: ["packed", "ready_for_dispatch"] },
  { key: "transit", label: "In transit", statuses: ["shipped", "delivery_failed"] },
  { key: "delivered", label: "Delivered", statuses: ["delivered", "completed"] },
  { key: "closed", label: "Closed", statuses: ["cancelled", "returned"] }
];

type AdminOrder = Awaited<ReturnType<typeof listOrdersForAdmin>>["orders"][number];

function query(params: Record<string, string | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) search.set(key, value);
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

function ageInDays(placedAt: string) {
  const days = Math.floor((Date.now() - new Date(placedAt).getTime()) / 86_400_000);
  if (days <= 0) return "Today";
  return days === 1 ? "1 day old" : `${days} days old`;
}

function OrderCard({ order }: { order: AdminOrder }) {
  const units = order.items.reduce((sum, item) => sum + item.quantity, 0);
  return (
    <Link
      href={`/admin/orders/${order.id}`}
      className="board-card"
      aria-label={`Open order ${order.orderNumber}`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[12px] underline decoration-line underline-offset-2">
          {order.orderNumber}
        </span>
        <span className="text-[11px] tabular-nums text-[var(--muted)]">
          {order.totals.grandTotal}
        </span>
      </div>
      <p className="mt-1.5 truncate text-[10.5px] text-[var(--muted)]">
        {order.customer?.displayName ?? order.customer?.phone ?? "Customer"}
      </p>
      <div className="mt-2 flex items-center justify-between gap-2 text-[9.5px] uppercase tracking-[0.08em] text-[var(--muted)]">
        <span>
          {units} {units === 1 ? "item" : "items"}
        </span>
        <span>{ageInDays(order.placedAt)}</span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1">
        <span className={clsx("badge", order.payment?.status === "paid" && "badge-success")}>
          {order.payment?.method ?? "—"} · {order.payment?.status ?? "none"}
        </span>
        {boardColumns.find((column) => column.statuses.includes(order.status))?.statuses.length ===
        1 ? null : (
          <span className="badge">{order.status.replace(/_/g, " ")}</span>
        )}
      </div>
    </Link>
  );
}

export default async function AdminOrdersPage({
  searchParams
}: {
  searchParams: Promise<{ status?: string; q?: string; view?: string }>;
}) {
  await requireAdminPage("orders.read");
  const { status, q, view } = await searchParams;
  const board = view === "board";
  const { orders, total } = await listOrdersForAdmin({ status, q }, 1, 200);
  const captured = orders.reduce((sum, order) => sum + order.totals.grandTotalPaisa, 0);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Operations</p>
          <h1 className="mt-2 text-3xl">Orders</h1>
          <p className="mt-1 text-[11px] text-[var(--muted)]">
            {total} orders matching the current filter · {formatPaisa(captured)} shown
          </p>
        </div>
        <form method="get" className="flex flex-wrap gap-2">
          {board ? <input type="hidden" name="view" value="board" /> : null}
          <select name="status" defaultValue={status ?? ""} className="select !w-auto">
            <option value="">All statuses</option>
            {statuses.map((value) => (
              <option key={value} value={value}>
                {value.replace(/_/g, " ")}
              </option>
            ))}
          </select>
          <input
            name="q"
            defaultValue={q ?? ""}
            placeholder="Order, phone, name"
            className="input !w-44"
            aria-label="Search orders"
          />
          <button type="submit" className="btn btn-outline">
            Filter
          </button>
        </form>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-b border-[var(--line)] pb-2">
        <div className="flex gap-1" role="tablist" aria-label="Orders view">
          <Link
            href={`/admin/orders${query({ status, q })}`}
            role="tab"
            aria-selected={!board}
            className={clsx(
              "btn !min-h-8 !px-3 !py-1.5 !text-[10px]",
              board ? "btn-ghost" : "btn-outline"
            )}
          >
            Table
          </Link>
          <Link
            href={`/admin/orders${query({ status, q, view: "board" })}`}
            role="tab"
            aria-selected={board}
            className={clsx(
              "btn !min-h-8 !px-3 !py-1.5 !text-[10px]",
              board ? "btn-outline" : "btn-ghost"
            )}
          >
            Board
          </Link>
        </div>
        {board ? (
          <p className="text-[10px] text-[var(--muted)]">
            Swipe sideways to see every stage.
          </p>
        ) : null}
      </div>

      {board ? (
        <div className="board mt-4" aria-label="Orders by stage">
          {boardColumns.map((column) => {
            const columnOrders = orders.filter((order) => column.statuses.includes(order.status));
            return (
              <section key={column.key} className="board-col" aria-label={column.label}>
                <header className="flex items-center justify-between gap-2 px-1 pb-2">
                  <h2 className="text-[10px] uppercase tracking-[0.14em]">{column.label}</h2>
                  <span className="badge">{columnOrders.length}</span>
                </header>
                <div className="space-y-2">
                  {columnOrders.map((order) => (
                    <OrderCard key={order.id} order={order} />
                  ))}
                  {!columnOrders.length ? (
                    <p className="px-1 py-6 text-center text-[10px] text-[var(--muted)]">
                      Nothing here.
                    </p>
                  ) : null}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto card">
          <table className="table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Placed</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Total</th>
                <th>Payment</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td>
                    <Link href={`/admin/orders/${order.id}`} className="underline">
                      {order.orderNumber}
                    </Link>
                  </td>
                  <td className="whitespace-nowrap">
                    {new Date(order.placedAt).toLocaleDateString("en-NP", {
                      dateStyle: "medium"
                    })}
                  </td>
                  <td>{order.customer?.displayName ?? order.customer?.phone}</td>
                  <td>{order.items.reduce((sum, item) => sum + item.quantity, 0)}</td>
                  <td>{order.totals.grandTotal}</td>
                  <td className="whitespace-nowrap uppercase">
                    {order.payment ? `${order.payment.method} · ${order.payment.status}` : "—"}
                  </td>
                  <td>
                    <span className="badge">{order.status.replace(/_/g, " ")}</span>
                  </td>
                </tr>
              ))}
              {!orders.length ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[var(--muted)]">
                    No orders match this filter.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      )}

      <p className="mt-3 text-[10px] text-[var(--muted)]">
        Showing up to 200 orders. The board is a read-only view; every workflow action lives on
        the order page and is validated by the backend state machine.
      </p>
    </div>
  );
}
