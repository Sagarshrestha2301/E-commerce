import { handle, ok, created, assertSameOrigin } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { couponSchema } from "@/lib/validation";
import { createCoupon, listCoupons } from "@/server/services/admin";

export async function GET() {
  return handle(async () => {
    await requirePermission("promotions.manage");
    return ok(await listCoupons());
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requirePermission("promotions.manage");
    const input = couponSchema.parse(await req.json());
    return created(await createCoupon(auth.userId, input));
  });
}
