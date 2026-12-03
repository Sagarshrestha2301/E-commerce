import { handle, ok, assertSameOrigin, requireIdempotencyKey } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { inventoryAdjustmentSchema } from "@/lib/validation";
import { adjustInventory } from "@/server/services/inventory";

export async function POST(
  req: Request,
  context: { params: Promise<{ variantId: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requirePermission("inventory.adjust");
    const { variantId } = await context.params;
    const key = requireIdempotencyKey(req);
    const input = inventoryAdjustmentSchema.parse(await req.json());
    const result = await adjustInventory(auth.userId, variantId, input, key);
    return ok(result.body, { status: result.status });
  });
}
