import { handle, created, assertSameOrigin, requireIdempotencyKey } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { refundSchema } from "@/lib/validation";
import { createRefund } from "@/server/services/payments";
import { withIdempotency } from "@/lib/idempotency";

export async function POST(
  req: Request,
  context: { params: Promise<{ paymentId: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requirePermission("payments.refund");
    const { paymentId } = await context.params;
    const key = requireIdempotencyKey(req);
    const input = refundSchema.parse(await req.json());
    const result = await withIdempotency({
      scope: `refund:create:${paymentId}`,
      key,
      payload: input,
      run: async () => ({ status: 201, body: await createRefund(auth.userId, paymentId, input) })
    });
    return created(result.body);
  });
}
