import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-page";
import { dashboardSummary } from "@/server/services/admin";
import { SalesTrendChart } from "@/components/admin/SalesTrendChart";
import { formatPaisa } from "@/lib/money";

export const dynamic = "force-dynamic";

function daysOld(date: Date) {
  const days = Math.floor((Date.now() - date.getTime()) / 86_400_000);
  if (days <= 0) return "today";
  return days === 1 ? "1 day" : `${days} days`;
}

export default async function AdminDashboardPage({
  searchParams
}: {
  searchParams: Promise<{ denied?: string }>;
}) {
  const auth = await requireAdminPage("dashboard.read");
  const { denied } = await searchParams;
  const summary = await dashboardSummary();

  const needsAction =
    summary.pendingOrders +
    summary.openReturns +
    summary.openComplaints +
    summary.lowStockCount;
  const actionBreakdown = [
    [summary.pendingOrders, "pending"],
    [summary.openReturns, "returns"],
    [summary.openComplaints, "complaints"],
    [summary.lowStockCount, "low stock"]
  ]
    .filter(([count]) => Number(count) > 0)
    .map(([count, label]) => `${count} ${label}`)
    .join(" · ");

  const metrics = [
    {
      label: "Net sales, 30 days",
      value: formatPaisa(summary.net30Paisa),
      context: `Gross ${formatPaisa(summary.gross30Paisa)} · refunds ${formatPaisa(summary.refund30Paisa)}`
    },
    {
      label: "Orders today",
      value: String(summary.ordersToday),
      context: `${summary.ordersMonth} this month · ${summary.orders30} in 30 days`
    },
    {
      label: "Needs action",
      value: String(needsAction),
      context: actionBreakdown || "Nothing is waiting for a decision"
    },
    {
      label: "Low stock",
      value: String(summary.lowStockCount),
      context:
        summary.lowStockCount > 0
          ? "At or below 3 available units"
          : "Every variant has more than 3 units"
    }
  ];

  const attention = [
    {
      label: "Orders awaiting confirmation",
      count: summary.pendingOrders,
      href: "/admin/orders?status=pending"
    },
    {
      label: "Returns to review",
      count: summary.openReturns,
      href: "/admin/returns"
    },
    {
      label: "Open complaints",
      count: summary.openComplaints,
      href: "/admin/complaints"
    },
    {
      label: "Variants low on stock",
      count: summary.lowStockCount,
      href: "/admin/inventory?lowStock=true"
    }
  ].filter((item) => item.count > 0);

  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <p className="eyebrow">Overview</p>
          <h1 className="mt-3 text-[clamp(2.1rem,3.4vw,2.9rem)]">Dashboard</h1>
        </div>
        <div className="text-right">
          <p className="text-[12px] text-[var(--muted)]">
            Kathmandu ·{" "}
            {new Date().toLocaleDateString("en-GB", {
              day: "numeric",
              month: "long",
              year: "numeric"
            })}
          </p>
          <p className="mt-1 text-[11px] text-[var(--muted)]">
            Figures cover the last 30 days unless labelled otherwise
          </p>
        </div>
      </header>

      {denied ? (
        <p
          role="alert"
          className="mt-5 border border-[var(--danger)] px-3 py-2 text-xs text-[var(--danger)]"
        >
          You do not have permission to open that section.
        </p>
      ) : null}

      <section aria-labelledby="figures-heading" className="mt-8">
        <h2 id="figures-heading" className="sr-only">
          Key figures
        </h2>
        <dl className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map((metric) => (
            <div key={metric.label} className="border-t border-ink/60 pt-3">
              <dt className="text-[11px] leading-4 text-[var(--muted)]">{metric.label}</dt>
              <dd className="mt-2 font-display text-[1.7rem] leading-none tabular-nums">
                {metric.value}
              </dd>
              <p className="mt-2 text-[10.5px] leading-4 text-[var(--muted)]">
                {metric.context}
              </p>
            </div>
          ))}
        </dl>
      </section>

      <div className="mt-12 grid gap-10 lg:grid-cols-[1.6fr_1fr]">
        <SalesTrendChart series={summary.salesTrend} />

        <section aria-labelledby="attention-heading">
          <div className="flex items-baseline justify-between gap-3 border-t border-[var(--line-strong)] pt-4">
            <h2 id="attention-heading" className="text-xl">
              Needs attention
            </h2>
            <Link href="/admin/orders" className="link-underline text-[12px]">
              All orders
            </Link>
          </div>

          {attention.length ? (
            <ul className="mt-2 divide-y divide-line text-[13px]">
              {attention.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="group flex items-center justify-between gap-4 py-3 transition-colors hover:text-[var(--accent)]"
                  >
                    <span>{item.label}</span>
                    <span className="tabular-nums text-[var(--muted)] group-hover:text-[var(--accent)]">
                      {item.count}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 border border-dashed border-[var(--line)] px-4 py-6 text-[13px] text-[var(--muted)]">
              Nothing needs a decision right now. New orders, returns and complaints appear
              here.
            </p>
          )}

          {summary.pendingOrderList.length ? (
            <div className="mt-6">
              <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--muted)]">
                Waiting longest
              </p>
              <ul className="mt-2 divide-y divide-line text-[12.5px]">
                {summary.pendingOrderList.map((order) => (
                  <li key={order.id}>
                    <Link
                      href={`/admin/orders/${order.publicId}`}
                      className="flex items-center justify-between gap-3 py-2 transition-colors hover:text-[var(--accent)]"
                    >
                      <span>{order.orderNumber}</span>
                      <span className="text-[11px] text-[var(--muted)]">
                        {daysOld(order.placedAt)} old
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {summary.lowStockItems.length ? (
            <div className="mt-6">
              <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--muted)]">
                Closest to selling out
              </p>
              <ul className="mt-2 divide-y divide-line text-[12.5px]">
                {summary.lowStockItems.map((item) => (
                  <li
                    key={item.sku}
                    className="flex items-center justify-between gap-3 py-2"
                  >
                    <span className="min-w-0 truncate">
                      {item.product}
                      <span className="ml-1 text-[10.5px] text-[var(--muted)]">
                        {item.sku}
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums text-[var(--muted)]">
                      {item.available} left
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      </div>

      <div className="mt-12 grid gap-10 lg:grid-cols-[1.6fr_1fr]">
        <section>
          <div className="flex items-baseline justify-between gap-3 border-b border-line pb-3">
            <h2 className="text-xl">Recent orders</h2>
            <Link href="/admin/orders" className="link-underline text-[12px]">
              All orders
            </Link>
          </div>
          <div className="mt-1 overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {summary.recentOrders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <Link
                        href={`/admin/orders/${order.publicId}`}
                        className="link-underline"
                      >
                        {order.orderNumber}
                      </Link>
                    </td>
                    <td>{order.user.displayName ?? order.user.phone}</td>
                    <td>{formatPaisa(order.grandTotalPaisa)}</td>
                    <td>
                      <span className="badge">{order.status.replace(/_/g, " ")}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!summary.recentOrders.length ? (
              <p className="border-b border-line py-8 text-center text-[13px] text-[var(--muted)]">
                No orders yet.
              </p>
            ) : null}
          </div>
        </section>

        <section>
          <div className="flex items-baseline justify-between gap-3 border-b border-line pb-3">
            <h2 className="text-xl">Top products</h2>
            <Link href="/admin/reports" className="link-underline text-[12px]">
              Reports
            </Link>
          </div>
          <ul className="mt-2 divide-y divide-line text-[13.5px]">
            {summary.topProducts.map((product) => (
              <li key={product.productName} className="flex justify-between gap-3 py-2.5">
                <span className="min-w-0 truncate">{product.productName}</span>
                <span className="shrink-0 tabular-nums text-[var(--muted)]">
                  {product._sum.quantity ?? 0} sold
                </span>
              </li>
            ))}
            {!summary.topProducts.length ? (
              <li className="py-3 text-[var(--muted)]">No sales yet.</li>
            ) : null}
          </ul>
          <p className="mt-4 border-t border-[var(--line)] pt-3 text-[10.5px] leading-4 text-[var(--muted)]">
            Ranked by units sold. Captured payments, refunds and courier spend live in{" "}
            <Link href="/admin/reports" className="underline">
              Reports
            </Link>
            .
          </p>
        </section>
      </div>

      <p className="mt-10 text-[10px] text-[var(--muted)]">
        Signed in as {auth.displayName ?? auth.phone} · {auth.roles.join(" · ")}
      </p>
    </div>
  );
}
