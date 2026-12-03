import { handle, ok, assertSameOrigin } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { cancelOwnReturn } from "@/server/services/returns";

export async function POST(
  req: Request,
  context: { params: Promise<{ returnId: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requireUser();
    const { returnId } = await context.params;
    return ok(await cancelOwnReturn(auth.userId, returnId));
  });
}
