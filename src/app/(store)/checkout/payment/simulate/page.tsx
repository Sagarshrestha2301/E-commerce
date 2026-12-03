import Link from "next/link";
import { redirect } from "next/navigation";
import { PaymentSimulator } from "@/components/store/PaymentSimulator";
import { getAuth } from "@/lib/auth";
import { getOwnAttempt } from "@/server/services/payments";

export const dynamic = "force-dynamic";

export default async function SimulatePaymentPage({
  searchParams
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const auth = await getAuth();
  const { ref } = await searchParams;
  if (!auth) redirect(`/login?next=/checkout/payment/simulate?ref=${ref ?? ""}`);
  if (!ref) redirect("/cart");

  let attempt;
  try {
    attempt = await getOwnAttempt(auth.userId, ref);
  } catch {
    redirect("/account/orders");
  }

  return (
    <div className="shell max-w-xl py-16">
      <p className="eyebrow">Sandbox payment</p>
      <h1 className="page-title mt-3">Complete your payment</h1>
      <div className="mt-8 card p-6">
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-[var(--muted)]">Order</dt>
            <dd>{attempt.orderNumber}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-[var(--muted)]">Provider</dt>
            <dd className="uppercase">{attempt.provider}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-[var(--muted)]">Amount</dt>
            <dd>{attempt.amount}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-[var(--muted)]">Current status</dt>
            <dd className="uppercase">{attempt.paymentStatus}</dd>
          </div>
        </dl>
        <div className="mt-6 border-t border-[var(--line)] pt-6">
          <PaymentSimulator reference={ref} />
        </div>
        <Link href={`/account/orders/${attempt.orderId}`} className="mt-4 block text-center text-[11px] underline">
          Return to order
        </Link>
      </div>
    </div>
  );
}
