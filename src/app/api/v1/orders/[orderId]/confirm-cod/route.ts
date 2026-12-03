import { handle, ok, assertSameOrigin } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { confirmCodSchema } from "@/lib/validation";
import { confirmCodOrder } from "@/server/services/orders";

export async function POST(
  req: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requireUser();
    const { orderId } = await context.params;
    confirmCodSchema.parse(await req.json());
    return ok(await confirmCodOrder(auth.userId, orderId));
  });
}
