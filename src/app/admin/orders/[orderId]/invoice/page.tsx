import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-page";
import { PrintButton } from "@/components/admin/PrintButton";
import { getSettings } from "@/lib/settings";
import { findOrderForAdmin, orderDto } from "@/server/services/orders";

export const dynamic = "force-dynamic";

export default async function InvoicePage({
  params
}: {
  params: Promise<{ orderId: string }>;
}) {
  await requireAdminPage("orders.read");
  const { orderId } = await params;
  const order = orderDto(await findOrderForAdmin(orderId), { admin: true });
  const settings = await getSettings();
  const storeName = String(settings["store.name"] ?? "AARAM");
  const storeAddress = String(settings["store.supportAddress"] ?? "Kathmandu, Nepal");
  const storePhone = String(settings["store.contactPhone"] ?? "");
  const storeEmail = String(settings["store.contactEmail"] ?? "");

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center justify-between print:hidden">
        <Link
          href={`/admin/orders/${order.id}`}
          className="text-[10px] uppercase tracking-[0.12em] text-[var(--muted)] underline"
        >
          ← Back to order
        </Link>
        <PrintButton label="Print invoice" />
      </div>

      <article className="print-sheet card p-8 text-[12px] leading-6">
        <header className="flex flex-wrap items-start justify-between gap-6 border-b border-[var(--line)] pb-5">
          <div>
            <h1 className="text-2xl uppercase tracking-[0.18em]">{storeName}</h1>
            <p className="mt-1 text-[11px] text-[var(--muted)]">
              {storeAddress}
              {storePhone ? ` · ${storePhone}` : ""}
              {storeEmail ? ` · ${storeEmail}` : ""}
            </p>
          </div>
          <div className="text-right">
            <h2 className="text-lg">Invoice</h2>
            <p className="text-[11px] text-[var(--muted)]">
              {order.orderNumber}
              <br />
              {new Date(order.placedAt).toLocaleDateString("en-NP", { dateStyle: "medium" })}
            </p>
          </div>
        </header>

        <section className="mt-5 grid gap-6 sm:grid-cols-2">
          <div>
            <h3 className="text-[10px] uppercase tracking-[0.14em] text-[var(--muted)]">
              Billed to
            </h3>
            {order.address ? (
              <p className="mt-1">
                {order.address.recipientName}
                <br />
                {order.address.phone}
                <br />
                {order.address.streetAddress}
                <br />
                {order.address.municipality}, {order.address.district}
                <br />
                {order.address.province}
              </p>
            ) : null}
          </div>
          <div className="sm:text-right">
            <h3 className="text-[10px] uppercase tracking-[0.14em] text-[var(--muted)]">
              Payment
            </h3>
            <p className="mt-1 uppercase">
              {order.payment ? `${order.payment.method} · ${order.payment.status}` : "—"}
            </p>
            <p className="text-[11px] text-[var(--muted)]">
              Status: {order.status.replace(/_/g, " ")}
            </p>
          </div>
        </section>

        <table className="table mt-6 w-full">
          <thead>
            <tr>
              <th>Item</th>
              <th>Qty</th>
              <th className="text-right">Unit</th>
              <th className="text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item) => (
              <tr key={item.id}>
                <td>
                  {item.productName}
                  <br />
                  <span className="text-[10px] text-[var(--muted)]">
                    {item.sku}
                    {[item.size, item.color].filter(Boolean).length
                      ? ` · ${[item.size, item.color].filter(Boolean).join(" / ")}`
                      : ""}
                  </span>
                </td>
                <td>{item.quantity}</td>
                <td className="text-right">{item.unitPrice}</td>
                <td className="text-right">{item.lineTotal}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="mt-4 ml-auto max-w-xs space-y-1">
          <div className="flex justify-between">
            <dt className="text-[var(--muted)]">Subtotal</dt>
            <dd>{order.totals.subtotal}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-[var(--muted)]">Discount</dt>
            <dd>− {order.totals.discount}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-[var(--muted)]">Delivery</dt>
            <dd>{order.totals.deliveryFee}</dd>
          </div>
          <div className="flex justify-between border-t border-[var(--line)] pt-2 text-[13px]">
            <dt>Total</dt>
            <dd>{order.totals.grandTotal}</dd>
          </div>
        </dl>

        <footer className="mt-6 border-t border-[var(--line)] pt-4 text-[10px] text-[var(--muted)]">
          All amounts are in Nepalese Rupees and include applicable taxes. No separate VAT
          line is charged. This invoice is generated from the order record and is not a
          VAT tax invoice unless the business is VAT-registered.
        </footer>
      </article>
    </div>
  );
}

