import { handle, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { listNotifications } from "@/server/services/engagement";

export async function GET() {
  return handle(async () => {
    const auth = await requireUser();
    return ok(await listNotifications(auth.userId));
  });
}
