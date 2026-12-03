import { z } from "zod";
import { handle, ok, created, assertSameOrigin } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import {
  bookShipment,
  handoverShipment,
  recordDeliveryAttempt,
  recordShipmentEvent
} from "@/server/services/shipments";
import { deliveryAttemptSchema, shipmentEventSchema } from "@/lib/validation";
import { errors } from "@/lib/errors";

export async function POST(
  req: Request,
  context: { params: Promise<{ shipmentId: string; action: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requirePermission("shipments.manage");
    const { shipmentId, action } = await context.params;
    if (action === "book") {
      const input = z
        .object({
          trackingNumber: z.string().trim().max(180).nullable().optional(),
          shippingFeePaisa: z.coerce.number().int().min(0).optional()
        })
        .parse(await req.json().catch(() => ({})));
      return ok(await bookShipment(auth.userId, shipmentId, input));
    }
    if (action === "handover") return ok(await handoverShipment(auth.userId, shipmentId));
    if (action === "events") {
      const input = shipmentEventSchema.parse(await req.json());
      return created(await recordShipmentEvent(auth.userId, shipmentId, input));
    }
    if (action === "delivery-attempts") {
      const input = deliveryAttemptSchema.parse(await req.json());
      return created(await recordDeliveryAttempt(auth.userId, shipmentId, input));
    }
    throw errors.notFound("Unknown shipment action");
  });
}
