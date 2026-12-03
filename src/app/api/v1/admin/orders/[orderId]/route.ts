import { handle, ok } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { findOrderForAdmin, orderDto } from "@/server/services/orders";

export async function GET(
  _req: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  return handle(async () => {
    await requirePermission("orders.read");
    const { orderId } = await context.params;
    return ok(orderDto(await findOrderForAdmin(orderId), { admin: true }));
  });
}
