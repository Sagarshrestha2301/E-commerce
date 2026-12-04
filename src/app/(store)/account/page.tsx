import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getProfile } from "@/server/services/users";
import { listOrdersForCustomer } from "@/server/services/orders";

export const dynamic = "force-dynamic";

export default async function AccountOverviewPage() {
  const auth = await requireUser();
  const [profile, orders] = await Promise.all([
    getProfile(auth.userId),
    listOrdersForCustomer(auth.userId, 1, 3)
  ]);

  const stats = [
    ["Orders placed", profile.orderCount, "/account/orders", "Order history"],
    ["Saved addresses", profile.addressCount, "/account/addresses", "Manage addresses"],
    ["Unread updates", profile.unreadNotifications, "/account/notifications", "View updates"]
  ] as const;

  return (
    <div>
      <p className="eyebrow">Account</p>
      <h1 className="page-title mt-3">
        Hello{profile.displayName ? `, ${profile.displayName.split(" ")[0]}` : ""}.
      </h1>

      <dl className="mt-9 divide-y divide-line border-y border-line sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {stats.map(([label, value, href, linkLabel], index) => (
          <div key={label} className={`py-5 sm:px-4 ${index === 0 ? "sm:pl-0" : ""}`}>
            <dt className="text-[11px] leading-4 text-[var(--muted)]">{label}</dt>
            <dd className="mt-2 font-display text-[2rem] leading-none tabular-nums">{value}</dd>
            <dd className="mt-1">
              <Link href={href} className="link-underline tap text-[12px]">
                {linkLabel}
              </Link>
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-11 flex items-baseline justify-between border-b border-line pb-3">
        <h2 className="text-xl">Recent orders</h2>
        <Link href="/account/orders" className="link-underline tap text-[12px]">
          All orders
        </Link>
      </div>

      {orders.orders.length ? (
        <div className="divide-y divide-line">
          {orders.orders.map((order) => (
            <Link
              key={order.id}
              href={`/account/orders/${order.id}`}
              className="group flex items-center justify-between gap-4 py-4 text-[13.5px]"
            >
              <div>
                <p className="group-hover:text-accent">{order.orderNumber}</p>
                <p className="mt-0.5 text-[11.5px] text-[var(--muted)]">
                  {new Date(order.placedAt).toLocaleDateString("en-NP", { dateStyle: "medium" })}
                  {" · "}
                  {order.items.length} {order.items.length === 1 ? "piece" : "pieces"}
                </p>
              </div>
              <div className="text-right">
                <p className="tabular-nums">{order.totals.grandTotal}</p>
                <p className="mt-0.5 text-[11.5px] text-[var(--muted)]">{order.customerStatus}</p>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="border-b border-line py-10 text-center">
          <p className="text-[13.5px] text-[var(--muted)]">
            No orders yet.{" "}
            <Link href="/shop" className="link-underline text-ink">Start with the collection.</Link>
          </p>
        </div>
      )}

      <div className="mt-10 grid gap-3 border-t border-line pt-6 text-[12.5px] sm:grid-cols-3">
        <Link href="/policies/returns-exchanges" className="link-underline tap w-fit">
          Returns &amp; exchanges
        </Link>
        <Link href="/policies/shipping" className="link-underline tap w-fit">
          Shipping information
        </Link>
        <Link href="/complaint" className="link-underline tap w-fit">
          Raise a complaint
        </Link>
      </div>
    </div>
  );
}
