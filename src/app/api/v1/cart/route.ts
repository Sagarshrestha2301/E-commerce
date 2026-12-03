import { handle, ok, assertSameOrigin } from "@/lib/api";
import { resolveCartOwner } from "@/lib/request-auth";
import { getCartDto, clearCart } from "@/server/services/cart";

export async function GET() {
  return handle(async () => ok(await getCartDto(await resolveCartOwner())));
}

export async function DELETE(req: Request) {
  return handle(async () => {
    assertSameOrigin(req);
    return ok(await clearCart(await resolveCartOwner()));
  });
}
