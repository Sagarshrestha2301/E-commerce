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
        <label className="label">Code</label>
        <input className="input" required value={values.code} onChange={(event) => setValues((c) => ({ ...c, code: event.target.value.toUpperCase() }))} />
      </div>
      <div>
        <label className="label">Description</label>
        <input className="input" value={values.description} onChange={(event) => setValues((c) => ({ ...c, description: event.target.value }))} />
      </div>
      <div>
        <label className="label">Type</label>
        <select className="select" value={values.discountType} onChange={(event) => setValues((c) => ({ ...c, discountType: event.target.value }))}>
          <option value="percentage">Percentage</option>
          <option value="fixed">Fixed amount</option>
        </select>
      </div>
      <div>
        <label className="label">{values.discountType === "percentage" ? "Percent off" : "Amount off (NPR)"}</label>
        <input type="number" min="1" className="input" required value={values.discountValue} onChange={(event) => setValues((c) => ({ ...c, discountValue: Number(event.target.value) }))} />
      </div>
      <div>
        <label className="label">Max discount (NPR)</label>
        <input type="number" min="0" className="input" value={values.maxDiscount} onChange={(event) => setValues((c) => ({ ...c, maxDiscount: Number(event.target.value) }))} />
      </div>
      <div>
        <label className="label">Minimum order (NPR)</label>
        <input type="number" min="0" className="input" value={values.minimumOrder} onChange={(event) => setValues((c) => ({ ...c, minimumOrder: Number(event.target.value) }))} />
      </div>
      <div>
        <label className="label">Total usage limit</label>
        <input type="number" min="0" className="input" value={values.usageLimitTotal} onChange={(event) => setValues((c) => ({ ...c, usageLimitTotal: Number(event.target.value) }))} />
      </div>
      <div>
        <label className="label">Per-customer limit</label>
        <input type="number" min="0" className="input" value={values.usageLimitUser} onChange={(event) => setValues((c) => ({ ...c, usageLimitUser: Number(event.target.value) }))} />
      </div>
      <div>
        <label className="label">Ends at (optional)</label>
        <input type="date" className="input" value={values.endsAt} onChange={(event) => setValues((c) => ({ ...c, endsAt: event.target.value }))} />
      </div>
      {error ? <p className="text-xs text-[var(--danger)] sm:col-span-3">{error}</p> : null}
      <div className="sm:col-span-3">
        <button type="submit" className="btn" disabled={busy}>{busy ? "Creating…" : "Create coupon"}</button>
      </div>
    </form>
  );
}
