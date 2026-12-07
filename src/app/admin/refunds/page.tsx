import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-page";
import { listRefundsForAdmin } from "@/server/services/payments";
import { AdminActionButton } from "@/components/admin/AdminActionButton";
import { formatPaisa } from "@/lib/money";

export const dynamic = "force-dynamic";

const PROVIDER_LABELS: Record<string, string> = {
  esewa: "eSewa",
  khalti: "Khalti",
  cod: "Cash on Delivery"
};

export default async function AdminRefundsPage() {
  await requireAdminPage("payments.read");
  const refunds = await listRefundsForAdmin();

  return (
    <div>
      <p className="eyebrow">Finance</p>
      <h1 className="mt-2 text-3xl">Refunds</h1>
      <p className="mt-1 text-[11px] text-[var(--muted)]">
        A refund is never shown as completed until the provider or bank confirms it. A failed
        provider refund can be retried here; the provider&apos;s error is kept below.
      </p>
      <div className="mt-6 overflow-x-auto card">
        <table className="table">
          <thead>
            <tr>
              <th>Order</th>
              <th>Amount</th>
              <th>Method</th>
              <th>Reason</th>
              <th>Status</th>
              <th>Provider refund</th>
              <th>Bank reference</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {refunds.map((refund) => {
              const provider =
                PROVIDER_LABELS[refund.payment.method] ?? refund.payment.method;
              const refundable = ["pending", "processing"].includes(refund.status);
              const retryable = refund.status === "failed";
              return (
                <tr key={refund.publicId}>
                  <td>
                    <Link
                      href={`/admin/orders/${refund.payment.order.publicId}`}
                      className="underline"
                    >
                      {refund.payment.order.orderNumber}
                    </Link>
                  </td>
                  <td>{formatPaisa(refund.amountPaisa)}</td>
                  <td className="text-[11px]">
                    <span className="block">{refund.method.replace(/_/g, " ")}</span>
                    <span className="text-[var(--muted)]">{provider}</span>
                  </td>
                  <td className="max-w-52 text-[11px]">{refund.reason ?? "—"}</td>
                  <td>
                    <span className="badge">{refund.status}</span>
                    {retryable && refund.failureMessage ? (
                      <span className="mt-1 block max-w-52 text-[10px] text-[var(--danger)]">
                        {refund.failureMessage}
                      </span>
                    ) : null}
                  </td>
                  <td className="text-[10px]">
                    {refund.providerRefundId ?? (
                      <span className="text-[var(--muted)]">
                        {refund.method === "original_payment" ? "Not sent" : "Manual"}
                      </span>
                    )}
                  </td>
                  <td className="text-[10px]">{refund.bankReference ?? "—"}</td>
                  <td className="space-y-1">
                    {refundable ? (
                      <AdminActionButton
                        endpoint={`/api/v1/admin/refunds/${refund.publicId}/complete`}
                        label="Mark completed"
                        variant="primary"
                        confirmText="Only complete this after the money has actually been sent."
                        fields={[
                          {
                            name: "bankReference",
                            label: "Bank / provider reference",
                            required: true
                          }
                        ]}
                        ariaLabel={`Mark refund for ${refund.payment.order.orderNumber} completed`}
                      />
                    ) : null}
                    {retryable ? (
                      <AdminActionButton
                        endpoint={`/api/v1/admin/refunds/${refund.publicId}/complete`}
                        label="Retry provider refund"
                        variant="outline"
                        confirmText="Send this refund to the payment provider again?"
                        ariaLabel={`Retry provider refund for ${refund.payment.order.orderNumber}`}
                      />
                    ) : null}
                  </td>
                </tr>
              );
            })}
            {!refunds.length ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-[var(--muted)]">
                  No refunds recorded.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
