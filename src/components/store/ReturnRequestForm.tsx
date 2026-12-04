"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/client";

type EligibilityItem = {
  orderItemId: string;
  productName: string;
  sku: string;
  size: string | null;
  color: string | null;
  quantity: number;
  eligibleQuantity: number;
  replacementVariants: Array<{ id: string; label: string; available: boolean }>;
};

type Eligibility = {
  orderNumber: string;
  deliveredAt: string;
  exchangeWindowOpen: boolean;
  exchangeWindowDays: number;
  items: EligibilityItem[];
};

export function ReturnRequestForm({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [eligibility, setEligibility] = useState<Eligibility | null>(null);
  const [type, setType] = useState<"return" | "size_exchange">("size_exchange");
  const [reason, setReason] = useState("");
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [replacements, setReplacements] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ data: Eligibility }>(`/api/v1/orders/${orderId}/return-eligibility`)
      .then((result) => {
        setEligibility(result.data);
        const initial: Record<string, number> = {};
        for (const item of result.data.items) {
          if (item.eligibleQuantity > 0) initial[item.orderItemId] = 1;
        }
        setQuantities(initial);
        if (!result.data.exchangeWindowOpen) setType("return");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load return options"));
  }, [orderId]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!eligibility) return;
    setBusy(true);
    setError(null);
    try {
      const items = Object.entries(quantities)
        .filter(([, quantity]) => quantity > 0)
        .map(([orderItemId, quantity]) => ({
          orderItemId,
          quantity,
          requestedVariantId: type === "size_exchange" ? replacements[orderItemId] ?? null : null
        }));
      if (!items.length) throw new Error("Select at least one item");
      if (type === "size_exchange" && items.some((item) => !item.requestedVariantId)) {
        throw new Error("Choose a replacement size for each item");
      }
      await apiFetch(`/api/v1/orders/${orderId}/returns`, {
        method: "POST",
        body: JSON.stringify({ type, reason, items })
      });
      router.push("/account/returns");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit the request");
      setBusy(false);
    }
  }

  if (!eligibility) {
    return error ? (
      <p role="alert" className="py-12 text-sm text-[var(--danger)]">
        {error}
      </p>
    ) : (
      <p role="status" className="py-12 text-sm text-[var(--muted)]">
        Checking which items can be returned…
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      {error ? (
        <p role="alert" className="border border-[var(--danger)] px-3 py-2 text-xs text-[var(--danger)]">
          {error}
        </p>
      ) : null}
      <fieldset>
        <legend className="label">What would you like to do?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label
            className={`flex cursor-pointer items-start gap-2 border p-4 text-sm ${
              type === "size_exchange" ? "border-[var(--foreground)]" : "border-[var(--line)]"
            }`}
          >
            <input
              type="radio"
              name="return-type"
              checked={type === "size_exchange"}
              onChange={() => setType("size_exchange")}
              className="mt-1"
            />
            <span>
              Size exchange
              <span className="mt-1 block text-[11.5px] leading-5 text-[var(--muted)]">
                Free exchange delivery within {eligibility.exchangeWindowDays} days of delivery.
                {!eligibility.exchangeWindowOpen ? " This window has closed." : ""}
              </span>
            </span>
          </label>
          <label
            className={`flex cursor-pointer items-start gap-2 border p-4 text-sm ${
              type === "return" ? "border-[var(--foreground)]" : "border-[var(--line)]"
            }`}
          >
            <input
              type="radio"
              name="return-type"
              checked={type === "return"}
              onChange={() => setType("return")}
              className="mt-1"
            />
            <span>
              Return for refund
              <span className="mt-1 block text-[11.5px] leading-5 text-[var(--muted)]">
                Returned items are inspected before a refund is issued.
              </span>
            </span>
          </label>
        </div>
      </fieldset>

      <div>
        <p className="label" id="return-items">
          Items
        </p>
        <div
          role="group"
          aria-labelledby="return-items"
          className="divide-y divide-[var(--line)] border-y border-[var(--line)]"
        >
          {eligibility.items.map((item) => (
            <div key={item.orderItemId} className="py-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm">{item.productName}</p>
                  <p className="text-[11px] text-[var(--muted)]">
                    {[item.size, item.color].filter(Boolean).join(" · ")} · Purchased {item.quantity} · Eligible {item.eligibleQuantity}
                  </p>
                </div>
                {item.eligibleQuantity > 0 ? (
                  <select
                    className="select max-w-28"
                    aria-label={`Quantity of ${item.productName} to ${
                      type === "size_exchange" ? "exchange" : "return"
                    }`}
                    value={quantities[item.orderItemId] ?? 0}
                    onChange={(event) =>
                      setQuantities((current) => ({ ...current, [item.orderItemId]: Number(event.target.value) }))
                    }
                  >
                    {Array.from({ length: item.eligibleQuantity + 1 }, (_, index) => (
                      <option key={index} value={index}>{index}</option>
                    ))}
                  </select>
                ) : (
                  <span className="text-[11px] text-[var(--muted)]">Not eligible</span>
                )}
              </div>
              {type === "size_exchange" && (quantities[item.orderItemId] ?? 0) > 0 ? (
                <div className="mt-3">
                  <label className="label" htmlFor={`replacement-${item.orderItemId}`}>
                    Replacement size for {item.productName}
                  </label>
                  <select
                    id={`replacement-${item.orderItemId}`}
                    className="select max-w-xs"
                    value={replacements[item.orderItemId] ?? ""}
                    onChange={(event) =>
                      setReplacements((current) => ({ ...current, [item.orderItemId]: event.target.value }))
                    }
                  >
                    <option value="">Select…</option>
                    {item.replacementVariants.map((variant) => (
                      <option key={variant.id} value={variant.id} disabled={!variant.available}>
                        {variant.label || variant.id.slice(0, 8)}{!variant.available ? " (unavailable)" : ""}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </div>

      <div>
        <label className="label" htmlFor="returnReason">Reason</label>
        <textarea
          id="returnReason"
          className="textarea"
          rows={3}
          required
          minLength={5}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="Tell us what went wrong or why you would like to exchange."
        />
      </div>

      <button type="submit" className="btn" disabled={busy}>
        {busy ? "Submitting…" : "Submit request"}
      </button>
    </form>
  );
}
