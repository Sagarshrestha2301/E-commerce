import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-page";
import { listPaymentsForAdmin } from "@/server/services/payments";
import { AdminActionButton } from "@/components/admin/AdminActionButton";
import { formatPaisa } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function AdminPaymentsPage({
  searchParams
}: {
  searchParams: Promise<{ q?: string; status?: string; method?: string }>;
}) {
  await requireAdminPage("payments.read");
  const { q, status, method } = await searchParams;
  const payments = await listPaymentsForAdmin({ q, status, method });

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Finance</p>
          <h1 className="mt-2 text-3xl">Payments</h1>
          <p className="mt-1 text-[11px] text-[var(--muted)]">
            Captured value is distinct from placed order value. Refund completion is authoritative.
          </p>
        </div>
        <form method="get" className="flex flex-wrap gap-2">
          <input
            name="q"
            defaultValue={q ?? ""}
            placeholder="Order or provider ref"
            aria-label="Search payments by order number or provider reference"
            className="input !w-48"
          />
          <select
            name="method"
            defaultValue={method ?? ""}
            className="select !w-auto"
            aria-label="Filter by payment method"
          >
            <option value="">All methods</option>
            <option value="cod">COD</option>
            <option value="esewa">eSewa</option>
            <option value="khalti">Khalti</option>
          </select>
          <select
            name="status"
            defaultValue={status ?? ""}
            className="select !w-auto"
            aria-label="Filter by payment status"
          >
            <option value="">All statuses</option>
            {["pending", "paid", "failed", "partially_refunded", "refunded", "cancelled"].map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
          <button type="submit" className="btn btn-outline">Filter</button>
        </form>
      </div>

      <div className="mt-6 overflow-x-auto card">
        <table className="table">
          <thead><tr><th>Order</th><th>Customer</th><th>Method</th><th>Amount</th><th>Status</th><th>Provider ref</th><th>Refund</th></tr></thead>
          <tbody>
            {payments.map((payment) => (
              <tr key={payment.publicId}>
                <td><Link href={`/admin/orders/${payment.order.publicId}`} className="underline">{payment.order.orderNumber}</Link></td>
                <td>{payment.order.user.displayName ?? payment.order.user.phone}</td>
                <td className="uppercase">{payment.method}</td>
                <td>{formatPaisa(payment.amountPaisa)}</td>
                <td><span className="badge">{payment.status.replace(/_/g, " ")}</span></td>
                <td className="max-w-40 truncate text-[10px]" title={payment.providerReference ?? undefined}>
                  {payment.providerReference ?? "—"}
                </td>
                <td>
                  {["paid", "partially_refunded"].includes(payment.status) ? (
                    <AdminActionButton
                      endpoint={`/api/v1/admin/payments/${payment.publicId}/refunds`}
                      label="Refund"
                      ariaLabel={`Refund payment for order ${payment.order.orderNumber}`}
                      variant="danger"
                      idempotent
                      fields={[
                        { name: "amountPaisa", label: "Amount (paisa)", type: "number", required: true },
                        { name: "reason", label: "Reason", required: true },
                        {
                          name: "method",
                          label: "Refund method",
                          type: "select",
                          options: [
                            { value: "original_payment", label: "Original payment" },
                            { value: "bank_transfer", label: "Bank transfer" },
                            { value: "manual", label: "Manual" }
                          ]
                        },
                        { name: "bankReference", label: "Bank reference (COD)" }
                      ]}
                    />
                  ) : (
                    <span className="text-[10px] text-[var(--muted)]">—</span>
                  )}
                </td>
              </tr>
            ))}
            {!payments.length ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-[var(--muted)]">
                  No payments match these filters.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
