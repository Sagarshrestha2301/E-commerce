import { z } from "zod";
import { handle, ok, assertSameOrigin } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { completeRefund } from "@/server/services/payments";

export async function POST(
  req: Request,
  context: { params: Promise<{ refundId: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requirePermission("payments.refund");
    const { refundId } = await context.params;
    const input = z
      .object({ bankReference: z.string().trim().max(180).nullable().optional() })
      .parse(await req.json().catch(() => ({})));
    return ok(await completeRefund(auth.userId, refundId, input.bankReference));
  });
}
