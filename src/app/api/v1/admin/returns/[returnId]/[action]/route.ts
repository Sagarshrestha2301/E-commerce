import { z } from "zod";
import { handle, ok, created, assertSameOrigin, requireIdempotencyKey } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import {
  createExchange,
  inspectReturn,
  receiveReturn,
  reviewReturn
} from "@/server/services/returns";
import { returnInspectionSchema, refundSchema } from "@/lib/validation";
import { createRefund } from "@/server/services/payments";
import { withIdempotency } from "@/lib/idempotency";
import { errors } from "@/lib/errors";

export async function POST(
  req: Request,
  context: { params: Promise<{ returnId: string; action: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requirePermission("returns.manage");
    const { returnId, action } = await context.params;

    if (action === "approve" || action === "reject") {
      const input = z
        .object({ adminNote: z.string().trim().max(500).optional() })
        .parse(await req.json().catch(() => ({})));
      return ok(await reviewReturn(auth.userId, returnId, action, input.adminNote));
    }
    if (action === "receive") return ok(await receiveReturn(auth.userId, returnId));
    if (action === "inspect") {
      const input = returnInspectionSchema.parse(await req.json());
      return ok(await inspectReturn(auth.userId, returnId, input));
    }
    if (action === "create-exchange") {
      return created(await createExchange(auth.userId, returnId));
    }
    if (action === "create-refund") {
      const request = await (await import("@/server/services/returns")).getReturnForAdmin(returnId);
      const payment = request.order.payments[0];
      if (!payment) throw errors.conflict("No payment is linked to this order");
      const key = requireIdempotencyKey(req);
      const input = refundSchema.parse(await req.json());
      const result = await withIdempotency({
        scope: `refund:return:${returnId}`,
        key,
        payload: input,
        run: async () => ({
          status: 201,
          body: await createRefund(auth.userId, payment.publicId, {
            ...input,
            returnRequestId: returnId
          })
        })
      });
      return created(result.body);
    }
    throw errors.notFound("Unknown return action");
  });
}
