import { handle, ok, assertSameOrigin } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { deactivateStaff } from "@/server/services/admin";

export async function POST(
  req: Request,
  context: { params: Promise<{ userId: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requirePermission("staff.manage");
    const { userId } = await context.params;
    return ok(await deactivateStaff(auth.userId, userId));
  });
}
