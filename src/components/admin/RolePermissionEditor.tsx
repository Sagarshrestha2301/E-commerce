"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "@/lib/client";

type Role = { code: string; name: string; permissions: string[] };

export function RolePermissionEditor({
  roles,
  permissions
}: {
  roles: Role[];
  permissions: readonly string[];
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<Record<string, string[]>>(
    Object.fromEntries(roles.map((role) => [role.code, role.permissions]))
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const changed = roles.filter((role) => {
    const before = [...role.permissions].sort().join(",");
    const after = [...(draft[role.code] ?? [])].sort().join(",");
    return before !== after;
  });

  function toggle(roleCode: string, permission: string) {
    setMessage(null);
    setDraft((current) => {
      const selected = new Set(current[roleCode] ?? []);
      if (selected.has(permission)) selected.delete(permission);
      else selected.add(permission);
      return { ...current, [roleCode]: [...selected] };
    });
  }

  async function save() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      for (const role of changed) {
        await apiFetch(`/api/v1/admin/roles/${role.code}/permissions`, {
          method: "PUT",
          body: JSON.stringify({ permissions: draft[role.code] ?? [] })
        });
      }
      setMessage(`Saved ${changed.length} role${changed.length === 1 ? "" : "s"}.`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save permissions");
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setDraft(Object.fromEntries(roles.map((role) => [role.code, role.permissions])));
    setError(null);
    setMessage(null);
  }

  return (
    <div className="mt-3">
      <div className="overflow-x-auto card">
        <table className="table min-w-[640px]">
          <caption className="sr-only">
            Permissions granted to each staff role. Each row is a permission and each column is a
            role.
          </caption>
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 bg-raised">
                Permission
              </th>
              {roles.map((role) => (
                <th key={role.code} scope="col" className="text-center">
                  {role.name}
                  <br />
                  <span className="text-[9px] font-normal text-[var(--muted)]">{role.code}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {permissions.map((permission) => (
              <tr key={permission}>
                <th
                  scope="row"
                  className="sticky left-0 bg-raised text-left font-mono text-[11px] font-normal"
                >
                  {permission}
                </th>
                {roles.map((role) => {
                  const checked = (draft[role.code] ?? []).includes(permission);
                  return (
                    <td key={role.code} className="text-center">
                      <input
                        type="checkbox"
                        aria-label={`${role.name}: ${permission}`}
                        checked={checked}
                        onChange={() => toggle(role.code, permission)}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="btn btn-primary"
          onClick={save}
          disabled={busy || changed.length === 0}
        >
          {busy ? "Saving…" : `Save permissions${changed.length ? ` (${changed.length})` : ""}`}
        </button>
        <button type="button" className="btn btn-outline" onClick={reset} disabled={busy}>
          Reset
        </button>
        {message ? (
          <span role="status" className="text-[11px] text-[var(--success)]">
            {message}
          </span>
        ) : null}
        {error ? (
          <span role="alert" className="text-[11px] text-[var(--danger)]">
            {error}
          </span>
        ) : null}
      </div>
      <p className="mt-2 text-[10px] text-[var(--muted)]">
        Changes apply to every member of the role on their next request. Every change is audit
        logged. The last active owner still cannot be demoted.
      </p>
    </div>
  );
}
