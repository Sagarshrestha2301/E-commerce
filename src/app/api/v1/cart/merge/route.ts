import { handle, ok, assertSameOrigin } from "@/lib/api";
import { requireUser, getGuestCartToken, clearGuestCartToken } from "@/lib/auth";
import { mergeGuestCart } from "@/server/services/cart";

export async function POST(req: Request) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requireUser();
    const guestToken = await getGuestCartToken();
    const cart = await mergeGuestCart(auth.userId, guestToken);
    if (guestToken) await clearGuestCartToken();
    return ok(cart);
  });
}
