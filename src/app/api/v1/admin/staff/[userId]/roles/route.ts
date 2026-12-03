import { z } from "zod";
import { handle, ok, assertSameOrigin } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { setStaffRoles } from "@/server/services/admin";

export async function PUT(
  req: Request,
  context: { params: Promise<{ userId: string }> }
) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requirePermission("staff.manage");
    const { userId } = await context.params;
    const input = z
      .object({ roleCodes: z.array(z.string().min(2)).min(1) })
      .parse(await req.json());
    return ok(await setStaffRoles(auth.userId, userId, input.roleCodes));
  });
}
