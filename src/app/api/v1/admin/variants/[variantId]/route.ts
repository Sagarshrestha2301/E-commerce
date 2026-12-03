import { z } from "zod";
import { handle, ok, assertSameOrigin } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { updateVariant } from "@/server/services/admin";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ variantId: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requirePermission("products.write");
    const { variantId } = await context.params;
    const input = z
      .object({
        priceOverridePaisa: z.coerce.number().int().min(0).nullable().optional(),
        isActive: z.boolean().optional()
      })
      .parse(await req.json());
    return ok(await updateVariant(auth.userId, variantId, input));
  });
}
