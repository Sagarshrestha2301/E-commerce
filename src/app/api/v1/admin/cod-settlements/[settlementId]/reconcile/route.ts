import { z } from "zod";
import { handle, ok, assertSameOrigin } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { reconcileCodSettlement } from "@/server/services/shipments";

export async function POST(
  req: Request,
  context: { params: Promise<{ settlementId: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requirePermission("payments.read");
    const { settlementId } = await context.params;
    const input = z
      .object({
        receivedAmountPaisa: z.coerce.number().int().min(0),
        courierReference: z.string().trim().min(1).max(180),
        note: z.string().trim().max(500).optional()
      })
      .parse(await req.json());
    return ok(await reconcileCodSettlement(auth.userId, settlementId, input));
  });
}
