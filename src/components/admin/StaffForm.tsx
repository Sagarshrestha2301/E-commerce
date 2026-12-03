"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "@/lib/client";

export function StaffForm({ roles }: { roles: Array<{ code: string; name: string }> }) {
  const router = useRouter();
  const [values, setValues] = useState({ phone: "", displayName: "", roleCodes: ["staff"] });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await apiFetch("/api/v1/admin/staff", {
        method: "POST",
        body: JSON.stringify(values)
      });
      setSuccess("Staff access created. They can sign in with their phone number.");
      setValues({ phone: "", displayName: "", roleCodes: ["staff"] });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create staff access");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3 border border-[var(--line)] bg-[var(--card)] p-4 sm:grid-cols-3">
      <div>
        <label className="label">Phone</label>
        <input
          className="input"
          required
          inputMode="tel"
          autoComplete="tel"
          value={values.phone}
          onChange={(event) => setValues((c) => ({ ...c, phone: event.target.value }))}
          placeholder="98XXXXXXXX"
        />
      </div>
      <div>
        <label className="label">Display name</label>
        <input className="input" required value={values.displayName} onChange={(event) => setValues((c) => ({ ...c, displayName: event.target.value }))} />
      </div>
      <div>
        <label className="label">Roles</label>
        <div className="flex flex-wrap gap-2">
          {roles.map((role) => (
            <label key={role.code} className="flex items-center gap-1 text-xs">
              <input
                type="checkbox"
                checked={values.roleCodes.includes(role.code)}
                onChange={() =>
                  setValues((c) => ({
                    ...c,
                    roleCodes: c.roleCodes.includes(role.code)
                      ? c.roleCodes.filter((code) => code !== role.code)
                      : [...c.roleCodes, role.code]
                  }))
                }
              />
              {role.name}
            </label>
          ))}
        </div>
      </div>
      {error ? <p className="text-xs text-[var(--danger)] sm:col-span-3">{error}</p> : null}
      {success ? <p className="text-xs text-[var(--success)] sm:col-span-3">{success}</p> : null}
      <div className="sm:col-span-3">
        <button type="submit" className="btn" disabled={busy || !values.roleCodes.length}>
          {busy ? "Creating…" : "Create staff access"}
        </button>
      </div>
    </form>
  );
}
