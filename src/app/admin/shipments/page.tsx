import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-page";
import { listCodSettlements, listShipments } from "@/server/services/shipments";
import { AdminActionButton } from "@/components/admin/AdminActionButton";
import { formatPaisa } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function AdminShipmentsPage() {
  await requireAdminPage("shipments.read");
  const [shipments, settlements] = await Promise.all([listShipments(), listCodSettlements()]);

  return (
    <div>
      <p className="eyebrow">Operations</p>
      <h1 className="mt-2 text-3xl">Shipments</h1>
      <p className="mt-1 text-[11px] text-[var(--muted)]">
        Courier handover consumes reserved stock exactly once and creates the COD settlement expectation.
      </p>

      <div className="mt-6 overflow-x-auto card">
        <table className="table">
          <thead><tr><th>Order</th><th>Courier</th><th>Tracking</th><th>Status</th><th>COD</th><th>Attempts</th><th>Actions</th></tr></thead>
          <tbody>
            {shipments.map((shipment) => (
              <tr key={shipment.publicId}>
                <td><Link href={`/admin/orders/${shipment.order.publicId}`} className="underline">{shipment.order.orderNumber}</Link></td>
                <td>{shipment.courier.name}</td>
                <td>{shipment.trackingNumber ?? "—"}</td>
                <td><span className="badge">{shipment.status.replace(/_/g, " ")}</span></td>
                <td>{formatPaisa(shipment.codAmountPaisa)}</td>
                <td>{shipment.deliveryAttempts.length}</td>
                <td className="space-x-1 whitespace-nowrap">
                  {["not_booked", "booking_pending", "booked"].includes(shipment.status) ? (
                    <AdminActionButton
                      endpoint={`/api/v1/admin/shipments/${shipment.publicId}/book`}
                      label="Book"
                      ariaLabel={`Record courier booking for order ${shipment.order.orderNumber}`}
                      fields={[{ name: "trackingNumber", label: "Tracking number" }]}
                    />
                  ) : null}
                  {shipment.handedOverAt === null ? (
                    <AdminActionButton
                      endpoint={`/api/v1/admin/shipments/${shipment.publicId}/handover`}
                      label="Handover"
                      ariaLabel={`Hand order ${shipment.order.orderNumber} over to the courier`}
                      confirmText="Confirm courier handover and consume stock?"
                    />
                  ) : null}
                  {["picked_up", "in_transit", "out_for_delivery", "delivery_failed"].includes(shipment.status) ? (
                    <AdminActionButton
                      endpoint={`/api/v1/admin/shipments/${shipment.publicId}/delivery-attempts`}
                      label="Delivered"
                      ariaLabel={`Mark order ${shipment.order.orderNumber} delivered`}
                      body={{ outcome: "delivered" }}
                      confirmText="Confirm the order was delivered?"
                    />
                  ) : null}
                </td>
              </tr>
            ))}
            {!shipments.length ? (
              <tr><td colSpan={7} className="py-10 text-center text-[var(--muted)]">No shipments yet.</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <h2 className="mt-10 text-2xl">COD settlements</h2>
      <div className="mt-3 overflow-x-auto card">
        <table className="table">
          <thead><tr><th>Order</th><th>Courier</th><th>Expected</th><th>Received</th><th>Status</th><th>Reconcile</th></tr></thead>
          <tbody>
            {settlements.map((settlement) => (
              <tr key={settlement.publicId}>
                <td>{settlement.shipment.order.orderNumber}</td>
                <td>{settlement.courier.name}</td>
                <td>{formatPaisa(settlement.expectedAmountPaisa)}</td>
                <td>{settlement.receivedAmountPaisa ? formatPaisa(settlement.receivedAmountPaisa) : "—"}</td>
                <td><span className="badge">{settlement.status}</span></td>
                <td>
                  {settlement.status !== "reconciled" ? (
                    <AdminActionButton
                      endpoint={`/api/v1/admin/cod-settlements/${settlement.publicId}/reconcile`}
                      label="Reconcile"
                      ariaLabel={`Reconcile COD settlement for order ${settlement.shipment.order.orderNumber}`}
                      fields={[
                        { name: "receivedAmountPaisa", label: "Received (paisa)", type: "number", required: true, defaultValue: Number(settlement.expectedAmountPaisa) },
                        { name: "courierReference", label: "Courier remittance reference", required: true },
                        { name: "note", label: "Note" }
                      ]}
                    />
                  ) : null}
                </td>
              </tr>
            ))}
            {!settlements.length ? (
              <tr><td colSpan={6} className="py-8 text-center text-[var(--muted)]">No COD settlements.</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
