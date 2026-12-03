import { handle, ok, assertSameOrigin, requireIdempotencyKey } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { placeOrderSchema } from "@/lib/validation";
import { placeOrder } from "@/server/services/checkout";

export async function POST(req: Request) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requireUser();
    const key = requireIdempotencyKey(req);
    const input = placeOrderSchema.parse(await req.json());
    const result = await placeOrder(auth.userId, input, key);
    return ok(result.body, { status: result.status });
  });
}
