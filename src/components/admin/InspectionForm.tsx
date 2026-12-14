"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "@/lib/client";

type Item = {
  id: number;
  productName: string;
  quantity: number;
  restockQuantity: number;
};

export function InspectionForm({ returnId, items }: { returnId: string; items: Item[] }) {
  const router = useRouter();
  const [values, setValues] = useState(
    Object.fromEntries(
      items.map((item) => [
        item.id,
        {
          inspectionResult: "resellable",
          restockQuantity: item.quantity,
          adminNote: ""
        }
      ])
    ) as Record<number, { inspectionResult: string; restockQuantity: number; adminNote: string }>
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/api/v1/admin/returns/${returnId}/inspect`, {
        method: "POST",
        body: JSON.stringify({
          items: items.map((item) => ({
            returnItemId: item.id,
            inspectionResult: values[item.id].inspectionResult,
            restockQuantity: Number(values[item.id].restockQuantity),
            adminNote: values[item.id].adminNote || null
          }))
        })
      });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record inspection");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 border border-[var(--line)] bg-raised p-4">
      <h3 className="text-lg">Record inspection</h3>
      <p className="text-[11px] text-[var(--muted)]">
        Only the restock quantity increases on-hand stock. Damaged or defective items should not be restocked.
      </p>
      {items.map((item) => (
        <div key={item.id} className="grid gap-2 border-t border-[var(--line)] pt-3 sm:grid-cols-[1fr_160px_110px]">
          <div>
            <p className="text-sm">{item.productName}</p>
            <p className="text-[10px] text-[var(--muted)]">Returned {item.quantity}</p>
            <label className="sr-only" htmlFor={`inspect-note-${item.id}`}>
              Inspection note for {item.productName}
            </label>
            <input
              id={`inspect-note-${item.id}`}
              className="input mt-1"
              placeholder="Inspection note"
              value={values[item.id].adminNote}
              onChange={(event) =>
                setValues((current) => ({
                  ...current,
                  [item.id]: { ...current[item.id], adminNote: event.target.value }
                }))
              }
            />
          </div>
          <div>
            <label className="label" htmlFor={`inspect-result-${item.id}`}>
              Result
            </label>
            <select
              id={`inspect-result-${item.id}`}
              className="select"
              value={values[item.id].inspectionResult}
              onChange={(event) =>
                setValues((current) => ({
                  ...current,
                  [item.id]: { ...current[item.id], inspectionResult: event.target.value }
                }))
              }
            >
              <option value="resellable">Resellable</option>
              <option value="damaged">Damaged</option>
              <option value="defective">Defective</option>
              <option value="unknown">Unknown</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor={`inspect-restock-${item.id}`}>
              Restock
            </label>
            <input
              id={`inspect-restock-${item.id}`}
              type="number"
              min="0"
              max={item.quantity}
              className="input"
              aria-describedby={`inspect-restock-hint-${item.id}`}
              value={values[item.id].restockQuantity}
              onChange={(event) =>
                setValues((current) => ({
                  ...current,
                  [item.id]: { ...current[item.id], restockQuantity: Number(event.target.value) }
                }))
              }
            />
            <p id={`inspect-restock-hint-${item.id}`} className="mt-1 text-[10px] text-[var(--muted)]">
              Max {item.quantity}
            </p>
          </div>
        </div>
      ))}
      {error ? (
        <p role="alert" className="text-xs text-[var(--danger)]">
          {error}
        </p>
      ) : null}
      <button type="submit" className="btn" disabled={busy}>
        {busy ? "Saving…" : "Complete inspection"}
      </button>
    </form>
  );
}
