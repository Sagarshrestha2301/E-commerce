import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-page";
import { listRefundsForAdmin } from "@/server/services/payments";
import { AdminActionButton } from "@/components/admin/AdminActionButton";
import { formatPaisa } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function AdminRefundsPage() {
  await requireAdminPage("payments.read");
  const refunds = await listRefundsForAdmin();

  return (
    <div>
      <p className="eyebrow">Finance</p>
      <h1 className="mt-2 text-3xl">Refunds</h1>
      <p className="mt-1 text-[11px] text-[var(--muted)]">
        A refund is never shown as completed until the provider or bank confirms it.
      </p>
      <div className="mt-6 overflow-x-auto card">
        <table className="table">
          <thead><tr><th>Order</th><th>Amount</th><th>Method</th><th>Reason</th><th>Status</th><th>Bank / provider reference</th><th></th></tr></thead>
          <tbody>
            {refunds.map((refund) => (
              <tr key={refund.publicId}>
                <td><Link href={`/admin/orders/${refund.payment.order.publicId}`} className="underline">{refund.payment.order.orderNumber}</Link></td>
                <td>{formatPaisa(refund.amountPaisa)}</td>
                <td>{refund.method.replace(/_/g, " ")}</td>
                <td className="max-w-52 text-[11px]">{refund.reason ?? "—"}</td>
                <td><span className="badge">{refund.status}</span></td>
                <td className="text-[10px]">{refund.bankReference ?? refund.providerRefundId ?? "—"}</td>
                <td>
                  {["pending", "processing"].includes(refund.status) ? (
                    <AdminActionButton
                      endpoint={`/api/v1/admin/refunds/${refund.publicId}/complete`}
                      label="Mark completed"
                      variant="primary"
                      confirmText="Only complete this after the money has actually been sent."
                      fields={[{ name: "bankReference", label: "Bank / provider reference", required: true }]}
                    />
                  ) : null}
                </td>
              </tr>
            ))}
            {!refunds.length ? (
              <tr><td colSpan={7} className="py-10 text-center text-[var(--muted)]">No refunds recorded.</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
