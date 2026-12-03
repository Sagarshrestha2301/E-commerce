import { handle, created, assertSameOrigin } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { reviewSchema } from "@/lib/validation";
import { submitReview } from "@/server/services/engagement";

export async function POST(req: Request) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requireUser();
    const input = reviewSchema.parse(await req.json());
    return created(await submitReview(auth.userId, input));
  });
}
