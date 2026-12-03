import { z } from "zod";
import { handle, ok, assertSameOrigin } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { updateOwnReview } from "@/server/services/engagement";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ reviewId: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requireUser();
    const { reviewId } = await context.params;
    const input = z
      .object({
        rating: z.coerce.number().int().min(1).max(5).optional(),
        title: z.string().trim().max(160).nullable().optional(),
        body: z.string().trim().max(2000).nullable().optional()
      })
      .parse(await req.json());
    return ok(await updateOwnReview(auth.userId, reviewId, input));
  });
}
