import { handle, ok, getPagination, pageMeta } from "@/lib/api";
import { listPublishedReviewsForSlug, reviewDto } from "@/server/services/catalog";

export async function GET(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  return handle(async () => {
    const { slug } = await context.params;
    const url = new URL(req.url);
    const { page, limit } = getPagination(url.searchParams);
    const result = await listPublishedReviewsForSlug(slug, page, limit);
    return ok(result.reviews.map(reviewDto), {
      meta: pageMeta(page, limit, result.total)
    });
  });
}
