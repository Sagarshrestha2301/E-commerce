import { handle, created, assertSameOrigin } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { startPaymentAttempt } from "@/server/services/payments";

export async function POST(
  req: Request,
  context: { params: Promise<{ paymentId: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requireUser();
    const { paymentId } = await context.params;
    return created(await startPaymentAttempt(auth.userId, paymentId));
  });
}
