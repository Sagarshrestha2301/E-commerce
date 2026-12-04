"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/client";

type Address = {
  id: string;
  label: string | null;
  recipientName: string;
  phone: string;
  province: string;
  district: string;
  municipality: string;
  wardNumber: string | null;
  streetAddress: string;
  landmark: string | null;
  deliveryNotes: string | null;
  isDefault: boolean;
};

const emptyForm = {
  label: "",
  recipientName: "",
  phone: "",
  province: "",
  district: "",
  municipality: "",
  wardNumber: "",
  streetAddress: "",
  landmark: "",
  deliveryNotes: "",
  isDefault: false
};

export function AddressManager() {
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    try {
      const result = await apiFetch<{ data: Address[] }>("/api/v1/users/me/addresses");
      setAddresses(result.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load addresses");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function startNew() {
    setForm(emptyForm);
    setNotice(null);
    setEditing("new");
  }

  function startEdit(address: Address) {
    setForm({
      label: address.label ?? "",
      recipientName: address.recipientName,
      phone: address.phone,
      province: address.province,
      district: address.district,
      municipality: address.municipality,
      wardNumber: address.wardNumber ?? "",
      streetAddress: address.streetAddress,
      landmark: address.landmark ?? "",
      deliveryNotes: address.deliveryNotes ?? "",
      isDefault: address.isDefault
    });
    setEditing(address.id);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const payload = {
      label: form.label || null,
      recipientName: form.recipientName,
      phone: form.phone,
      province: form.province,
      district: form.district,
      municipality: form.municipality,
      wardNumber: form.wardNumber || null,
      streetAddress: form.streetAddress,
      landmark: form.landmark || null,
      deliveryNotes: form.deliveryNotes || null,
      isDefault: form.isDefault
    };
    try {
      if (editing === "new") {
        await apiFetch("/api/v1/users/me/addresses", { method: "POST", body: JSON.stringify(payload) });
      } else if (editing) {
        await apiFetch(`/api/v1/users/me/addresses/${editing}`, {
          method: "PATCH",
          body: JSON.stringify(payload)
        });
      }
      setEditing(null);
      setNotice("Address saved.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the address");
    } finally {
      setBusy(false);
    }
  }

  async function makeDefault(id: string) {
    setError(null);
    try {
      await apiFetch(`/api/v1/users/me/addresses/${id}/default`, { method: "POST" });
      setNotice("Default delivery address updated.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the default address");
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this address? Existing orders keep their own delivery snapshot.")) return;
    setError(null);
    try {
      await apiFetch(`/api/v1/users/me/addresses/${id}`, { method: "DELETE" });
      setNotice("Address deleted.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the address");
    }
  }

  if (loading)
    return (
      <p role="status" className="text-sm text-[var(--muted)]">
        Loading addresses…
      </p>
    );

  return (
    <div>
      <div aria-live="polite">
        {notice ? (
          <p role="status" className="mb-4 text-xs text-[var(--muted)]">
            {notice}
          </p>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="mb-4 text-xs text-[var(--danger)]">
          {error}
        </p>
      ) : null}
      <div className="space-y-3">
        {addresses.map((address) => (
          <div key={address.id} className="card p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="text-sm">
                <p>
                  {address.recipientName} {address.isDefault ? <span className="badge ml-2">Default</span> : null}
                </p>
                <p className="mt-1 text-[13px] leading-6 text-[var(--muted)]">
                  {address.streetAddress}, {address.municipality}, {address.district}, {address.province}
                  {address.wardNumber ? ` · Ward ${address.wardNumber}` : ""}<br />
                  {address.phone}
                  {address.landmark ? ` · ${address.landmark}` : ""}
                </p>
                {address.deliveryNotes ? (
                  <p className="mt-1 text-[11px] text-[var(--muted)]">{address.deliveryNotes}</p>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-3 text-[10px] uppercase tracking-[0.1em]">
                <button type="button" className="tap underline" onClick={() => startEdit(address)}>Edit</button>
                {!address.isDefault ? (
                  <button type="button" className="tap underline" onClick={() => makeDefault(address.id)}>Set default</button>
                ) : null}
                <button type="button" className="tap underline text-[var(--danger)]" onClick={() => remove(address.id)}>Delete</button>
              </div>
            </div>
          </div>
        ))}
        {!addresses.length ? (
          <p className="border border-dashed border-[var(--line)] p-6 text-center text-sm text-[var(--muted)]">
            No saved addresses yet.
          </p>
        ) : null}
      </div>

      {editing ? (
        <form onSubmit={save} className="mt-6 grid gap-3 border border-[var(--line)] bg-[var(--card)] p-5 sm:grid-cols-2">
          <h2 className="text-xl sm:col-span-2">{editing === "new" ? "Add an address" : "Edit address"}</h2>
          {[
            ["recipientName", "Recipient name", true],
            ["phone", "Mobile number", true],
            ["province", "Province", true],
            ["district", "District", true],
            ["municipality", "Municipality", true],
            ["wardNumber", "Ward", false],
            ["streetAddress", "Street / tole", true],
            ["landmark", "Landmark", false],
            ["label", "Label (Home, office…)", false]
          ].map(([key, label, required]) => (
            <div key={String(key)}>
              <label className="label" htmlFor={`addr-${key}`}>{label}</label>
              <input
                id={`addr-${key}`}
                className="input"
                required={Boolean(required)}
                value={form[key as keyof typeof form] as string}
                onChange={(event) => setForm((current) => ({ ...current, [key as string]: event.target.value }))}
              />
            </div>
          ))}
          <div className="sm:col-span-2">
            <label className="label" htmlFor="addr-notes">Delivery instructions</label>
            <textarea
              id="addr-notes"
              className="textarea"
              rows={2}
              value={form.deliveryNotes}
              onChange={(event) => setForm((current) => ({ ...current, deliveryNotes: event.target.value }))}
            />
          </div>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input
              type="checkbox"
              checked={form.isDefault}
              onChange={(event) => setForm((current) => ({ ...current, isDefault: event.target.checked }))}
            />
            Use as my default delivery address
          </label>
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" className="btn" disabled={busy}>{busy ? "Saving…" : "Save address"}</button>
            <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>Cancel</button>
          </div>
        </form>
      ) : (
        <button type="button" className="btn btn-outline mt-5" onClick={startNew}>Add a new address</button>
      )}
    </div>
  );
}
