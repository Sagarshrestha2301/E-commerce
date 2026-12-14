"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { apiFetch, notifyCartUpdated } from "@/lib/client";

type Variant = {
  id: string;
  sku: string;
  options: {
    size: string | null;
    sizeCode: string | null;
    color: string | null;
    colorCode: string | null;
    colorHex: string | null;
    material: string | null;
  };
  price: { formatted: string };
  purchasable: boolean;
  availability: string;
};

export function AddToCart({
  variants,
  productName
}: {
  variants: Variant[];
  productName: string;
}) {
  const colors = useMemo(() => {
    const seen = new Map<string, { code: string; name: string; hex: string | null }>();
    for (const variant of variants) {
      if (variant.options.colorCode && !seen.has(variant.options.colorCode)) {
        seen.set(variant.options.colorCode, {
          code: variant.options.colorCode,
          name: variant.options.color ?? variant.options.colorCode,
          hex: variant.options.colorHex
        });
      }
    }
    return [...seen.values()];
  }, [variants]);

  const sizes = useMemo(() => {
    const seen = new Map<string, string>();
    for (const variant of variants) {
      if (variant.options.sizeCode && !seen.has(variant.options.sizeCode)) {
        seen.set(variant.options.sizeCode, variant.options.size ?? variant.options.sizeCode);
      }
    }
    return [...seen.entries()].map(([code, label]) => ({ code, label }));
  }, [variants]);

  const firstAvailable = variants.find((variant) => variant.purchasable) ?? variants[0];
  const [colorCode, setColorCode] = useState(firstAvailable?.options.colorCode ?? "");
  const [sizeCode, setSizeCode] = useState(firstAvailable?.options.sizeCode ?? "");
  const [quantity, setQuantity] = useState(1);
  const [status, setStatus] = useState<"idle" | "adding" | "added">("idle");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selected =
    variants.find(
      (variant) =>
        (variant.options.colorCode ?? "") === colorCode &&
        (variant.options.sizeCode ?? "") === sizeCode
    ) ?? null;

  function isSizeAvailable(size: string) {
    return variants.some(
      (variant) =>
        (variant.options.colorCode ?? "") === colorCode &&
        variant.options.sizeCode === size &&
        variant.purchasable
    );
  }

  async function add() {
    if (!selected) return;
    setStatus("adding");
    setError(null);
    try {
      await apiFetch("/api/v1/cart/items", {
        method: "POST",
        body: JSON.stringify({ variantId: selected.id, quantity })
      });
      setStatus("added");
      notifyCartUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add to bag");
      setStatus("idle");
    }
  }

  async function wishlist() {
    if (!selected) return;
    try {
      await apiFetch("/api/v1/wishlist", {
        method: "POST",
        body: JSON.stringify({ variantId: selected.id })
      });
      setError(null);
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in to save items");
    }
  }

  return (
    <div className="mt-6 space-y-5">
      {colors.length > 1 ? (
        <div>
          <p className="label">Colour: {selected?.options.color ?? colors[0]?.name}</p>
          <div className="flex flex-wrap gap-2">
            {colors.map((color) => (
              <button
                key={color.code}
                type="button"
                onClick={() => {
                  setColorCode(color.code);
                  setStatus("idle");
                }}
                aria-label={`Colour: ${color.name}`}
                aria-pressed={colorCode === color.code}
                className={`flex h-11 w-11 items-center justify-center rounded-full border-2 ${
                  colorCode === color.code
                    ? "border-[var(--text)]"
                    : "border-transparent hover:border-[var(--line-strong)]"
                }`}
              >
                <span
                  className="block h-7 w-7 rounded-full border border-black/10"
                  style={{ background: color.hex ?? "var(--surface-strong)" }}
                />
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {sizes.length > 1 ? (
        <div>
          <div className="flex items-center justify-between">
            <p className="label !mb-0">Size</p>
            <a
              href="#size-guide"
              className="inline-flex min-h-11 items-center text-[11px] underline decoration-[var(--line)]"
            >
              Size &amp; measurements
            </a>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {sizes.map((size) => {
              const available = isSizeAvailable(size.code);
              return (
                <button
                  key={size.code}
                  type="button"
                  aria-disabled={!available}
                  aria-label={`Size ${size.label}${available ? "" : " (out of stock)"}`}
                  onClick={() => {
                    if (!available) return;
                    setSizeCode(size.code);
                    setStatus("idle");
                  }}
                  aria-pressed={sizeCode === size.code}
                  className={`min-h-11 min-w-11 rounded-full border px-4 py-2 text-[13px] font-semibold ${
                    sizeCode === size.code
                      ? "border-[var(--action)] bg-[var(--action)] text-[var(--on-action)]"
                      : "border-[var(--line-strong)] bg-transparent text-[var(--text)] hover:border-[var(--text)]"
                  } ${!available ? "line-through opacity-50" : ""}`}
                >
                  {size.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="flex items-center gap-4">
        <div className="flex items-center rounded-full border border-[var(--line-strong)]">
          <button
            type="button"
            aria-label="Decrease quantity"
            className="min-h-11 min-w-11 px-3 py-2"
            onClick={() => setQuantity((value) => Math.max(1, value - 1))}
          >
            −
          </button>
          <span key={quantity} className="count-bump w-8 text-center text-sm tabular-nums">
            {quantity}
          </span>
          <button
            type="button"
            aria-label="Increase quantity"
            className="min-h-11 min-w-11 px-3 py-2"
            onClick={() => setQuantity((value) => Math.min(20, value + 1))}
          >
            +
          </button>
        </div>
        <p className="text-lg">{selected?.price.formatted}</p>
      </div>

      {selected && !selected.purchasable ? (
        <p className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--danger)]">
          <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <circle cx="8" cy="8" r="6.2" />
            <path d="m4.4 11.6 7.2-7.2" />
          </svg>
          This combination is out of stock
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-xs text-[var(--danger)]">
          {error}
        </p>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          className="btn flex-1"
          disabled={!selected?.purchasable || status === "adding"}
          onClick={add}
        >
          {status === "adding" ? (
            <>
              <span className="spinner" aria-hidden="true" />
              Adding…
            </>
          ) : status === "added" ? (
            <>
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="check-icon h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m5 12.5 4.5 4.5L19 7.5" />
              </svg>
              Added to bag
            </>
          ) : (
            `Add ${productName} to bag`
          )}
        </button>
        <button
          type="button"
          className="btn btn-outline"
          disabled={!selected}
          aria-label={saved ? "Saved to wishlist" : "Save to wishlist"}
          onClick={wishlist}
        >
          {saved ? "Saved" : "Save"}
        </button>
      </div>

      <p role="status" aria-live="polite" className="sr-only">
        {status === "added" ? `${productName} added to your bag` : ""}
      </p>

      {status === "added" ? (
        <Link
          href="/cart"
          className="flex min-h-11 items-center justify-center text-xs underline decoration-[var(--line)]"
        >
          View bag and checkout
        </Link>
      ) : null}
    </div>
  );
}
