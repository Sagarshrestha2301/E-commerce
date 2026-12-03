import { handle, ok, assertSameOrigin } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { markNotificationRead } from "@/server/services/engagement";

export async function POST(
  req: Request,
  context: { params: Promise<{ notificationId: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requireUser();
    const { notificationId } = await context.params;
    return ok(await markNotificationRead(auth.userId, notificationId));
  });
}
