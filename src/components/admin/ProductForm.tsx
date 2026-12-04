"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "@/lib/client";

type Category = { id: string; name: string };
type Audience = { code: string; name: string };

export type ProductFormValues = {
  name: string;
  slug: string;
  shortDescription: string | null;
  description: string | null;
  brandLabel: string | null;
  fabricDetails: string | null;
  fitDescription: string | null;
  careInstructions: string | null;
  measurementGuide: string | null;
  manufacturer: string | null;
  countryOfOrigin: string | null;
  warrantyDetails: string | null;
  basePricePaisa: number;
  compareAtPaisa: number | null;
  status: "draft" | "active" | "archived";
  categoryIds: string[];
  audienceCodes: string[];
};

export function ProductForm({
  productId,
  initial,
  categories,
  audiences
}: {
  productId?: string;
  initial?: ProductFormValues;
  categories: Category[];
  audiences: Audience[];
}) {
  const router = useRouter();
  const [values, setValues] = useState({
    name: initial?.name ?? "",
    slug: initial?.slug ?? "",
    shortDescription: initial?.shortDescription ?? "",
    description: initial?.description ?? "",
    brandLabel: initial?.brandLabel ?? "AARAM",
    fabricDetails: initial?.fabricDetails ?? "",
    fitDescription: initial?.fitDescription ?? "",
    careInstructions: initial?.careInstructions ?? "",
    measurementGuide: initial?.measurementGuide ?? "",
    manufacturer: initial?.manufacturer ?? "",
    countryOfOrigin: initial?.countryOfOrigin ?? "Nepal",
    warrantyDetails: initial?.warrantyDetails ?? "",
    basePrice: initial ? initial.basePricePaisa / 100 : 0,
    compareAt: initial?.compareAtPaisa ? initial.compareAtPaisa / 100 : 0,
    status: initial?.status ?? "draft",
    categoryIds: initial?.categoryIds ?? [] as string[],
    audienceCodes: initial?.audienceCodes ?? [] as string[]
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function set<K extends keyof typeof values>(key: K, value: (typeof values)[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function toggle(list: string[], value: string) {
    return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const payload = {
        name: values.name,
        slug: values.slug,
        shortDescription: values.shortDescription || null,
        description: values.description || null,
        brandLabel: values.brandLabel || null,
        fabricDetails: values.fabricDetails || null,
        fitDescription: values.fitDescription || null,
        careInstructions: values.careInstructions || null,
        measurementGuide: values.measurementGuide || null,
        manufacturer: values.manufacturer || null,
        countryOfOrigin: values.countryOfOrigin || null,
        warrantyDetails: values.warrantyDetails || null,
        basePricePaisa: Math.round(Number(values.basePrice) * 100),
        compareAtPaisa: values.compareAt ? Math.round(Number(values.compareAt) * 100) : null,
        status: values.status,
        categoryIds: values.categoryIds,
        audienceCodes: values.audienceCodes
      };
      if (productId) {
        await apiFetch(`/api/v1/admin/products/${productId}`, { method: "PATCH", body: JSON.stringify(payload) });
        router.refresh();
      } else {
        const result = await apiFetch<{ data: { id: string } }>("/api/v1/admin/products", {
          method: "POST",
          body: JSON.stringify(payload)
        });
        router.push(`/admin/products/${result.data.id}`);
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the product");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-5 lg:grid-cols-[1fr_300px]">
      <div className="space-y-5">
        <section className="card space-y-3 p-5">
          <h2 className="text-lg">Basics</h2>
          <div>
            <label className="label" htmlFor="p-name">Product name</label>
            <input id="p-name" className="input" required value={values.name} onChange={(event) => set("name", event.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="p-slug">URL slug</label>
            <input
              id="p-slug"
              className="input"
              required
              pattern="[a-z0-9-]+"
              aria-describedby="p-slug-hint"
              value={values.slug}
              onChange={(event) => set("slug", event.target.value)}
            />
            <p id="p-slug-hint" className="mt-1 text-[10px] text-[var(--muted)]">
              Lowercase letters, numbers and hyphens. This is the public product URL.
            </p>
          </div>
          <div>
            <label className="label" htmlFor="p-short">Short description</label>
            <textarea id="p-short" className="textarea" rows={2} maxLength={500} value={values.shortDescription} onChange={(event) => set("shortDescription", event.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="p-desc">Description</label>
            <textarea id="p-desc" className="textarea" rows={5} value={values.description} onChange={(event) => set("description", event.target.value)} />
          </div>
        </section>

        <section className="card space-y-3 p-5">
          <h2 className="text-lg">Product information</h2>
          {[
            ["fabricDetails", "Fabric & material"],
            ["fitDescription", "Fit"],
            ["measurementGuide", "Measurements & size guide"],
            ["careInstructions", "Care instructions"],
            ["manufacturer", "Manufacturer"],
            ["countryOfOrigin", "Country of origin"],
            ["warrantyDetails", "Warranty / guarantee"]
          ].map(([key, label]) => (
            <div key={key}>
              <label className="label" htmlFor={`p-${key}`}>{label}</label>
              <textarea
                id={`p-${key}`}
                className="textarea"
                rows={2}
                value={values[key as keyof typeof values] as string}
                onChange={(event) => set(key as never, event.target.value as never)}
              />
            </div>
          ))}
        </section>
      </div>

      <aside className="space-y-5">
        <section className="card space-y-3 p-5">
          <h2 className="text-lg">Pricing</h2>
          <div>
            <label className="label" htmlFor="p-price">Base price (NPR)</label>
            <input id="p-price" type="number" min="0" step="0.01" className="input" required value={values.basePrice} onChange={(event) => set("basePrice", Number(event.target.value))} />
            <p className="mt-1 text-[10px] text-[var(--muted)]">Entered in rupees; stored as paisa. Prices are tax-inclusive.</p>
          </div>
          <div>
            <label className="label" htmlFor="p-compare">Compare-at price (NPR)</label>
            <input id="p-compare" type="number" min="0" step="0.01" className="input" value={values.compareAt} onChange={(event) => set("compareAt", Number(event.target.value))} />
          </div>
          <div>
            <label className="label" htmlFor="p-status">Status</label>
            <select id="p-status" className="select" value={values.status} onChange={(event) => set("status", event.target.value as typeof values.status)}>
              <option value="draft">Draft</option>
              <option value="active">Active (publish)</option>
              <option value="archived">Archived</option>
            </select>
          </div>
        </section>

        <section className="card space-y-2 p-5">
          <h2 className="text-lg">Categories</h2>
          {categories.map((category) => (
            <label key={category.id} className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={values.categoryIds.includes(category.id)}
                onChange={() => set("categoryIds", toggle(values.categoryIds, category.id))}
              />
              {category.name}
            </label>
          ))}
        </section>

        <section className="card space-y-2 p-5">
          <h2 className="text-lg">Audiences</h2>
          {audiences.map((audience) => (
            <label key={audience.code} className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={values.audienceCodes.includes(audience.code)}
                onChange={() => set("audienceCodes", toggle(values.audienceCodes, audience.code))}
              />
              {audience.name}
            </label>
          ))}
        </section>

        {error ? (
          <p
            role="alert"
            className="border border-[var(--danger)] px-3 py-2 text-xs text-[var(--danger)]"
          >
            {error}
          </p>
        ) : null}
        <button type="submit" className="btn w-full" disabled={busy} aria-busy={busy || undefined}>
          {busy ? "Saving…" : productId ? "Save product" : "Create product"}
        </button>
        <p className="text-[10px] leading-4 text-[var(--muted)]">
          Saving applies the changes immediately. Publishing still needs at least one in-stock
          variant.
        </p>
      </aside>
    </form>
  );
}
