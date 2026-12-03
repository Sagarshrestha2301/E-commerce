import { handle, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { getOwnReturn } from "@/server/services/returns";

export async function GET(
  _req: Request,
  context: { params: Promise<{ returnId: string }> }
) {
  return handle(async () => {
    const auth = await requireUser();
    const { returnId } = await context.params;
    return ok(await getOwnReturn(auth.userId, returnId));
  });
}
