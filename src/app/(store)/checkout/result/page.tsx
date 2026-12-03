import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth";
import { findOrderForCustomer, orderDto } from "@/server/services/orders";

export const dynamic = "force-dynamic";

export default async function CheckoutResultPage({
  searchParams
}: {
  searchParams: Promise<{ order?: string }>;
}) {
  const auth = await getAuth();
  if (!auth) redirect("/login");
  const { order: orderId } = await searchParams;
  if (!orderId) redirect("/account/orders");

  let order;
  try {
    order = orderDto(await findOrderForCustomer(auth.userId, orderId));
  } catch {
    redirect("/account/orders");
  }

  const paid = order.payment?.status === "paid";
  return (
    <div className="shell max-w-xl py-16 text-center">
      <p className="eyebrow">{paid ? "Payment confirmed" : "Payment pending"}</p>
      <h1 className="page-title mt-3">
        {paid ? "Thank you for your order." : "We are checking your payment."}
      </h1>
      <p className="mt-4 text-sm leading-7 text-[var(--muted)]">
        Order <strong className="font-normal text-[var(--foreground)]">{order.orderNumber}</strong>{" "}
        is {order.customerStatus.toLowerCase()}.
        {paid
          ? " A confirmation has been added to your account."
          : " If you completed payment, refresh in a moment — the provider response is verified on our server."}
      </p>
      <div className="mt-8 flex justify-center gap-3">
        <Link href={`/account/orders/${order.id}`} className="btn">View order</Link>
        <Link href="/shop" className="btn btn-outline">Continue shopping</Link>
      </div>
    </div>
  );
}
