import { handle, ok, assertSameOrigin } from "@/lib/api";
import { otpVerifySchema } from "@/lib/validation";
import { verifyOtp, getGuestCartToken, clearGuestCartToken } from "@/lib/auth";
import { mergeGuestCart } from "@/server/services/cart";

export async function POST(req: Request) {
  return handle(async () => {
    assertSameOrigin(req);
    const input = otpVerifySchema.parse(await req.json());
    const guestToken = await getGuestCartToken();
    const { internalId, ...user } = await verifyOtp(input);
    if (guestToken) {
      await mergeGuestCart(internalId, guestToken);
      await clearGuestCartToken();
    }
    return ok({ user, mergedGuestCart: Boolean(guestToken) });
  });
}
