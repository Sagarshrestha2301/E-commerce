"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "@/lib/client";

export function VariantForm({
  productId,
  sizes,
  colors,
  materials,
  baseSku
}: {
  productId: string;
  sizes: Array<{ code: string; label: string }>;
  colors: Array<{ code: string; name: string }>;
  materials: Array<{ code: string; name: string }>;
  baseSku: string;
}) {
  const router = useRouter();
  const [values, setValues] = useState({
    sizeCode: "",
    colorCode: "",
    materialCode: "",
    sku: "",
    priceOverride: "",
    initialStock: 0
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function suggestSku() {
    const parts = [baseSku, values.colorCode, values.sizeCode].filter(Boolean).join("-").toUpperCase();
    setValues((current) => ({ ...current, sku: parts }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/api/v1/admin/products/${productId}/variants`, {
        method: "POST",
        body: JSON.stringify({
          sku: values.sku,
          sizeCode: values.sizeCode || null,
          colorCode: values.colorCode || null,
          materialCode: values.materialCode || null,
          priceOverridePaisa: values.priceOverride ? Math.round(Number(values.priceOverride) * 100) : null,
          initialStock: Number(values.initialStock)
        })
      });
      setValues({ sizeCode: "", colorCode: "", materialCode: "", sku: "", priceOverride: "", initialStock: 0 });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the variant");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3 border border-[var(--line)] bg-[var(--card)] p-4 sm:grid-cols-3">
      <div>
        <label className="label" htmlFor="variant-size">
          Size
        </label>
        <select
          id="variant-size"
          className="select"
          value={values.sizeCode}
          onChange={(event) => setValues((c) => ({ ...c, sizeCode: event.target.value }))}
        >
          <option value="">None</option>
          {sizes.map((size) => (
            <option key={size.code} value={size.code}>
              {size.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="variant-colour">
          Colour
        </label>
        <select
          id="variant-colour"
          className="select"
          value={values.colorCode}
          onChange={(event) => setValues((c) => ({ ...c, colorCode: event.target.value }))}
        >
          <option value="">None</option>
          {colors.map((color) => (
            <option key={color.code} value={color.code}>
              {color.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="variant-material">
          Material
        </label>
        <select
          id="variant-material"
          className="select"
          value={values.materialCode}
          onChange={(event) => setValues((c) => ({ ...c, materialCode: event.target.value }))}
        >
          <option value="">None</option>
          {materials.map((material) => (
            <option key={material.code} value={material.code}>
              {material.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="variant-sku">
          SKU
        </label>
        <div className="flex gap-2">
          <input
            id="variant-sku"
            className="input"
            required
            autoComplete="off"
            value={values.sku}
            onChange={(event) => setValues((c) => ({ ...c, sku: event.target.value }))}
          />
          <button type="button" className="btn btn-ghost !px-2" onClick={suggestSku}>
            Suggest
          </button>
        </div>
      </div>
      <div>
        <label className="label" htmlFor="variant-price">
          Price override (NPR, optional)
        </label>
        <input
          id="variant-price"
          type="number"
          min="0"
          step="0.01"
          className="input"
          value={values.priceOverride}
          onChange={(event) => setValues((c) => ({ ...c, priceOverride: event.target.value }))}
        />
      </div>
      <div>
        <label className="label" htmlFor="variant-stock">
          Initial stock
        </label>
        <input
          id="variant-stock"
          type="number"
          min="0"
          className="input"
          required
          value={values.initialStock}
          onChange={(event) => setValues((c) => ({ ...c, initialStock: Number(event.target.value) }))}
        />
      </div>
      {error ? (
        <p role="alert" className="text-xs text-[var(--danger)] sm:col-span-3">
          {error}
        </p>
      ) : null}
      <div className="sm:col-span-3">
        <button type="submit" className="btn" disabled={busy}>{busy ? "Adding…" : "Add variant"}</button>
      </div>
    </form>
  );
}
