"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "@/lib/client";

export function PaymentSimulator({ reference }: { reference: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"success" | "failure" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function settle(outcome: "success" | "failure") {
    setBusy(outcome);
    setError(null);
    try {
      const result = await apiFetch<{ data: { status: string; orderId?: string } }>(
        `/api/v1/payments/attempts/${encodeURIComponent(reference)}/simulate`,
        { method: "POST", body: JSON.stringify({ outcome }) }
      );
      const orderId = result.data.orderId;
      if (orderId) router.push(`/checkout/result?order=${orderId}`);
      else router.push("/account/orders");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Payment simulation failed");
      setBusy(null);
    }
  }

  return (
    <div className="space-y-3">
      {error ? <p className="text-xs text-[var(--danger)]">{error}</p> : null}
      <button type="button" className="btn w-full" disabled={busy !== null} onClick={() => settle("success")}>
        {busy === "success" ? "Confirming…" : "Simulate successful payment"}
      </button>
      <button
        type="button"
        className="btn btn-outline w-full"
        disabled={busy !== null}
        onClick={() => settle("failure")}
      >
        {busy === "failure" ? "Cancelling…" : "Simulate failed payment"}
      </button>
      <p className="text-center text-[10px] leading-5 text-[var(--muted)]">
        Sandbox only. In production the provider verifies the transaction server-to-server; the
        browser redirect never sets payment state.
      </p>
    </div>
  );
}
