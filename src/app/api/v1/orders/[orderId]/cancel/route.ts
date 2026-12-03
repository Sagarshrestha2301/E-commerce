import { handle, ok, assertSameOrigin } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { cancelOrderSchema } from "@/lib/validation";
import { cancelOrderAsCustomer } from "@/server/services/orders";

export async function POST(
  req: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requireUser();
    const { orderId } = await context.params;
    const input = cancelOrderSchema.parse(await req.json());
    return ok(await cancelOrderAsCustomer(auth.userId, orderId, input.reason));
  });
}
