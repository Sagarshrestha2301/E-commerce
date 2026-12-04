import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-page";
import { listReturnsForAdmin } from "@/server/services/returns";

export const dynamic = "force-dynamic";

export default async function AdminReturnsPage() {
  await requireAdminPage("returns.read");
  const requests = await listReturnsForAdmin();

  return (
    <div>
      <p className="eyebrow">After-sales</p>
      <h1 className="mt-2 text-3xl">Returns &amp; exchanges</h1>
      <div className="mt-6 overflow-x-auto card">
        <table className="table">
          <thead><tr><th>Order</th><th>Type</th><th>Items</th><th>Requested</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {requests.map((request) => (
              <tr key={request.id}>
                <td>{request.orderNumber}</td>
                <td>{request.type === "size_exchange" ? "Size exchange" : "Return"}</td>
                <td>{request.items.reduce((sum, item) => sum + item.quantity, 0)}</td>
                <td>{new Date(request.requestedAt).toLocaleDateString("en-NP", { dateStyle: "medium" })}</td>
                <td><span className="badge">{request.status.replace(/_/g, " ")}</span></td>
                <td>
                  <Link
                    href={`/admin/returns/${request.id}`}
                    className="inline-flex min-h-11 items-center text-[10px] underline"
                  >
                    Open<span className="sr-only"> request for order {request.orderNumber}</span>
                  </Link>
                </td>
              </tr>
            ))}
            {!requests.length ? (
              <tr><td colSpan={6} className="py-10 text-center text-[var(--muted)]">No return requests.</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
