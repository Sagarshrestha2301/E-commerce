import { requireAdminPage } from "@/lib/admin-page";
import { listInventory, listReservations } from "@/server/services/inventory";
import { AdminActionButton } from "@/components/admin/AdminActionButton";

export const dynamic = "force-dynamic";

export default async function AdminInventoryPage({
  searchParams
}: {
  searchParams: Promise<{ q?: string; lowStock?: string }>;
}) {
  await requireAdminPage("inventory.read");
  const { q, lowStock } = await searchParams;
  const [rows, reservations] = await Promise.all([
    listInventory({ q, lowStock: lowStock === "true" }),
    listReservations()
  ]);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Operations</p>
          <h1 className="mt-2 text-3xl">Inventory</h1>
          <p className="mt-1 text-[11px] text-[var(--muted)]">
            Available = on hand − reserved. Adjustments create an immutable stock movement.
          </p>
        </div>
        <form method="get" className="flex flex-wrap items-center gap-2">
          <input
            name="q"
            defaultValue={q ?? ""}
            placeholder="SKU or product"
            aria-label="Search inventory by SKU or product"
            className="input !w-44"
          />
          <label className="flex min-h-11 items-center gap-2 text-xs">
            <input
              type="checkbox"
              name="lowStock"
              value="true"
              defaultChecked={lowStock === "true"}
            />
            Low stock only
          </label>
          <button type="submit" className="btn btn-outline">
            Filter
          </button>
        </form>
      </div>

      <div className="mt-6 overflow-x-auto card">
        <table className="table">
          <caption className="sr-only">
            Stock levels by variant. Available is on hand minus reserved.
          </caption>
          <thead>
            <tr>
              <th scope="col">Product</th>
              <th scope="col">SKU</th>
              <th scope="col">Options</th>
              <th scope="col">On hand</th>
              <th scope="col">Reserved</th>
              <th scope="col">Available</th>
              <th scope="col">Adjust</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.variantId}>
                <td>{row.productName}</td>
                <td className="whitespace-nowrap">{row.sku}</td>
                <td>{[row.options.size, row.options.color].filter(Boolean).join(" / ") || "—"}</td>
                <td>{row.onHand}</td>
                <td>{row.reserved}</td>
                <td className={row.lowStock ? "text-[var(--danger)]" : ""}>{row.available}</td>
                <td>
                  <AdminActionButton
                    endpoint={`/api/v1/admin/inventory/${row.variantId}/adjustments`}
                    label="Adjust"
                    ariaLabel={`Adjust stock for ${row.productName}, SKU ${row.sku}`}
                    idempotent
                    fields={[
                      { name: "quantityDelta", label: "Quantity change (+/−)", type: "number", required: true },
                      { name: "reason", label: "Reason", required: true, placeholder: "Stock received" },
                      { name: "reference", label: "Reference (optional)" }
                    ]}
                  />
                </td>
              </tr>
            ))}
            {!rows.length ? (
              <tr><td colSpan={7} className="py-10 text-center text-[var(--muted)]">No variants match this filter.</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <h2 className="mt-10 text-xl">Active reservations</h2>
      <div className="mt-3 overflow-x-auto card">
        <table className="table">
          <thead><tr><th>Order</th><th>Product</th><th>Qty</th><th>Expires</th><th>Status</th></tr></thead>
          <tbody>
            {reservations.map((reservation) => (
              <tr key={reservation.publicId}>
                <td>{reservation.order.orderNumber}</td>
                <td>{reservation.variant.product.name} · {reservation.variant.sku}</td>
                <td>{reservation.quantity}</td>
                <td>{reservation.expiresAt ? new Date(reservation.expiresAt).toLocaleString("en-NP") : "No expiry"}</td>
                <td><span className="badge">{reservation.status}</span></td>
              </tr>
            ))}
            {!reservations.length ? (
              <tr><td colSpan={5} className="py-8 text-center text-[var(--muted)]">No active reservations.</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[10px] text-[var(--muted)]">
        Expiry runs through the scheduled job endpoint (<code>/api/v1/jobs/run</code>). Overlapping runs are safe.
      </p>
    </div>
  );
}
