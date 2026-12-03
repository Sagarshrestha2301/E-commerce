import { handle, ok, assertSameOrigin } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { moderateReview } from "@/server/services/engagement";
import { errors } from "@/lib/errors";

export async function POST(
  req: Request,
  context: { params: Promise<{ reviewId: string; action: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requirePermission("reviews.manage");
    const { reviewId, action } = await context.params;
    if (!["publish", "reject", "hide"].includes(action)) {
      throw errors.notFound("Unknown review action");
    }
    const decision =
      action === "publish" ? "published" : action === "reject" ? "rejected" : "hidden";
    return ok(await moderateReview(auth.userId, reviewId, decision));
  });
}
