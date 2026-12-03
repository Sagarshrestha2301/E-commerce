import "server-only";

import { redirect } from "next/navigation";
import { getAuth, type AuthContext } from "@/lib/auth";
import type { Permission } from "@/lib/permissions";

export async function requireAdminPage(permission: Permission = "dashboard.read"): Promise<AuthContext> {
  const auth = await getAuth();
  if (!auth) redirect("/login?next=/admin");
  if (!auth.isStaff) redirect("/account");
  if (!auth.permissions.includes(permission)) redirect("/admin?denied=1");
  return auth;
}
