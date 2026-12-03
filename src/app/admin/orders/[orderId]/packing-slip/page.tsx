import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-page";
import { PrintButton } from "@/components/admin/PrintButton";
import { getSettings } from "@/lib/settings";
import { findOrderForAdmin, orderDto } from "@/server/services/orders";

export const dynamic = "force-dynamic";

export default async function PackingSlipPage({
  params
}: {
  params: Promise<{ orderId: string }>;
}) {
  await requireAdminPage("orders.read");
  const { orderId } = await params;
  const order = orderDto(await findOrderForAdmin(orderId), { admin: true });
  const settings = await getSettings();
  const storeName = String(settings["store.name"] ?? "AARAM");
  const totalUnits = order.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center justify-between print:hidden">
        <Link
          href={`/admin/orders/${order.id}`}
          className="text-[10px] uppercase tracking-[0.12em] text-[var(--muted)] underline"
        >
          ← Back to order
        </Link>
        <PrintButton label="Print packing slip" />
      </div>

      <article className="print-sheet card p-8 text-[12px] leading-6">
        <header className="flex flex-wrap items-start justify-between gap-6 border-b border-[var(--line)] pb-5">
          <div>
            <h1 className="text-2xl uppercase tracking-[0.18em]">{storeName}</h1>
            <p className="mt-1 text-[11px] text-[var(--muted)]">Packing slip</p>
          </div>
          <div className="text-right">
            <p className="text-lg">{order.orderNumber}</p>
            <p className="text-[11px] text-[var(--muted)]">
              {new Date(order.placedAt).toLocaleDateString("en-NP", { dateStyle: "medium" })}
              <br />
              {totalUnits} unit{totalUnits === 1 ? "" : "s"}
            </p>
          </div>
        </header>

        <section className="mt-5">
          <h2 className="text-[10px] uppercase tracking-[0.14em] text-[var(--muted)]">
            Ship to
          </h2>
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
              {order.address.wardNumber ? ` · Ward ${order.address.wardNumber}` : ""}
            </p>
          ) : null}
          {order.address?.deliveryNotes ? (
            <p className="mt-2 text-[11px] text-[var(--muted)]">
              Delivery note: {order.address.deliveryNotes}
            </p>
          ) : null}
        </section>

        <table className="table mt-6 w-full">
          <thead>
            <tr>
              <th>SKU</th>
              <th>Item</th>
              <th>Options</th>
              <th className="text-right">Qty</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item) => (
              <tr key={item.id}>
                <td>{item.sku}</td>
                <td>{item.productName}</td>
                <td>{[item.size, item.color, item.material].filter(Boolean).join(" / ") || "—"}</td>
                <td className="text-right">{item.quantity}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <footer className="mt-8 border-t border-[var(--line)] pt-4 text-[10px] text-[var(--muted)]">
          Prices are intentionally omitted from this slip. Verify every unit against the
          order before sealing the parcel.
        </footer>
      </article>
    </div>
  );
}
