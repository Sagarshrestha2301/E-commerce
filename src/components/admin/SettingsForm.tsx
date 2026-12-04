"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/client";

const fields: Array<[string, string, "text" | "number"]> = [
  ["store.name", "Store name", "text"],
  ["store.contactPhone", "Contact phone", "text"],
  ["store.contactEmail", "Contact email", "text"],
  ["store.supportAddress", "Support address", "text"],
  ["orders.onlineReservationMinutes", "Online reservation expiry (minutes)", "number"],
  ["orders.codConfirmationHours", "COD confirmation expiry (hours)", "number"],
  ["orders.exchangeWindowDays", "Voluntary exchange window (days)", "number"]
];

export function SettingsForm({ initial }: { initial: Record<string, unknown> }) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries(fields.map(([key]) => [key, String(initial[key] ?? "")]))
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    setFailed(false);
    try {
      const payload: Record<string, string | number> = {};
      for (const [key, , type] of fields) {
        payload[key] = type === "number" ? Number(values[key]) : values[key];
      }
      await apiFetch("/api/v1/admin/settings", { method: "PATCH", body: JSON.stringify(payload) });
      setMessage("Settings saved.");
      router.refresh();
    } catch (err) {
      setFailed(true);
      setMessage(err instanceof Error ? err.message : "Could not save settings");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="max-w-2xl space-y-4">
      <div className="card grid gap-3 p-5 sm:grid-cols-2">
        {fields.map(([key, label, type]) => (
          <div key={key} className={type === "text" ? "sm:col-span-2" : ""}>
            <label className="label" htmlFor={key}>{label}</label>
            <input
              id={key}
              type={type}
              min={type === "number" ? 0 : undefined}
              className="input"
              value={values[key]}
              onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))}
            />
          </div>
        ))}
      </div>
      {message ? (
        <p
          role={failed ? "alert" : "status"}
          className={`text-xs ${failed ? "text-[var(--danger)]" : "text-[var(--success)]"}`}
        >
          {message}
        </p>
      ) : null}
      <button type="submit" className="btn" disabled={busy} aria-busy={busy || undefined}>
        {busy ? "Saving…" : "Save settings"}
      </button>
      <p className="text-[10px] leading-4 text-[var(--muted)]">
        Unknown keys and unsafe types are rejected. Reservation timers begin when an order is
        placed, and the COD confirmation window starts when the order is confirmed.
      </p>
    </form>
  );
}
