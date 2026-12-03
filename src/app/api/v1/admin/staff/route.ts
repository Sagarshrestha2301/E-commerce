import { handle, ok, created, assertSameOrigin } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { staffSchema } from "@/lib/validation";
import { createStaff, listStaff } from "@/server/services/admin";

export async function GET() {
  return handle(async () => {
    await requirePermission("staff.manage");
    const staff = await listStaff();
    return ok(
      staff.map((member) => ({
        id: member.publicId,
        phone: member.phone,
        displayName: member.displayName,
        isActive: member.isActive,
        roles: member.roles.map((entry) => entry.role.code)
      }))
    );
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requirePermission("staff.manage");
    const input = staffSchema.parse(await req.json());
    return created(await createStaff(auth.userId, input));
  });
}
