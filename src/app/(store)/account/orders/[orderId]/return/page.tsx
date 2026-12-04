import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { findOrderForCustomer } from "@/server/services/orders";
import { ReturnRequestForm } from "@/components/store/ReturnRequestForm";

export const dynamic = "force-dynamic";

export default async function ReturnRequestPage({
  params
}: {
  params: Promise<{ orderId: string }>;
}) {
  const auth = await requireUser();
  const { orderId } = await params;
  const order = await findOrderForCustomer(auth.userId, orderId);

  return (
    <div>
      <Link
        href={`/account/orders/${orderId}`}
        className="tap text-[11px] uppercase tracking-[0.12em] text-[var(--muted)] underline"
      >
        ← Back to order
      </Link>
      <h1 className="mt-2 text-3xl">Return or exchange</h1>
      <p className="mt-2 max-w-xl text-sm text-[var(--muted)]">
        Order {order.orderNumber}. Voluntary size exchanges are available within 3 days of delivery.
        This does not limit any statutory remedy for defective or misdescribed goods.
      </p>
      <div className="mt-8">
        <ReturnRequestForm orderId={orderId} />
      </div>
    </div>
  );
}
