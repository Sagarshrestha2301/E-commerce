import { handle, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { getOwnAttempt } from "@/server/services/payments";

export async function GET(
  _req: Request,
  context: { params: Promise<{ ref: string }> }
) {
  return handle(async () => {
    const auth = await requireUser();
    const { ref } = await context.params;
    return ok(await getOwnAttempt(auth.userId, ref));
  });
}
