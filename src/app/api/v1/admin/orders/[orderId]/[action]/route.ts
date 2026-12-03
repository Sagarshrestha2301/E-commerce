import { z } from "zod";
import { handle, ok, created, assertSameOrigin } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import {
  advanceOrderAsStaff,
  cancelOrderAsStaff,
  confirmOrderAsStaff
} from "@/server/services/orders";
import { shipmentCreateSchema } from "@/lib/validation";
import { createShipment } from "@/server/services/shipments";
import { errors } from "@/lib/errors";

export async function POST(
  req: Request,
  context: { params: Promise<{ orderId: string; action: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requirePermission("orders.manage");
    const { orderId, action } = await context.params;

    if (action === "confirm") return ok(await confirmOrderAsStaff(auth.userId, orderId));
    if (action === "start-processing") {
      return ok(await advanceOrderAsStaff(auth.userId, orderId, "processing"));
    }
    if (action === "mark-packed") {
      return ok(await advanceOrderAsStaff(auth.userId, orderId, "packed"));
    }
    if (action === "ready-for-dispatch") {
      return ok(await advanceOrderAsStaff(auth.userId, orderId, "ready_for_dispatch"));
    }
    if (action === "cancel") {
      const { reason } = z
        .object({ reason: z.string().trim().min(3).max(500) })
        .parse(await req.json());
      return ok(await cancelOrderAsStaff(auth.userId, orderId, reason));
    }
    if (action === "shipments") {
      const input = shipmentCreateSchema.parse(await req.json());
      return created(await createShipment(auth.userId, orderId, input));
    }
    throw errors.notFound("Unknown order action");
  });
}
