import { requireAdminPage } from "@/lib/admin-page";
import { listReviewsForAdmin } from "@/server/services/engagement";
import { AdminActionButton } from "@/components/admin/AdminActionButton";

export const dynamic = "force-dynamic";

export default async function AdminReviewsPage({
  searchParams
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireAdminPage("reviews.manage");
  const { status } = await searchParams;
  const reviews = await listReviewsForAdmin(status);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Content</p>
          <h1 className="mt-2 text-3xl">Reviews</h1>
          <p className="mt-1 text-[11px] text-[var(--muted)]">Reviews are submitted only by verified purchasers.</p>
        </div>
        <form method="get" className="flex gap-2">
          <select name="status" defaultValue={status ?? ""} className="select !w-auto">
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="published">Published</option>
            <option value="rejected">Rejected</option>
            <option value="hidden">Hidden</option>
          </select>
          <button type="submit" className="btn btn-outline">Filter</button>
        </form>
      </div>

      <div className="mt-6 space-y-3">
        {reviews.map((review) => (
          <article key={review.publicId} className="card p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm">
                  <span aria-hidden="true">{"★".repeat(review.rating)}</span>
                  <span aria-hidden="true" className="text-[var(--line)]">
                    {"★".repeat(5 - review.rating)}
                  </span>{" "}
                  <span className="sr-only">Rated {review.rating} out of 5. </span>
                  {review.title ?? ""}
                </p>
                <p className="mt-1 text-[11px] text-[var(--muted)]">
                  {review.product.name} · {review.user.displayName ?? review.user.phone}
                </p>
                {review.body ? <p className="mt-2 text-[12px] text-[var(--muted)]">{review.body}</p> : null}
              </div>
              <div className="flex items-center gap-2">
                <span className="badge">{review.status}</span>
                {review.status !== "published" ? (
                  <AdminActionButton
                    endpoint={`/api/v1/admin/reviews/${review.publicId}/publish`}
                    label="Publish"
                    ariaLabel={`Publish the review of ${review.product.name} by ${review.user.displayName ?? review.user.phone}`}
                    variant="primary"
                  />
                ) : null}
                {review.status !== "rejected" ? (
                  <AdminActionButton
                    endpoint={`/api/v1/admin/reviews/${review.publicId}/reject`}
                    label="Reject"
                    ariaLabel={`Reject the review of ${review.product.name} by ${review.user.displayName ?? review.user.phone}`}
                    variant="danger"
                  />
                ) : null}
              </div>
            </div>
          </article>
        ))}
        {!reviews.length ? (
          <p className="border border-dashed border-[var(--line)] p-10 text-center text-[var(--muted)]">No reviews in this queue.</p>
        ) : null}
      </div>
    </div>
  );
}
