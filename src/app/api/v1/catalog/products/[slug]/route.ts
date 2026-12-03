import { handle, ok } from "@/lib/api";
import { getProductBySlug, listPublishedReviews, reviewDto } from "@/server/services/catalog";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  return handle(async () => {
    const { slug } = await context.params;
    const product = await getProductBySlug(slug);
    const reviews = await listPublishedReviews(product.id);
    return ok({ ...product, reviews: reviews.map(reviewDto) });
  });
}
