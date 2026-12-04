import { requireAdminPage } from "@/lib/admin-page";
import { listComplaintsForAdmin } from "@/server/services/engagement";
import { AdminActionButton } from "@/components/admin/AdminActionButton";

export const dynamic = "force-dynamic";

export default async function AdminComplaintsPage() {
  await requireAdminPage("complaints.manage");
  const complaints = await listComplaintsForAdmin();

  return (
    <div>
      <p className="eyebrow">Support</p>
      <h1 className="mt-2 text-3xl">Complaints</h1>
      <div className="mt-6 space-y-3">
        {complaints.map((complaint) => (
          <article key={complaint.publicId} className="card p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm">{complaint.subject}</p>
                <p className="mt-1 text-[11px] text-[var(--muted)]">
                  {complaint.contactPhone} · {new Date(complaint.createdAt).toLocaleDateString("en-NP", { dateStyle: "medium" })}
                  {complaint.user ? ` · ${complaint.user.displayName ?? complaint.user.phone}` : ""}
                </p>
                <p className="mt-2 max-w-2xl text-[12px] text-[var(--muted)]">{complaint.message}</p>
                {complaint.resolutionNote ? (
                  <p className="mt-2 border-l-2 border-[var(--line)] pl-2 text-[11px]">
                    Resolution: {complaint.resolutionNote}
                  </p>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                <span className="badge">{complaint.status}</span>
                {complaint.status !== "resolved" ? (
                  <AdminActionButton
                    endpoint={`/api/v1/admin/complaints/${complaint.publicId}/resolve`}
                    label="Resolve"
                    ariaLabel={`Resolve the complaint “${complaint.subject}”`}
                    variant="primary"
                    fields={[{ name: "resolutionNote", label: "Resolution note", type: "textarea", required: true }]}
                  />
                ) : null}
              </div>
            </div>
          </article>
        ))}
        {!complaints.length ? (
          <p className="border border-dashed border-[var(--line)] p-10 text-center text-[var(--muted)]">No complaints.</p>
        ) : null}
      </div>
    </div>
  );
}
