"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch, idempotencyKey } from "@/lib/client";

type Field = {
  name: string;
  label: string;
  type?: "text" | "number" | "textarea" | "select";
  placeholder?: string;
  required?: boolean;
  defaultValue?: string | number;
  options?: Array<{ value: string; label: string }>;
};

export function AdminActionButton({
  endpoint,
  label,
  method = "POST",
  fields = [],
  body = {},
  confirmText,
  variant = "outline",
  idempotent = false,
  onSuccess,
  ariaLabel
}: {
  endpoint: string;
  label: string;
  /** Overrides the accessible name when the same label repeats across rows. */
  ariaLabel?: string;
  method?: "POST" | "PATCH" | "PUT" | "DELETE";
  fields?: Field[];
  body?: Record<string, unknown>;
  confirmText?: string;
  variant?: "primary" | "outline" | "danger" | "ghost";
  idempotent?: boolean;
  onSuccess?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries(fields.map((field) => [field.name, String(field.defaultValue ?? "")]))
  );

  async function run(payload: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      await apiFetch(endpoint, {
        method,
        headers: idempotent ? { "Idempotency-Key": idempotencyKey("admin") } : {},
        body: JSON.stringify(payload)
      });
      setOpen(false);
      setNote(onSuccess ?? null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  function start() {
    setNote(null);
    if (fields.length) {
      setOpen(true);
      return;
    }
    if (confirmText && !window.confirm(confirmText)) return;
    run(body);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const payload: Record<string, unknown> = { ...body };
    for (const field of fields) {
      const raw = values[field.name] ?? "";
      payload[field.name] = field.type === "number" ? Number(raw) : raw || null;
    }
    run(payload);
  }

  const className =
    variant === "primary"
      ? "btn !px-3 !py-1.5 !text-[10px]"
      : variant === "danger"
        ? "btn btn-danger !px-3 !py-1.5 !text-[10px]"
        : variant === "ghost"
          ? "btn btn-ghost !px-2 !py-1 !text-[10px]"
          : "btn btn-outline !px-3 !py-1.5 !text-[10px]";

  return (
    <span className="inline-block">
      <button
        type="button"
        className={className}
        onClick={start}
        disabled={busy}
        aria-label={ariaLabel}
        aria-busy={busy || undefined}
      >
        {busy ? "Working…" : label}
      </button>
      {open ? (
        <form onSubmit={submit} className="mt-2 min-w-56 space-y-2 border border-[var(--line)] bg-raised p-3 text-left shadow-sm">
          {fields.map((field) => (
            <div key={field.name}>
              <label className="label" htmlFor={`${endpoint}-${field.name}`}>{field.label}</label>
              {field.type === "textarea" ? (
                <textarea
                  id={`${endpoint}-${field.name}`}
                  className="textarea"
                  rows={2}
                  required={field.required}
                  placeholder={field.placeholder}
                  value={values[field.name] ?? ""}
                  onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))}
                />
              ) : field.type === "select" ? (
                <select
                  id={`${endpoint}-${field.name}`}
                  className="select"
                  required={field.required}
                  value={values[field.name] ?? ""}
                  onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))}
                >
                  <option value="">Select…</option>
                  {field.options?.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              ) : (
                <input
                  id={`${endpoint}-${field.name}`}
                  className="input"
                  type={field.type ?? "text"}
                  required={field.required}
                  placeholder={field.placeholder}
                  value={values[field.name] ?? ""}
                  onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))}
                />
              )}
            </div>
          ))}
          {error ? (
            <p role="alert" className="text-[10px] text-[var(--danger)]">
              {error}
            </p>
          ) : null}
          <div className="flex gap-2">
            <button type="submit" className="btn !px-2 !py-1 !text-[10px]" disabled={busy}>Confirm</button>
            <button type="button" className="btn btn-ghost !text-[10px]" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </form>
      ) : null}
      {!open && error ? (
        <span role="alert" className="ml-1 text-[10px] text-[var(--danger)]">
          {error}
        </span>
      ) : null}
      {!open && note ? (
        <span role="status" className="ml-1 text-[10px] text-[var(--success)]">
          {note}
        </span>
      ) : null}
    </span>
  );
}
