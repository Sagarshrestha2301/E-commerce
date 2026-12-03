import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listOrdersForCustomer } from "@/server/services/orders";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const auth = await requireUser();
  const { orders } = await listOrdersForCustomer(auth.userId, 1, 50);

  return (
    <div>
      <h1 className="page-title">Orders</h1>
      <p className="mt-2 text-sm text-[var(--muted)]">Track, cancel or request a return for your orders.</p>
      {orders.length ? (
        <div className="stagger mt-8 space-y-4">
          {orders.map((order) => (
            <div key={order.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <Link href={`/account/orders/${order.id}`} className="text-base">{order.orderNumber}</Link>
                  <p className="mt-1 text-[11px] text-[var(--muted)]">
                    Placed {new Date(order.placedAt).toLocaleDateString("en-NP", { dateStyle: "medium" })}
                  </p>
                </div>
                <div className="text-right">
                  <span className="badge">{order.customerStatus}</span>
                  <p className="mt-2 text-sm">{order.totals.grandTotal}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-[var(--muted)]">
                {order.items.map((item) => (
                  <span key={item.id}>{item.productName} × {item.quantity}</span>
                ))}
              </div>
              <div className="mt-4 flex gap-2">
                <Link href={`/account/orders/${order.id}`} className="btn btn-outline !px-4 !py-2 !text-[10px]">
                  View details
                </Link>
                {order.canCancel ? (
                  <span className="text-[10px] uppercase tracking-[0.1em] text-[var(--muted)] self-center">
                    Cancellation available
                  </span>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-8 border border-dashed border-[var(--line)] p-10 text-center">
          <p>No orders yet.</p>
          <Link href="/shop" className="btn mt-5">Explore the collection</Link>
        </div>
      )}
    </div>
  );
}
