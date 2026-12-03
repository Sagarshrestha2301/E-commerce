"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/client";

export function ReviewForm({
  orderItemId,
  productName
}: {
  orderItemId: string;
  productName: string;
}) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch("/api/v1/reviews", {
        method: "POST",
        body: JSON.stringify({ orderItemId, rating, title: title || null, body: body || null })
      });
      setMessage("Thank you. Your review will appear after moderation.");
      setOpen(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not submit the review");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {message ? (
        <p role="status" className="mt-2 text-[11px] text-[var(--muted)]">
          {message}
        </p>
      ) : null}
      {!open && !message ? (
        <button type="button" className="text-[11px] underline" onClick={() => setOpen(true)}>
          Review {productName}
        </button>
      ) : null}
      {open ? (
        <form onSubmit={submit} className="mt-2 space-y-2 border border-[var(--line)] bg-[var(--card)] p-3">
          <div>
            <label className="label">Rating</label>
            <select className="select" value={rating} onChange={(event) => setRating(Number(event.target.value))}>
              {[5, 4, 3, 2, 1].map((value) => (
                <option key={value} value={value}>{value} star{value === 1 ? "" : "s"}</option>
              ))}
            </select>
          </div>
          <input className="input" placeholder="Title (optional)" value={title} onChange={(event) => setTitle(event.target.value)} />
          <textarea className="textarea" rows={2} placeholder="How was the fit and fabric?" value={body} onChange={(event) => setBody(event.target.value)} />
          <div className="flex gap-2">
            <button type="submit" className="btn !px-3 !py-1.5 !text-[10px]" disabled={busy}>
              {busy ? "Sending…" : "Submit review"}
            </button>
            <button type="button" className="btn btn-ghost !text-[10px]" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
