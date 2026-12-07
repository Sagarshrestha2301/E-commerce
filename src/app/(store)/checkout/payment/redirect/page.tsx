import Link from "next/link";
import { redirect } from "next/navigation";
import { ProviderCheckoutForm } from "@/components/store/ProviderCheckoutForm";
import { getAuth } from "@/lib/auth";
import { getProviderCheckoutForm } from "@/server/services/payments";

export const dynamic = "force-dynamic";

export default async function ProviderRedirectPage({
  searchParams
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const auth = await getAuth();
  const { ref } = await searchParams;
  if (!auth) redirect(`/login?next=/checkout/payment/redirect?ref=${ref ?? ""}`);
  if (!ref) redirect("/cart");

  let checkout;
  try {
    checkout = await getProviderCheckoutForm(auth.userId, ref);
  } catch {
    redirect("/account/orders");
  }

  return (
    <div className="shell max-w-xl py-16">
      <p className="eyebrow">Secure payment</p>
      <h1 className="page-title mt-3">Redirecting to {checkout.provider}</h1>
      <div className="mt-8 card p-6">
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-[var(--muted)]">Order</dt>
            <dd>{checkout.orderNumber}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-[var(--muted)]">Amount</dt>
            <dd>NPR {(checkout.amountPaisa / 100).toFixed(2)}</dd>
          </div>
        </dl>
        <div className="mt-6 border-t border-[var(--line)] pt-6">
          <ProviderCheckoutForm action={checkout.action} fields={checkout.fields} />
          <p className="mt-3 text-center text-[10px] leading-5 text-[var(--muted)]">
            Your payment is confirmed by the provider on our server. Closing this page before
            paying leaves the order unpaid.
          </p>
        </div>
        <Link
          href={`/account/orders`}
          className="mt-4 block text-center text-[11px] underline"
        >
          Pay later from your orders
        </Link>
      </div>
    </div>
  );
}
