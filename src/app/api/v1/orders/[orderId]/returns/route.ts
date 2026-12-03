import { handle, created, assertSameOrigin } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { returnCreateSchema } from "@/lib/validation";
import { createReturnRequest } from "@/server/services/returns";

export async function POST(
  req: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requireUser();
    const { orderId } = await context.params;
    const input = returnCreateSchema.parse(await req.json());
    return created(await createReturnRequest(auth.userId, orderId, input));
  });
}
