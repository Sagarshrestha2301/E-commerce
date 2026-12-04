"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "@/lib/client";

export function CouponForm() {
  const router = useRouter();
  const [values, setValues] = useState({
    code: "",
    description: "",
    discountType: "percentage",
    discountValue: 10,
    maxDiscount: 0,
    minimumOrder: 0,
    usageLimitTotal: 0,
    usageLimitUser: 0,
    endsAt: ""
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/api/v1/admin/coupons", {
        method: "POST",
        body: JSON.stringify({
          code: values.code,
          description: values.description || null,
          discountType: values.discountType,
          discountValue:
            values.discountType === "percentage"
              ? Number(values.discountValue)
              : Math.round(Number(values.discountValue) * 100),
          maxDiscountPaisa: values.maxDiscount ? Math.round(Number(values.maxDiscount) * 100) : null,
          minimumOrderPaisa: Math.round(Number(values.minimumOrder) * 100),
          usageLimitTotal: values.usageLimitTotal ? Number(values.usageLimitTotal) : null,
          usageLimitUser: values.usageLimitUser ? Number(values.usageLimitUser) : null,
          endsAt: values.endsAt ? new Date(values.endsAt).toISOString() : null,
          startsAt: null,
          isActive: true
        })
      });
      setValues({ ...values, code: "", description: "" });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the coupon");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3 border border-[var(--line)] bg-[var(--card)] p-4 sm:grid-cols-3">
      <div>
        <label className="label" htmlFor="coupon-code">
          Code
        </label>
        <input
          id="coupon-code"
          className="input"
          required
          autoComplete="off"
          value={values.code}
          onChange={(event) => setValues((c) => ({ ...c, code: event.target.value.toUpperCase() }))}
        />
      </div>
      <div>
        <label className="label" htmlFor="coupon-description">
          Description
        </label>
        <input
          id="coupon-description"
          className="input"
          value={values.description}
          onChange={(event) => setValues((c) => ({ ...c, description: event.target.value }))}
        />
      </div>
      <div>
        <label className="label" htmlFor="coupon-type">
          Type
        </label>
        <select
          id="coupon-type"
          className="select"
          value={values.discountType}
          onChange={(event) => setValues((c) => ({ ...c, discountType: event.target.value }))}
        >
          <option value="percentage">Percentage</option>
          <option value="fixed">Fixed amount</option>
        </select>
      </div>
      <div>
        <label className="label" htmlFor="coupon-value">
          {values.discountType === "percentage" ? "Percent off" : "Amount off (NPR)"}
        </label>
        <input
          id="coupon-value"
          type="number"
          min="1"
          className="input"
          required
          value={values.discountValue}
          onChange={(event) => setValues((c) => ({ ...c, discountValue: Number(event.target.value) }))}
        />
      </div>
      <div>
        <label className="label" htmlFor="coupon-max">
          Max discount (NPR)
        </label>
        <input
          id="coupon-max"
          type="number"
          min="0"
          className="input"
          aria-describedby="coupon-max-hint"
          value={values.maxDiscount}
          onChange={(event) => setValues((c) => ({ ...c, maxDiscount: Number(event.target.value) }))}
        />
        <p id="coupon-max-hint" className="mt-1 text-[10px] text-[var(--muted)]">
          0 means no cap.
        </p>
      </div>
      <div>
        <label className="label" htmlFor="coupon-minimum">
          Minimum order (NPR)
        </label>
        <input
          id="coupon-minimum"
          type="number"
          min="0"
          className="input"
          value={values.minimumOrder}
          onChange={(event) => setValues((c) => ({ ...c, minimumOrder: Number(event.target.value) }))}
        />
      </div>
      <div>
        <label className="label" htmlFor="coupon-limit-total">
          Total usage limit
        </label>
        <input
          id="coupon-limit-total"
          type="number"
          min="0"
          className="input"
          aria-describedby="coupon-limit-hint"
          value={values.usageLimitTotal}
          onChange={(event) => setValues((c) => ({ ...c, usageLimitTotal: Number(event.target.value) }))}
        />
        <p id="coupon-limit-hint" className="mt-1 text-[10px] text-[var(--muted)]">
          0 means unlimited.
        </p>
      </div>
      <div>
        <label className="label" htmlFor="coupon-limit-user">
          Per-customer limit
        </label>
        <input
          id="coupon-limit-user"
          type="number"
          min="0"
          className="input"
          value={values.usageLimitUser}
          onChange={(event) => setValues((c) => ({ ...c, usageLimitUser: Number(event.target.value) }))}
        />
      </div>
      <div>
        <label className="label" htmlFor="coupon-ends-at">
          Ends at (optional)
        </label>
        <input
          id="coupon-ends-at"
          type="date"
          className="input"
          value={values.endsAt}
          onChange={(event) => setValues((c) => ({ ...c, endsAt: event.target.value }))}
        />
      </div>
      {error ? (
        <p role="alert" className="text-xs text-[var(--danger)] sm:col-span-3">
          {error}
        </p>
      ) : null}
      <div className="sm:col-span-3">
        <button type="submit" className="btn" disabled={busy}>
          {busy ? "Creating…" : "Create coupon"}
        </button>
      </div>
    </form>
  );
}
