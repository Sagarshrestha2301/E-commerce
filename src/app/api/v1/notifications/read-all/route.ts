import { handle, ok, assertSameOrigin } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { markAllNotificationsRead } from "@/server/services/engagement";

export async function POST(req: Request) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requireUser();
    return ok(await markAllNotificationsRead(auth.userId));
  });
}
