import { z } from "zod";
import { handle, ok, assertSameOrigin } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { updateRolePermissions } from "@/server/services/admin";

export async function PUT(
  req: Request,
  context: { params: Promise<{ roleId: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requirePermission("staff.manage");
    const { roleId } = await context.params;
    const input = z.object({ permissions: z.array(z.string()) }).parse(await req.json());
    return ok(await updateRolePermissions(auth.userId, roleId, input.permissions));
  });
}
