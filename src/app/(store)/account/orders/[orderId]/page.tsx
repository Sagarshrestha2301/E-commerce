import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { findOrderForCustomer, orderDto } from "@/server/services/orders";
import { OrderActions } from "@/components/store/OrderActions";
import { ReviewForm } from "@/components/store/ReviewForm";

export const dynamic = "force-dynamic";

export default async function OrderDetailPage({
  params
}: {
  params: Promise<{ orderId: string }>;
}) {
  const auth = await requireUser();
  const { orderId } = await params;
  const order = orderDto(await findOrderForCustomer(auth.userId, orderId));
  const isCodPending =
    order.payment?.method === "cod" && order.payment.status === "pending" && order.status === "pending";

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            href="/account/orders"
            className="tap text-[11px] uppercase tracking-[0.12em] text-[var(--muted)] underline"
          >
            ← All orders
          </Link>
          <h1 className="mt-2 text-3xl">
            <span className="sr-only">Order </span>
            {order.orderNumber}
          </h1>
          <p className="mt-1 text-[11px] text-[var(--muted)]">
            Placed {new Date(order.placedAt).toLocaleString("en-NP", { dateStyle: "medium", timeStyle: "short" })}
          </p>
        </div>
        <span className="badge">{order.customerStatus}</span>
      </div>

      <div className="mt-6">
        <OrderActions
          orderId={order.id}
          canCancel={order.canCancel}
          isCodPending={isCodPending}
          payment={order.payment ? { id: order.payment.id, method: order.payment.method, status: order.payment.status } : null}
          canReturn={order.canReturn}
        />
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_300px]">
        <div>
          <h2 className="text-xl">Items</h2>
          <div className="mt-3 divide-y divide-[var(--line)] border-y border-[var(--line)]">
            {order.items.map((item) => (
              <div key={item.id} className="py-4">
                <div className="flex justify-between gap-3 text-sm">
                  <div>
                    <p>{item.productName}</p>
                    <p className="mt-0.5 text-[11.5px] text-[var(--muted)]">
                      {[item.size, item.color].filter(Boolean).join(" · ")} · Qty {item.quantity} · SKU {item.sku}
                    </p>
                  </div>
                  <p className="shrink-0 tabular-nums">{item.lineTotal}</p>
                </div>
                {order.status === "delivered" || order.status === "completed" ? (
                  <ReviewForm orderItemId={item.id} productName={item.productName} />
                ) : null}
              </div>
            ))}
          </div>

          <h2 className="mt-10 text-xl">Order timeline</h2>
          <ol className="mt-4 space-y-4 border-l border-[var(--line)] pl-5">
            {order.history.map((entry, index) => (
              <li key={index} className="relative">
                <span className="absolute -left-[26px] top-1.5 h-2 w-2 rounded-full bg-[var(--accent)]" />
                <p className="text-sm">{entry.to.charAt(0).toUpperCase() + entry.to.slice(1).replace(/_/g, " ")}</p>
                <p className="text-[11px] text-[var(--muted)]">
                  {new Date(entry.at).toLocaleString("en-NP", { dateStyle: "medium", timeStyle: "short" })}
                  {entry.reason ? ` · ${entry.reason}` : ""}
                </p>
              </li>
            ))}
          </ol>

          {order.shipment ? (
            <div className="mt-8">
              <h2 className="text-xl">Shipment</h2>
              <p className="mt-2 text-sm">
                {order.shipment.courier} · {order.shipment.status.replace(/_/g, " ")}
                                  {order.shipment.trackingNumber ? ` · ${order.shipment.trackingNumber}` : ""}
              </p>
              {order.shipment.events.length ? (
                <ul className="mt-3 space-y-1 text-[11.5px] text-[var(--muted)]">
                  {order.shipment.events.map((event, index) => (
                    <li key={index}>
                      {new Date(event.occurredAt).toLocaleDateString("en-NP", { dateStyle: "medium" })} ·{" "}
                      {event.description ?? event.code}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          {order.returns.length ? (
            <div className="mt-8">
              <h2 className="text-xl">Returns &amp; exchanges</h2>
              <ul className="mt-2 space-y-1 text-sm">
                {order.returns.map((request) => (
                  <li key={request.id}>
                    {request.type === "size_exchange" ? "Size exchange" : "Return"} · {request.status.replace(/_/g, " ")}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <aside className="space-y-4">
          <div className="card p-4 text-sm">
            <h3 className="text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">Delivery address</h3>
            {order.address ? (
              <p className="mt-2 leading-6">
                {order.address.recipientName}<br />
                {order.address.streetAddress}<br />
                {order.address.municipality}, {order.address.district}<br />
                {order.address.province}
                {order.address.wardNumber ? ` · Ward ${order.address.wardNumber}` : ""}<br />
                {order.address.phone}
              </p>
            ) : (
              <p className="mt-2 text-[var(--muted)]">No address recorded</p>
            )}
          </div>
          <div className="card p-4 text-sm">
            <h3 className="text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">Payment</h3>
            <p className="mt-2">
              {order.payment ? `${order.payment.method.toUpperCase()} · ${order.payment.status.replace(/_/g, " ")}` : "—"}
            </p>
            <dl className="mt-3 space-y-1.5 text-[13px]">
              <div className="flex justify-between"><dt className="text-[var(--muted)]">Subtotal</dt><dd>{order.totals.subtotal}</dd></div>
              {order.totals.discountPaisa > 0 ? (
                <div className="flex justify-between"><dt className="text-[var(--muted)]">Discount</dt><dd>− {order.totals.discount}</dd></div>
              ) : null}
              <div className="flex justify-between"><dt className="text-[var(--muted)]">Delivery</dt><dd>{order.totals.deliveryFee}</dd></div>
              <div className="flex justify-between border-t border-[var(--line)] pt-2 text-base"><dt>Total</dt><dd>{order.totals.grandTotal}</dd></div>
            </dl>
            <p className="mt-1 text-[10px] text-[var(--muted)]">Includes applicable taxes.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
