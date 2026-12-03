import { handle, ok, assertSameOrigin } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { getSetting } from "@/lib/settings";
import { recordAudit } from "@/lib/audit";
import { purgeExpiredAuditLogs } from "@/server/services/admin";

/**
 * Runs the retention policy now. The scheduled job applies the same policy;
 * this endpoint exists so an owner can see exactly what would be removed
 * without waiting for the next run.
 */
export async function POST(req: Request) {
  return handle(async () => {
    assertSameOrigin(req);
    const auth = await requirePermission("settings.manage");
    const retentionDays = Number(await getSetting("audit.retentionDays", 365));
    const result = await purgeExpiredAuditLogs(retentionDays);
    await recordAudit({
      actorUserId: auth.userId,
      action: "audit.retention_purged",
      entityType: "audit_log",
      entityId: "global",
      after: result
    });
    return ok(result);
  });
}
