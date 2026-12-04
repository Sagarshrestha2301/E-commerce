import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-page";
import {
  courierExpenseReport,
  inventoryReport,
  productReport,
  salesReport
} from "@/server/services/admin";
import { formatPaisa } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function AdminReportsPage() {
  await requireAdminPage("reports.read");
  const to = new Date();
  const from = new Date(Date.now() - 30 * 86_400_000);
  const [sales, products, inventory, couriers] = await Promise.all([
    salesReport(from, to),
    productReport(),
    inventoryReport(),
    courierExpenseReport()
  ]);

  const exports = [
    { label: "Sales", href: "/api/v1/admin/reports/sales?format=csv" },
    { label: "Products", href: "/api/v1/admin/reports/products?format=csv" },
    { label: "Inventory", href: "/api/v1/admin/reports/inventory?format=csv" },
    { label: "Courier expenses", href: "/api/v1/admin/reports/courier-expenses?format=csv" }
  ];

  return (
    <div>
      <p className="eyebrow">Business</p>
      <h1 className="mt-2 text-3xl">Reports</h1>
      <p className="mt-1 text-[11px] text-[var(--muted)]">
        Last 30 days. Gross order value is not recognised revenue; refunds are shown separately.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">
          Export CSV
        </span>
        {exports.map((entry) => (
          <a key={entry.label} href={entry.href} className="btn btn-outline">
            {entry.label}
            <span className="sr-only"> (downloads a CSV file)</span>
          </a>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          ["Orders", String(sales.orderCount)],
          ["Gross value", formatPaisa(sales.grossPaisa)],
          ["Discounts", formatPaisa(sales.discountPaisa)],
          ["Refunds completed", formatPaisa(sales.refundPaisa)],
          ["Net after refunds", formatPaisa(sales.netPaisa)]
        ].map(([label, value]) => (
          <div key={label} className="card p-4">
            <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--muted)]">{label}</p>
            <p className="mt-2 text-lg tabular-nums">{value}</p>
          </div>
        ))}
      </div>

      <section className="mt-8 card p-5">
        <h2 className="text-lg">Daily sales</h2>
        <table className="table mt-2">
          <thead><tr><th>Day</th><th>Orders</th><th>Gross</th></tr></thead>
          <tbody>
            {sales.series.map((row) => (
              <tr key={row.day}><td>{row.day}</td><td>{row.orders}</td><td>{formatPaisa(row.grossPaisa)}</td></tr>
            ))}
            {!sales.series.length ? <tr><td colSpan={3} className="py-6 text-center text-[var(--muted)]">No orders in this period.</td></tr> : null}
          </tbody>
        </table>
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="text-lg">Product performance</h2>
          <table className="table mt-2">
            <thead><tr><th>Product</th><th>Qty</th><th>Value</th></tr></thead>
            <tbody>
              {products.map((row) => (
                <tr key={`${row.productName}-${row.sku}`}>
                  <td>{row.productName}<div className="text-[10px] text-[var(--muted)]">{row.sku}</div></td>
                  <td>{row._sum.quantity ?? 0}</td>
                  <td>{formatPaisa(row._sum.lineTotalPaisa ?? 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="card p-5">
          <h2 className="text-lg">Inventory at a glance</h2>
          <table className="table mt-2">
            <thead><tr><th>Variant</th><th>Available</th><th>Value</th></tr></thead>
            <tbody>
              {inventory.slice(0, 13).map((row) => (
                <tr key={row.sku}>
                  <td>{row.product}<div className="text-[10px] text-[var(--muted)]">{row.sku} {row.options}</div></td>
                  <td>{row.available}</td>
                  <td>{formatPaisa(row.valuePaisa)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
      <section className="mt-8 card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg">Courier expenses and COD exposure</h2>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- file download, not a page */}
          <a
            href="/api/v1/admin/reports/courier-expenses?format=csv"
            className="inline-flex min-h-11 items-center text-[10px] underline decoration-line underline-offset-4"
          >
            Export CSV<span className="sr-only"> (downloads a CSV file)</span>
          </a>
        </div>
        <table className="table mt-2">
          <thead>
            <tr>
              <th>Courier</th>
              <th>Shipments</th>
              <th>Shipping spend</th>
              <th>COD in transit</th>
            </tr>
          </thead>
          <tbody>
            {couriers.map((row) => (
              <tr key={row.code}>
                <td>{row.courier}</td>
                <td>{row.shipments}</td>
                <td>{formatPaisa(row.shippingFeePaisa)}</td>
                <td>{formatPaisa(row.codAmountPaisa)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-[10px] text-[var(--muted)]">
          Shipping spend is the fee recorded on each shipment. COD in transit is money the courier
          is holding, not revenue received; reconcile it under COD settlement before treating it as
          cash.
        </p>
      </section>

      <p className="mt-4 text-[10px] text-[var(--muted)]">
        Additional reports available through the API: refunds and COD settlement, both with
        <code className="mx-1">?format=csv</code>. Report timezone and date boundaries follow the
        server (UTC) unless a timezone is specified.{" "}
        <Link href="/admin/orders?view=board" className="underline">
          Open the order board
        </Link>
        .
      </p>
    </div>
  );
}
