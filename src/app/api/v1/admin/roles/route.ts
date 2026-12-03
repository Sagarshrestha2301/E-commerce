import { handle, ok, created, assertSameOrigin } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { roleSchema } from "@/lib/validation";
import { createRole, listRoles } from "@/server/services/admin";

export async function GET() {
  return handle(async () => {
    await requirePermission("staff.manage");
    const roles = await listRoles();
    return ok(
      roles.map((role) => ({
        code: role.code,
        name: role.name,
        description: role.description,
        isSystem: role.isSystem,
        userCount: role._count.users,
        permissions: role.permissions.map((entry) => entry.permission.code)
      }))
    );
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requirePermission("staff.manage");
    const input = roleSchema.parse(await req.json());
    return created(await createRole(auth.userId, input));
  });
}
