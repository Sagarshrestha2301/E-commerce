import { requireAdminPage } from "@/lib/admin-page";
import { PERMISSIONS } from "@/lib/permissions";
import { listRoles, listStaff } from "@/server/services/admin";
import { StaffForm } from "@/components/admin/StaffForm";
import { RolePermissionEditor } from "@/components/admin/RolePermissionEditor";
import { AdminActionButton } from "@/components/admin/AdminActionButton";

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
          <thead><tr><th>Name</th><th>Phone</th><th>Roles</th><th>Active</th><th></th></tr></thead>
          <tbody>
            {staff.map((member) => (
              <tr key={member.publicId}>
                <td>{member.displayName ?? "—"}</td>
                <td>{member.phone}</td>
                <td>{member.roles.map((entry) => entry.role.name).join(", ")}</td>
                <td>{member.isActive ? "Yes" : "No"}</td>
                <td>
                  {member.isActive ? (
                    <AdminActionButton
                      endpoint={`/api/v1/admin/staff/${member.publicId}/deactivate`}
                      label="Deactivate"
                      ariaLabel={`Deactivate ${member.displayName ?? member.phone}`}
                      variant="danger"
                      confirmText="Deactivate this account and sign it out everywhere?"
                    />
                  ) : (
                    <span className="text-[10px] text-[var(--muted)]">Inactive</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mt-8 text-xl">Add staff</h2>
      <div className="mt-3">
        <StaffForm roles={roles.map((role) => ({ code: role.code, name: role.name }))} />
      </div>

      <h2 className="mt-10 text-xl">Permission matrix</h2>
      <p className="mt-1 text-[11px] text-[var(--muted)]">
        Tick a permission to grant it to a role. Permissions are enforced on every admin API
        call, not only in the interface.
      </p>
      <RolePermissionEditor
        roles={roles.map((role) => ({
          code: role.code,
          name: role.name,
          permissions: role.permissions.map((entry) => entry.permission.code)
        }))}
        permissions={PERMISSIONS}
      />
    </div>
  );
}
