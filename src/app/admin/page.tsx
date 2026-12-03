import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-page";
import { dashboardSummary } from "@/server/services/admin";
import { formatPaisa } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage({
  searchParams
}: {
  searchParams: Promise<{ denied?: string }>;
}) {
  await requireAdminPage("dashboard.read");
  const { denied } = await searchParams;
  const summary = await dashboardSummary();

  const cards = [
    ["Orders today", String(summary.ordersToday)],
    ["Placed this month", formatPaisa(summary.revenueMonthPaisa)],
    ["Awaiting action", String(summary.pendingOrders)],
    ["Low stock variants", String(summary.lowStockCount)],
    ["Open returns", String(summary.openReturns)],
    ["Open complaints", String(summary.openComplaints)]
  ];

  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <p className="eyebrow">Overview</p>
          <h1 className="mt-3 text-[clamp(2.1rem,3.4vw,2.9rem)]">Dashboard</h1>
        </div>
        <p className="text-[12px] text-[var(--muted)]">
          Kathmandu · {new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
        </p>
      </header>

      {denied ? (
        <p className="mt-5 border border-[var(--danger)] px-3 py-2 text-xs text-[var(--danger)]">
          You do not have permission to open that section.
        </p>
      ) : null}

      <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-7 md:grid-cols-3 lg:grid-cols-6">
        {cards.map(([label, value]) => (
          <div key={label} className="border-t border-ink/60 pt-3">
            <dt className="text-[11px] leading-4 text-[var(--muted)]">{label}</dt>
            <dd className="mt-2 font-display text-[1.6rem] leading-none tabular-nums">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-12 grid gap-10 lg:grid-cols-[1.55fr_1fr]">
        <section>
          <div className="flex items-baseline justify-between border-b border-line pb-3">
            <h2 className="text-xl">Recent orders</h2>
            <Link href="/admin/orders" className="link-underline text-[12px]">
              All orders
            </Link>
          </div>
          <div className="mt-1 overflow-x-auto">
            <table className="table">
              <thead>
                <tr><th>Order</th><th>Customer</th><th>Total</th><th>Status</th></tr>
              </thead>
              <tbody>
                {summary.recentOrders.map((order) => (
                  <tr key={order.id}>
                    <td><Link href={`/admin/orders/${order.publicId}`} className="link-underline">{order.orderNumber}</Link></td>
                    <td>{order.user.displayName ?? order.user.phone}</td>
                    <td>{formatPaisa(order.grandTotalPaisa)}</td>
                    <td><span className="badge">{order.status.replace(/_/g, " ")}</span></td>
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

        <div className="space-y-10">
          <section>
            <h2 className="border-b border-line pb-3 text-xl">Top products</h2>
            <ul className="mt-2 divide-y divide-line text-[13.5px]">
              {summary.topProducts.map((product) => (
                <li key={product.productName} className="flex justify-between gap-3 py-2.5">
                  <span>{product.productName}</span>
                  <span className="tabular-nums text-[var(--muted)]">{product._sum.quantity ?? 0} sold</span>
                </li>
              ))}
              {!summary.topProducts.length ? (
                <li className="py-3 text-[var(--muted)]">No sales yet.</li>
              ) : null}
            </ul>
          </section>

          <section>
            <h2 className="border-b border-line pb-3 text-xl">Captured payments</h2>
            <ul className="mt-2 divide-y divide-line text-[13.5px]">
              {summary.paymentBreakdown.map((row) => (
                <li key={row.method} className="flex justify-between py-2.5">
                  <span className="uppercase">{row.method}</span>
                  <span className="tabular-nums">{formatPaisa(row._sum.amountPaisa ?? 0)}</span>
                </li>
              ))}
              {!summary.paymentBreakdown.length ? (
                <li className="py-3 text-[var(--muted)]">No captured payments.</li>
              ) : null}
            </ul>
          </section>
        </div>
      </div>

      <div className="mt-10 flex flex-wrap gap-2">
        <Link href="/admin/orders?status=pending" className="btn btn-outline">Orders awaiting action</Link>
        <Link href="/admin/inventory?lowStock=true" className="btn btn-outline">Low stock</Link>
        <Link href="/admin/returns" className="btn btn-outline">Returns</Link>
        <Link href="/admin/reports" className="btn btn-outline">Reports</Link>
      </div>
    </div>
  );
}
