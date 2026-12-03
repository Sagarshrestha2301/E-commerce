"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/client";

export function ComplaintForm() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [reference, setReference] = useState<string | null>(null);
  const [form, setForm] = useState({
    contactPhone: "",
    orderNumber: "",
    subject: "",
    message: ""
  });

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const result = await apiFetch<{ data: { id: string; message: string } }>("/api/v1/complaints", {
        method: "POST",
        body: JSON.stringify({
          contactPhone: form.contactPhone,
          orderNumber: form.orderNumber || null,
          subject: form.subject,
          message: form.message
        })
      });
      setReference(result.data.id);
      setMessage(result.data.message);
      setForm({ contactPhone: "", orderNumber: "", subject: "", message: "" });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not submit the complaint");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="max-w-xl space-y-4">
      <div>
        <label className="label" htmlFor="complaintPhone">Contact phone</label>
        <input
          id="complaintPhone"
          className="input"
          inputMode="tel"
          required
          placeholder="98XXXXXXXX"
          value={form.contactPhone}
          onChange={(event) => setForm((current) => ({ ...current, contactPhone: event.target.value }))}
        />
      </div>
      <div>
        <label className="label" htmlFor="complaintOrder">Order number (optional)</label>
        <input
          id="complaintOrder"
          className="input"
          placeholder="ORD-…"
          value={form.orderNumber}
          onChange={(event) => setForm((current) => ({ ...current, orderNumber: event.target.value }))}
        />
      </div>
      <div>
        <label className="label" htmlFor="complaintSubject">Subject</label>
        <input
          id="complaintSubject"
          className="input"
          required
          minLength={3}
          value={form.subject}
          onChange={(event) => setForm((current) => ({ ...current, subject: event.target.value }))}
        />
      </div>
      <div>
        <label className="label" htmlFor="complaintMessage">What happened?</label>
        <textarea
          id="complaintMessage"
          className="textarea"
          rows={5}
          required
          minLength={10}
          value={form.message}
          onChange={(event) => setForm((current) => ({ ...current, message: event.target.value }))}
        />
      </div>
      {message ? (
        <div role="status" className="border border-[var(--line)] bg-[var(--surface)] p-3 text-xs">
          <p>{message}</p>
          {reference ? <p className="mt-1 text-[10px] text-[var(--muted)]">Reference: {reference}</p> : null}
        </div>
      ) : null}
      <button type="submit" className="btn" disabled={busy}>
        {busy ? "Submitting…" : "Submit complaint"}
      </button>
    </form>
  );
}
