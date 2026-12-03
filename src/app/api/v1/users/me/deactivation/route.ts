import { handle, ok, assertSameOrigin } from "@/lib/api";
import { requireUser, revokeSession } from "@/lib/auth";
import { deactivateAccount } from "@/server/services/users";

export async function POST(req: Request) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requireUser();
    const result = await deactivateAccount(auth.userId);
    await revokeSession();
    return ok(result);
  });
}
