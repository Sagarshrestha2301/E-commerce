import { requireAdminPage } from "@/lib/admin-page";
import { getSetting } from "@/lib/settings";
import { listAuditLogs } from "@/server/services/admin";
import { AdminActionButton } from "@/components/admin/AdminActionButton";

export const dynamic = "force-dynamic";

export default async function AdminAuditPage() {
  const auth = await requireAdminPage("audit.read");
  const [logs, retentionDays] = await Promise.all([
    listAuditLogs(),
    getSetting<number>("audit.retentionDays", 365)
  ]);

  return (
    <div>
      <p className="eyebrow">Governance</p>
      <h1 className="mt-2 text-3xl">Audit log</h1>
      <p className="mt-1 text-[11px] text-[var(--muted)]">
        Sensitive staff and system operations. Secrets and OTPs are never written to audit payloads.
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-y border-[var(--line)] py-3">
        <p className="text-[11px] text-[var(--muted)]">
          Retention policy: entries older than <strong className="font-normal text-ink">{retentionDays} days</strong> are removed by the scheduled job.
        </p>
        {auth.permissions.includes("settings.manage") ? (
          <AdminActionButton
            endpoint="/api/v1/admin/audit-logs/purge"
            label="Purge expired now"
            variant="danger"
            confirmText={`This permanently deletes audit entries older than ${retentionDays} days. Recent entries are always kept.`}
            onSuccess="Expired audit entries removed"
          />
        ) : null}
      </div>
      <div className="mt-6 overflow-x-auto card">
        <table className="table">
          <thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Entity</th><th>Details</th></tr></thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log.id.toString()}>
                <td className="whitespace-nowrap">{log.createdAt.toLocaleString("en-NP", { dateStyle: "medium", timeStyle: "short" })}</td>
                <td>{log.actor?.displayName ?? log.actor?.phone ?? "System"}</td>
                <td>{log.action}</td>
                <td className="text-[10px]">{log.entityType} · {log.entityId}</td>
                <td className="max-w-72 truncate text-[10px] text-[var(--muted)]">
                  {log.afterData ? JSON.stringify(log.afterData) : "—"}
                </td>
              </tr>
            ))}
            {!logs.length ? (
              <tr><td colSpan={5} className="py-10 text-center text-[var(--muted)]">No audit records yet.</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
