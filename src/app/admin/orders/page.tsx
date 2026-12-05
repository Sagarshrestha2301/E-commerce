import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-page";
import { AdminActionButton } from "@/components/admin/AdminActionButton";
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

// The board can advance the four early stages without leaving the page. Later
// steps (courier handover, delivery) need details, so they stay on the order.
const nextAction: Record<string, { action: string; label: string }> = {
  pending: { action: "confirm", label: "Confirm order" },
  confirmed: { action: "start-processing", label: "Start processing" },
  processing: { action: "mark-packed", label: "Mark packed" },
  packed: { action: "ready-for-dispatch", label: "Ready for dispatch" }
};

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

function OrderCard({ order, canManage }: { order: AdminOrder; canManage: boolean }) {
  const units = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const step = nextAction[order.status];
  return (
    <div className="board-card">
      <Link href={`/admin/orders/${order.id}`} className="block">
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
      {canManage && step ? (
        <div className="mt-2 border-t border-line pt-2">
          <AdminActionButton
            endpoint={`/api/v1/admin/orders/${order.id}/${step.action}`}
            label={step.label}
            ariaLabel={`${step.label} for ${order.orderNumber}`}
          />
        </div>
      ) : null}
    </div>
  );
}

export default async function AdminOrdersPage({
  searchParams
}: {
  searchParams: Promise<{ status?: string; q?: string; view?: string }>;
}) {
  const auth = await requireAdminPage("orders.read");
  const canManage = auth.permissions.includes("orders.manage");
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
          <select
            name="status"
            defaultValue={status ?? ""}
            className="select !w-auto"
            aria-label="Filter by order status"
          >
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
        <nav aria-label="Orders view" className="flex gap-1">
          <Link
            href={`/admin/orders${query({ status, q })}`}
            aria-current={!board ? "page" : undefined}
            className={clsx("btn", board ? "btn-ghost" : "btn-outline")}
          >
            Table
          </Link>
          <Link
            href={`/admin/orders${query({ status, q, view: "board" })}`}
            aria-current={board ? "page" : undefined}
            className={clsx("btn", board ? "btn-outline" : "btn-ghost")}
          >
            Board
          </Link>
        </nav>
        {board ? (
          <p className="text-[10px] text-[var(--muted)]">
            Swipe sideways to see every stage.
          </p>
        ) : null}
      </div>

      {!board ? (
        <p className="mt-4 text-[10.5px] text-[var(--muted)] sm:hidden">
          Scroll the table sideways for customer, payment and status.
        </p>
      ) : null}

      {board ? (
        <section aria-labelledby="orders-board-heading" className="mt-4">
          <h2 id="orders-board-heading" className="sr-only">
            Orders by stage
          </h2>
          <div className="board">
            {boardColumns.map((column) => {
              const columnOrders = orders.filter((order) => column.statuses.includes(order.status));
              return (
                <section key={column.key} className="board-col" aria-label={column.label}>
                  <header className="flex items-center justify-between gap-2 px-1 pb-2">
                    <h3 className="text-[10px] uppercase tracking-[0.14em]">{column.label}</h3>
                    <span className="badge">{columnOrders.length}</span>
                  </header>
                  <div className="space-y-2">
                    {columnOrders.map((order) => (
                      <OrderCard key={order.id} order={order} canManage={canManage} />
                    ))}
                    {!columnOrders.length ? (
                      <p className="px-1 py-6 text-center text-[10px] text-[var(--muted)]">
                        No orders at this stage.
                      </p>
                    ) : null}
                  </div>
                </section>
              );
            })}
          </div>
        </section>
      ) : (
        <div
          className="mt-2 overflow-x-auto card sm:mt-6"
          role="region"
          aria-label="Orders table"
          tabIndex={0}
        >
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
                  <td className="whitespace-nowrap">{order.totals.grandTotal}</td>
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
        Showing up to 200 orders. The board advances the early stages; courier, delivery and
        cancellation actions stay on the order page. Every action is validated by the backend
        state machine.
      </p>
    </div>
  );
}
