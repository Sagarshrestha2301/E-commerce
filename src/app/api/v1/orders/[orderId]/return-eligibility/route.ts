import { handle, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { getReturnEligibility } from "@/server/services/returns";

export async function GET(
  _req: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  return handle(async () => {
    const auth = await requireUser();
    const { orderId } = await context.params;
    return ok(await getReturnEligibility(auth.userId, orderId));
  });
}
