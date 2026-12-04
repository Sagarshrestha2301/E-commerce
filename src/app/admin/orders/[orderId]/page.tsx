import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-page";
import { findOrderForAdmin, orderDto } from "@/server/services/orders";
import { listCouriers } from "@/server/services/shipments";
import { AdminActionButton } from "@/components/admin/AdminActionButton";

export const dynamic = "force-dynamic";

export default async function AdminOrderDetailPage({
  params
}: {
  params: Promise<{ orderId: string }>;
}) {
  await requireAdminPage("orders.read");
  const { orderId } = await params;
  const order = orderDto(await findOrderForAdmin(orderId), { admin: true });
  const couriers = await listCouriers();
  const payment = order.payment;
  const shipment = order.shipment;

  return (
    <div>
      <Link
        href="/admin/orders"
        className="inline-flex min-h-11 items-center text-[10px] uppercase tracking-[0.12em] text-[var(--muted)] underline"
      >
        ← All orders
      </Link>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl">{order.orderNumber}</h1>
          <p className="mt-1 text-[11px] text-[var(--muted)]">
            Placed {new Date(order.placedAt).toLocaleString("en-NP", { dateStyle: "medium", timeStyle: "short" })} ·{" "}
            {order.customer?.displayName ?? "Customer"} · {order.customer?.phone}
          </p>
        </div>
        <span className="badge">{order.status.replace(/_/g, " ")}</span>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <Link href={`/admin/orders/${order.id}/invoice`} className="btn btn-outline">
          Invoice
        </Link>
        <Link href={`/admin/orders/${order.id}/packing-slip`} className="btn btn-outline">
          Packing slip
        </Link>
        {order.status === "pending" ? (
          <AdminActionButton
            endpoint={`/api/v1/admin/orders/${order.id}/confirm`}
            label="Confirm order"
            ariaLabel={`Confirm order ${order.orderNumber}`}
          />
        ) : null}
        {order.status === "confirmed" ? (
          <AdminActionButton
            endpoint={`/api/v1/admin/orders/${order.id}/start-processing`}
            label="Start processing"
            ariaLabel={`Start processing order ${order.orderNumber}`}
          />
        ) : null}
        {order.status === "processing" ? (
          <AdminActionButton
            endpoint={`/api/v1/admin/orders/${order.id}/mark-packed`}
            label="Mark packed"
            ariaLabel={`Mark order ${order.orderNumber} packed`}
          />
        ) : null}
        {order.status === "packed" ? (
          <AdminActionButton
            endpoint={`/api/v1/admin/orders/${order.id}/ready-for-dispatch`}
            label="Ready for dispatch"
            ariaLabel={`Mark order ${order.orderNumber} ready for dispatch`}
          />
        ) : null}
        {!["cancelled", "delivered", "completed", "returned"].includes(order.status) ? (
          <AdminActionButton
            endpoint={`/api/v1/admin/orders/${order.id}/cancel`}
            label="Cancel order"
            ariaLabel={`Cancel order ${order.orderNumber}`}
            variant="danger"
            fields={[{ name: "reason", label: "Cancellation reason", type: "textarea", required: true }]}
            confirmText="Cancel this order and release its stock?"
          />
        ) : null}
        {["confirmed", "processing", "packed", "ready_for_dispatch"].includes(order.status) && !shipment ? (
          <AdminActionButton
            endpoint={`/api/v1/admin/orders/${order.id}/shipments`}
            label="Assign courier"
            variant="primary"
            fields={[
              {
                name: "courierId",
                label: "Courier",
                type: "select",
                required: true,
                options: couriers.map((courier) => ({ value: courier.publicId, label: courier.name }))
              },
              { name: "shippingFeePaisa", label: "Shipping fee (paisa)", type: "number", defaultValue: 0 },
              { name: "trackingNumber", label: "Tracking number (optional)" }
            ]}
          />
        ) : null}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <section className="card p-5">
            <h2 className="text-lg">Items</h2>
            <div className="overflow-x-auto">
              <table className="table mt-2">
                <thead>
                  <tr>
                    <th scope="col">Product</th>
                    <th scope="col">Options</th>
                    <th scope="col">Qty</th>
                    <th scope="col">Unit</th>
                    <th scope="col">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        {item.productName}
                        <br />
                        <span className="text-[10px] text-[var(--muted)]">{item.sku}</span>
                      </td>
                      <td>{[item.size, item.color].filter(Boolean).join(" / ") || "—"}</td>
                      <td>{item.quantity}</td>
                      <td>{item.unitPrice}</td>
                      <td>{item.lineTotal}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card p-5">
            <h2 className="text-lg">History</h2>
            <ol className="mt-3 space-y-2 text-[12px]">
              {order.history.map((entry, index) => (
                <li key={index}>
                  <span className="text-[var(--muted)]">
                    {new Date(entry.at).toLocaleString("en-NP", { dateStyle: "medium", timeStyle: "short" })}
                  </span>{" "}
                  · {entry.to.replace(/_/g, " ")} {entry.reason ? `— ${entry.reason}` : ""}{" "}
                  <span className="uppercase text-[9px] text-[var(--muted)]">({entry.source})</span>
                </li>
              ))}
            </ol>
          </section>

          {shipment ? (
            <section className="card p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-lg">Shipment</h2>
                <span className="badge">{shipment.status.replace(/_/g, " ")}</span>
              </div>
              <p className="mt-2 text-sm">{shipment.courier}</p>
              <p className="text-[11px] text-[var(--muted)]">
                {shipment.trackingNumber ?? "No tracking number"} · {shipment.events.length} events
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {["not_booked", "booking_pending"].includes(shipment.status) ? (
                  <AdminActionButton
                    endpoint={`/api/v1/admin/shipments/${shipment.id}/book`}
                    label="Record booking"
                    ariaLabel={`Record courier booking for order ${order.orderNumber}`}
                    fields={[{ name: "trackingNumber", label: "Tracking number" }]}
                  />
                ) : null}
                {!["delivered", "cancelled", "returned_to_merchant"].includes(shipment.status) ? (
                  <AdminActionButton
                    endpoint={`/api/v1/admin/shipments/${shipment.id}/handover`}
                    label="Handover to courier"
                    ariaLabel={`Hand order ${order.orderNumber} over to the courier`}
                    variant="primary"
                    confirmText="Consume reserved stock and mark the order shipped?"
                  />
                ) : null}
                {["shipped", "picked_up", "in_transit", "out_for_delivery"].includes(order.status) ||
                ["picked_up", "in_transit", "out_for_delivery", "delivery_failed"].includes(shipment.status) ? (
                  <>
                    <AdminActionButton
                      endpoint={`/api/v1/admin/shipments/${shipment.id}/delivery-attempts`}
                      label="Mark delivered"
                      ariaLabel={`Mark order ${order.orderNumber} delivered`}
                      body={{ outcome: "delivered" }}
                      confirmText="Confirm delivery and collect any COD payment?"
                    />
                    <AdminActionButton
                      endpoint={`/api/v1/admin/shipments/${shipment.id}/delivery-attempts`}
                      label="Failed attempt"
                      ariaLabel={`Record a failed delivery attempt for order ${order.orderNumber}`}
                      fields={[{ name: "failureReason", label: "Failure reason", type: "textarea", required: true }]}
                      body={{ outcome: "failed" }}
                      variant="danger"
                    />
                  </>
                ) : null}
              </div>
            </section>
          ) : null}
        </div>

        <aside className="space-y-4">
          <div className="card p-4 text-sm">
            <h3 className="text-[10px] uppercase tracking-[0.14em] text-[var(--muted)]">Payment</h3>
            <p className="mt-2 uppercase">
              {payment ? `${payment.method} · ${payment.status.replace(/_/g, " ")}` : "—"}
            </p>
            {payment ? (
              <p className="mt-1 text-[11px] text-[var(--muted)]">
                Captured: {payment.amount} · Refunded: NPR {(payment.refundedPaisa / 100).toLocaleString("en-NP", { minimumFractionDigits: 2 })}
              </p>
            ) : null}
            <dl className="mt-3 space-y-1 text-[12px]">
              <div className="flex justify-between"><dt className="text-[var(--muted)]">Subtotal</dt><dd>{order.totals.subtotal}</dd></div>
              <div className="flex justify-between"><dt className="text-[var(--muted)]">Discount</dt><dd>− {order.totals.discount}</dd></div>
              <div className="flex justify-between"><dt className="text-[var(--muted)]">Delivery</dt><dd>{order.totals.deliveryFee}</dd></div>
              <div className="flex justify-between border-t border-[var(--line)] pt-2"><dt>Total</dt><dd>{order.totals.grandTotal}</dd></div>
            </dl>
          </div>
          <div className="card p-4 text-sm">
            <h3 className="text-[10px] uppercase tracking-[0.14em] text-[var(--muted)]">Delivery address</h3>
            {order.address ? (
              <p className="mt-2 leading-6">
                {order.address.recipientName}<br />
                {order.address.phone}<br />
                {order.address.streetAddress}<br />
                {order.address.municipality}, {order.address.district}<br />
                {order.address.province} {order.address.wardNumber ? `· Ward ${order.address.wardNumber}` : ""}
              </p>
            ) : null}
            {order.address?.deliveryNotes ? (
              <p className="mt-2 text-[11px] text-[var(--muted)]">{order.address.deliveryNotes}</p>
            ) : null}
          </div>
          {payment ? (
            <Link href={`/admin/payments?q=${order.orderNumber}`} className="btn btn-outline w-full">
              Open payment record
            </Link>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
