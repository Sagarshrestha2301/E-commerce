import { z } from "zod";
import { handle, ok } from "@/lib/api";
import { handleProviderCallback } from "@/server/services/payments";
import { errors } from "@/lib/errors";

const schema = z.object({
  eventId: z.string().min(3).max(180),
  eventType: z.string().min(2).max(100),
  transactionId: z.string().min(1).max(180),
  paymentId: z.string().uuid(),
  amountPaisa: z.coerce.number().int().min(0),
  currency: z.string().length(3),
  status: z.enum(["success", "failure"]),
  signature: z.string().min(10),
  payload: z.unknown().optional()
});

export async function POST(
  req: Request,
  context: { params: Promise<{ provider: string }> }
) {
  return handle(async () => {
    const { provider } = await context.params;
    if (provider !== "esewa" && provider !== "khalti") {
      throw errors.notFound("Unknown payment provider");
    }
    const input = schema.parse(await req.json());
    const result = await handleProviderCallback({
      ...input,
      paymentPublicId: input.paymentId,
      provider,
      payload: input.payload ?? {}
    });
    return ok(result);
  });
}
