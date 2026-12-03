"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "@/lib/client";

export function OrderActions({
  orderId,
  canCancel,
  isCodPending,
  payment,
  canReturn
}: {
  orderId: string;
  canCancel: boolean;
  isCodPending: boolean;
  payment: { id: string; method: string; status: string } | null;
  canReturn: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [showCancel, setShowCancel] = useState(false);
  const [reason, setReason] = useState("");

  async function cancel() {
    if (reason.trim().length < 3) {
      setMessage("Please give a short reason.");
      return;
    }
    setBusy("cancel");
    try {
      await apiFetch(`/api/v1/orders/${orderId}/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason })
      });
      setMessage("Your order has been cancelled. Any captured payment will be refunded.");
      setShowCancel(false);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not cancel the order");
    } finally {
      setBusy(null);
    }
  }

  async function confirmCod() {
    setBusy("cod");
    try {
      await apiFetch(`/api/v1/orders/${orderId}/confirm-cod`, {
        method: "POST",
        body: JSON.stringify({ confirmation: true })
      });
      setMessage("COD confirmed. We will start preparing your order.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not confirm the order");
    } finally {
      setBusy(null);
    }
  }

  async function pay() {
    if (!payment) return;
    setBusy("pay");
    try {
      const result = await apiFetch<{ data: { checkoutUrl: string } }>(
        `/api/v1/payments/${payment.id}/attempts`,
        { method: "POST", body: JSON.stringify({}) }
      );
      window.location.href = result.data.checkoutUrl;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not start payment");
      setBusy(null);
    }
  }

  return (
    <div className="space-y-3">
      {message ? (
        <p className="border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-xs">{message}</p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {isCodPending ? (
          <button type="button" className="btn" disabled={busy !== null} onClick={confirmCod}>
            {busy === "cod" ? "Confirming…" : "Confirm Cash on Delivery"}
          </button>
        ) : null}
        {payment && payment.method !== "cod" && payment.status !== "paid" ? (
          <button type="button" className="btn" disabled={busy !== null} onClick={pay}>
            {busy === "pay" ? "Opening payment…" : "Pay now"}
          </button>
        ) : null}
        {canReturn ? (
          <a href={`/account/orders/${orderId}/return`} className="btn btn-outline">
            Request return or exchange
          </a>
        ) : null}
        {canCancel ? (
          <button
            type="button"
            className="btn btn-outline"
            disabled={busy !== null}
            onClick={() => setShowCancel((value) => !value)}
          >
            Cancel order
          </button>
        ) : null}
      </div>
      {showCancel ? (
        <div className="border border-[var(--line)] bg-[var(--card)] p-4">
          <label className="label" htmlFor="cancelReason">Reason for cancellation</label>
          <textarea
            id="cancelReason"
            className="textarea"
            rows={2}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          <div className="mt-2 flex gap-2">
            <button type="button" className="btn btn-danger" disabled={busy !== null} onClick={cancel}>
              {busy === "cancel" ? "Cancelling…" : "Confirm cancellation"}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setShowCancel(false)}>
              Keep order
            </button>
          </div>
          <p className="mt-2 text-[10px] text-[var(--muted)]">
            Cancellation is available until the parcel is handed to the courier.
          </p>
        </div>
      ) : null}
    </div>
  );
}
