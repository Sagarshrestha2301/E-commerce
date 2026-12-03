import { requireAdminPage } from "@/lib/admin-page";
import { listRoles, listStaff } from "@/server/services/admin";
import { StaffForm } from "@/components/admin/StaffForm";

export const dynamic = "force-dynamic";

export default async function AdminStaffPage() {
  await requireAdminPage("staff.manage");
  const [staff, roles] = await Promise.all([listStaff(), listRoles()]);

  return (
    <div>
      <p className="eyebrow">Access</p>
      <h1 className="mt-2 text-3xl">Staff &amp; roles</h1>
      <p className="mt-1 text-[11px] text-[var(--muted)]">
        The last active owner cannot be removed. Permissions are enforced on every admin API call.
      </p>

      <div className="mt-6 overflow-x-auto card">
        <table className="table">
          <thead><tr><th>Name</th><th>Phone</th><th>Roles</th><th>Active</th></tr></thead>
          <tbody>
            {staff.map((member) => (
              <tr key={member.publicId}>
                <td>{member.displayName ?? "—"}</td>
                <td>{member.phone}</td>
                <td>{member.roles.map((entry) => entry.role.name).join(", ")}</td>
                <td>{member.isActive ? "Yes" : "No"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mt-8 text-xl">Add staff</h2>
      <div className="mt-3">
        <StaffForm roles={roles.map((role) => ({ code: role.code, name: role.name }))} />
      </div>

      <h2 className="mt-10 text-xl">Roles</h2>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {roles.map((role) => (
          <div key={role.code} className="card p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm">{role.name} <span className="text-[10px] text-[var(--muted)]">({role.code})</span></p>
              <span className="badge">{role._count.users} users</span>
            </div>
            <p className="mt-2 text-[11px] leading-5 text-[var(--muted)]">
              {role.permissions.map((entry) => entry.permission.code).join(", ") || "No permissions"}
            </p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-[10px] text-[var(--muted)]">
        Role permission changes are available through <code>PUT /api/v1/admin/roles/{"{code}"}/permissions</code> and are audit logged.
      </p>
    </div>
  );
}
