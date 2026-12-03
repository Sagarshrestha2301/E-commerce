import { handle, ok, assertSameOrigin } from "@/lib/api";
import { cartAddSchema } from "@/lib/validation";
import { resolveCartOwner } from "@/lib/request-auth";
import { addCartItem } from "@/server/services/cart";

export async function POST(req: Request) {
  return handle(async () => {
    assertSameOrigin(req);
    const input = cartAddSchema.parse(await req.json());
    return ok(await addCartItem(await resolveCartOwner(), input.variantId, input.quantity));
  });
}
