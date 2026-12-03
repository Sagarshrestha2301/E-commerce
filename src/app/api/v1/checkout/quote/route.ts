import { handle, ok, assertSameOrigin } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { checkoutQuoteSchema } from "@/lib/validation";
import { getCheckoutQuote } from "@/server/services/checkout";

export async function POST(req: Request) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requireUser();
    const input = checkoutQuoteSchema.parse(await req.json());
    return ok(await getCheckoutQuote(auth.userId, input));
  });
}
