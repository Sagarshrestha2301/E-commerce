import { handle, ok } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { dashboardSummary } from "@/server/services/admin";

export async function GET() {
  return handle(async () => {
    const auth = await requirePermission("dashboard.read");
    return ok(await dashboardSummary(auth.userId));
  });
}
