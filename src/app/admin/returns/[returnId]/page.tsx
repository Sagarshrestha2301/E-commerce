import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-page";
import { getReturnForAdmin } from "@/server/services/returns";
import { AdminActionButton } from "@/components/admin/AdminActionButton";
import { InspectionForm } from "@/components/admin/InspectionForm";
import { formatPaisa } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function AdminReturnDetailPage({
  params
}: {
  params: Promise<{ returnId: string }>;
}) {
  await requireAdminPage("returns.read");
  const { returnId } = await params;
  const request = await getReturnForAdmin(returnId);
  const payment = request.order.payments[0];

  return (
    <div>
      <Link
        href="/admin/returns"
        className="inline-flex min-h-11 items-center text-[10px] uppercase tracking-[0.12em] text-[var(--muted)] underline"
      >
        ← All returns
      </Link>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl">
            {request.requestType === "size_exchange" ? "Size exchange" : "Return"} · {request.order.orderNumber}
          </h1>
          <p className="mt-1 text-[11px] text-[var(--muted)]">
            {request.order.user.displayName ?? request.order.user.phone} · requested{" "}
            {request.requestedAt.toLocaleDateString("en-NP", { dateStyle: "medium" })}
          </p>
        </div>
        <span className="badge">{request.status.replace(/_/g, " ")}</span>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {["requested", "under_review"].includes(request.status) ? (
          <>
            <AdminActionButton
              endpoint={`/api/v1/admin/returns/${request.publicId}/approve`}
              label="Approve"
              ariaLabel={`Approve the request for order ${request.order.orderNumber}`}
              variant="primary"
            />
            <AdminActionButton
              endpoint={`/api/v1/admin/returns/${request.publicId}/reject`}
              label="Reject"
              ariaLabel={`Reject the request for order ${request.order.orderNumber}`}
              variant="danger"
              fields={[{ name: "adminNote", label: "Reason for rejection", type: "textarea", required: true }]}
            />
          </>
        ) : null}
        {request.status === "approved" ? (
          <AdminActionButton
            endpoint={`/api/v1/admin/returns/${request.publicId}/receive`}
            label="Mark items received"
            ariaLabel={`Mark the returned items for order ${request.order.orderNumber} received`}
          />
        ) : null}
        {request.status === "exchange_processing" ? (
          <AdminActionButton
            endpoint={`/api/v1/admin/returns/${request.publicId}/create-exchange`}
            label="Create replacement order"
            ariaLabel={`Create the replacement order for order ${request.order.orderNumber}`}
            variant="primary"
            confirmText="Reserve replacement stock and create the linked replacement order?"
          />
        ) : null}
        {request.status === "refund_processing" && payment ? (
          <AdminActionButton
            endpoint={`/api/v1/admin/returns/${request.publicId}/create-refund`}
            label="Create refund"
            ariaLabel={`Create a refund for order ${request.order.orderNumber}`}
            idempotent
            fields={[
              { name: "amountPaisa", label: "Amount (paisa)", type: "number", required: true },
              { name: "reason", label: "Reason", required: true },
              { name: "bankReference", label: "Bank reference (COD)" }
            ]}
          />
        ) : null}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-6">
          <section className="card p-5">
            <h2 className="text-lg">Requested items</h2>
            <div className="overflow-x-auto">
              <table className="table mt-2">
                <thead>
                  <tr>
                    <th scope="col">Product</th>
                    <th scope="col">Qty</th>
                    <th scope="col">Resolution</th>
                    <th scope="col">Inspection</th>
                    <th scope="col">Restock</th>
                  </tr>
                </thead>
                <tbody>
                  {request.items.map((item) => (
                    <tr key={item.id.toString()}>
                      <td>
                        {item.orderItem.productName}
                        <div className="text-[10px] text-[var(--muted)]">{item.orderItem.sku}</div>
                      </td>
                      <td>{item.quantity}</td>
                      <td>{item.requestedResolution}</td>
                      <td>{item.inspectionResult ?? "pending"}</td>
                      <td>{item.restockQuantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4">
              <p className="text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">Customer reason</p>
              <p className="mt-1 text-sm">{request.customerReason}</p>
            </div>
          </section>

          {request.status === "received" ? (
            <InspectionForm
              returnId={request.publicId}
              items={request.items.map((item) => ({
                id: Number(item.id),
                productName: item.orderItem.productName,
                quantity: item.quantity,
                restockQuantity: item.restockQuantity
              }))}
            />
          ) : null}
        </div>

        <aside className="space-y-4">
          <div className="card p-4 text-sm">
            <h3 className="text-[10px] uppercase tracking-[0.14em] text-[var(--muted)]">Payment</h3>
            <p className="mt-2 uppercase">{payment ? `${payment.method} · ${payment.status}` : "No payment"}</p>
            {payment ? <p className="mt-1 text-[11px] text-[var(--muted)]">{formatPaisa(payment.amountPaisa)}</p> : null}
            <p className="mt-3 text-[11px] text-[var(--muted)]">
              Refund totals cannot exceed the captured amount.
            </p>
          </div>
          <div className="card p-4 text-sm">
            <h3 className="text-[10px] uppercase tracking-[0.14em] text-[var(--muted)]">Refunds</h3>
            {request.refunds.length ? (
              request.refunds.map((refund) => (
                <p key={refund.publicId} className="mt-1 text-[11px]">
                  {formatPaisa(refund.amountPaisa)} · {refund.status}
                </p>
              ))
            ) : (
              <p className="mt-1 text-[11px] text-[var(--muted)]">None yet.</p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
