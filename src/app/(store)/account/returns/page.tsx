import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listOwnReturns } from "@/server/services/returns";

export const dynamic = "force-dynamic";

export default async function AccountReturnsPage() {
  const auth = await requireUser();
  const requests = await listOwnReturns(auth.userId);

  return (
    <div>
      <h1 className="page-title">Returns &amp; exchanges</h1>
      <p className="mt-2 max-w-lg text-sm text-[var(--muted)]">
        Request a return or exchange from a delivered order. Size exchanges are free within 3 days
        of delivery; statutory remedies are not limited by this policy.
      </p>
      {requests.length ? (
        <div className="mt-8 space-y-4">
          {requests.map((request) => (
            <div key={request.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm">
                    {request.type === "size_exchange" ? "Size exchange" : "Return for refund"} ·{" "}
                    <Link
                      href={`/account/orders/${request.orderId}`}
                      className="tap underline"
                      aria-label={`View order ${request.orderNumber}`}
                    >
                      {request.orderNumber}
                    </Link>
                  </p>
                  <p className="mt-1 text-[11px] text-[var(--muted)]">
                    Requested {new Date(request.requestedAt).toLocaleDateString("en-NP", { dateStyle: "medium" })}
                  </p>
                </div>
                <span className="badge">{request.status.replace(/_/g, " ")}</span>
              </div>
              <p className="mt-2 text-[12.5px] text-[var(--muted)]">{request.customerReason}</p>
              <ul className="mt-3 space-y-1 text-[11.5px] text-[var(--muted)]">
                {request.items.map((item) => (
                  <li key={item.id}>
                    {item.productName} × {item.quantity} · {item.resolution}
                    {item.inspectionResult ? ` · inspected: ${item.inspectionResult}` : ""}
                  </li>
                ))}
              </ul>
              {request.refunds.map((refund) => (
                <p key={refund.id} className="mt-2 text-[11.5px]">
                  Refund NPR {(refund.amountPaisa / 100).toLocaleString("en-NP", { minimumFractionDigits: 2 })} · {refund.status}
                </p>
              ))}
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-8 border border-dashed border-[var(--line)] p-10 text-center">
          <p>No return or exchange requests yet.</p>
          <p className="mt-2 text-sm text-[var(--muted)]">Open a delivered order to start a request.</p>
          <Link href="/account/orders" className="btn btn-outline mt-5">View orders</Link>
        </div>
      )}
    </div>
  );
}
