import { handle, ok } from "@/lib/api";
import { getAuth } from "@/lib/auth";

export async function GET() {
  return handle(async () => {
    const auth = await getAuth();
    if (!auth) return ok(null);
    return ok({
      id: auth.publicId,
      phone: auth.phone,
      displayName: auth.displayName,
      email: auth.email,
      roles: auth.roles,
      permissions: auth.permissions,
      isStaff: auth.isStaff
    });
  });
}
