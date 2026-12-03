import { handle, ok } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { listAuditLogs } from "@/server/services/admin";

export async function GET() {
  return handle(async () => {
    await requirePermission("audit.read");
    return ok(await listAuditLogs());
  });
}
