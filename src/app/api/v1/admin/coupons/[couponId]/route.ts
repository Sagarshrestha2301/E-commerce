import { handle, ok, assertSameOrigin } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { couponUpdateSchema } from "@/lib/validation";
import { getCoupon, updateCoupon } from "@/server/services/admin";

export async function GET(
  _req: Request,
  context: { params: Promise<{ couponId: string }> }
) {
  return handle(async () => {
    await requirePermission("promotions.manage");
    const { couponId } = await context.params;
    return ok(await getCoupon(couponId));
  });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ couponId: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requirePermission("promotions.manage");
    const { couponId } = await context.params;
    const input = couponUpdateSchema.parse(await req.json());
    return ok(await updateCoupon(auth.userId, couponId, input));
  });
}
