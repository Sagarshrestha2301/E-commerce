"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "@/lib/client";

export function CategoryForm() {
  const router = useRouter();
  const [values, setValues] = useState({ name: "", slug: "", description: "", sortOrder: 0 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/api/v1/admin/categories", {
        method: "POST",
        body: JSON.stringify({
          name: values.name,
          slug: values.slug,
          description: values.description || null,
          sortOrder: Number(values.sortOrder),
          isActive: true,
          parentId: null
        })
      });
      setValues({ name: "", slug: "", description: "", sortOrder: 0 });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the category");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3 border border-[var(--line)] bg-[var(--card)] p-4 sm:grid-cols-4">
      <div>
        <label className="label">Name</label>
        <input className="input" required value={values.name} onChange={(event) => setValues((c) => ({ ...c, name: event.target.value }))} />
      </div>
      <div>
        <label className="label">Slug</label>
        <input className="input" required pattern="[a-z0-9-]+" value={values.slug} onChange={(event) => setValues((c) => ({ ...c, slug: event.target.value }))} />
      </div>
      <div>
        <label className="label">Sort order</label>
        <input type="number" className="input" value={values.sortOrder} onChange={(event) => setValues((c) => ({ ...c, sortOrder: Number(event.target.value) }))} />
      </div>
      <div className="flex items-end">
        <button type="submit" className="btn w-full" disabled={busy}>{busy ? "Adding…" : "Add category"}</button>
      </div>
      <div className="sm:col-span-4">
        <label className="label">Description</label>
        <input className="input" value={values.description} onChange={(event) => setValues((c) => ({ ...c, description: event.target.value }))} />
      </div>
      {error ? <p className="text-xs text-[var(--danger)] sm:col-span-4">{error}</p> : null}
    </form>
  );
}
