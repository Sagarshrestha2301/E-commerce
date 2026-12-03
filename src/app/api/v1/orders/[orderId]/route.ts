import { handle, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { findOrderForCustomer, orderDto } from "@/server/services/orders";

export async function GET(
  _req: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  return handle(async () => {
    const auth = await requireUser();
    const { orderId } = await context.params;
    return ok(orderDto(await findOrderForCustomer(auth.userId, orderId)));
  });
}
