import { handle, ok, assertSameOrigin } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { deactivateCoupon } from "@/server/services/admin";

export async function POST(
  req: Request,
  context: { params: Promise<{ couponId: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requirePermission("promotions.manage");
    const { couponId } = await context.params;
    return ok(await deactivateCoupon(auth.userId, couponId));
  });
}
