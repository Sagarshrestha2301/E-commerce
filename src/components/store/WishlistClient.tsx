"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch, notifyCartUpdated } from "@/lib/client";

type Item = {
  variantId: string;
  productSlug: string;
  productName: string;
  image: string | null;
  pricePaisa: number;
  options: { size: string | null; color: string | null };
  isAvailable: boolean;
};

function optionLabel(item: Item) {
  return [item.options.size, item.options.color].filter(Boolean).join(" · ");
}

export function WishlistClient() {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const result = await apiFetch<{ data: Item[] }>("/api/v1/wishlist");
      setItems(result.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "We could not load your saved pieces.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function remove(item: Item) {
    setNotice(null);
    setError(null);
    try {
      await apiFetch("/api/v1/wishlist", {
        method: "DELETE",
        body: JSON.stringify({ variantId: item.variantId })
      });
      setItems((current) => current.filter((entry) => entry.variantId !== item.variantId));
      setNotice(`${item.productName} removed from your wishlist.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove that piece. Try again.");
    }
  }

  async function addToBag(item: Item) {
    setNotice(null);
    setError(null);
    try {
      await apiFetch("/api/v1/cart/items", {
        method: "POST",
        body: JSON.stringify({ variantId: item.variantId, quantity: 1 })
      });
      notifyCartUpdated();
      setNotice(`${item.productName} added to your bag.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add that piece to your bag.");
    }
  }

  if (loading) {
    return (
      <p role="status" className="py-16 text-center text-sm text-[var(--muted)]">
        Loading saved pieces…
      </p>
    );
  }

  if (error && !items.length) {
    return (
      <div className="border border-[var(--danger)] px-6 py-12 text-center">
        <p role="alert" className="text-sm text-[var(--danger)]">
          {error}
        </p>
        <button type="button" className="btn btn-outline mt-6" onClick={load}>
          Try again
        </button>
      </div>
    );
  }

  if (!items.length) {
    return (
      <div className="border border-dashed border-[var(--line)] px-6 py-20 text-center">
        <p className="text-2xl">Nothing saved yet.</p>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Use “Save” on a product to keep it here. Availability is checked again when you add it to
          your bag.
        </p>
        <Link href="/shop" className="btn mt-7">
          Browse the collection
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div aria-live="polite">
        {notice ? (
          <p role="status" className="mb-4 border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs">
            {notice}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="mb-4 border border-[var(--danger)] px-3 py-2 text-xs text-[var(--danger)]">
            {error}
          </p>
        ) : null}
      </div>
      <ul className="stagger grid grid-cols-2 gap-6 md:grid-cols-4">
        {items.map((item) => (
          <li key={item.variantId}>
            <Link href={`/product/${item.productSlug}`} className="group block">
              <div className="aspect-[3/4] overflow-hidden bg-[var(--surface)]">
                {item.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.image}
                    alt=""
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                ) : null}
              </div>
              <span className="sr-only">
                View {item.productName}
                {optionLabel(item) ? `, ${optionLabel(item)}` : ""}
              </span>
            </Link>
            <p className="mt-2 text-sm">{item.productName}</p>
            {optionLabel(item) ? (
              <p className="text-[11.5px] text-[var(--muted)]">{optionLabel(item)}</p>
            ) : null}
            <p className="mt-1 text-sm">
              NPR {(item.pricePaisa / 100).toLocaleString("en-NP", { minimumFractionDigits: 2 })}
            </p>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                className="btn btn-outline flex-1 !px-2 !text-[11px]"
                disabled={!item.isAvailable}
                aria-label={
                  item.isAvailable
                    ? `Add ${item.productName}${optionLabel(item) ? `, ${optionLabel(item)}` : ""} to bag`
                    : `${item.productName}${optionLabel(item) ? `, ${optionLabel(item)}` : ""} is sold out`
                }
                onClick={() => addToBag(item)}
              >
                {item.isAvailable ? "Add to bag" : "Sold out"}
              </button>
              <button
                type="button"
                className="btn btn-ghost !px-2 !text-[11px]"
                aria-label={`Remove ${item.productName}${optionLabel(item) ? `, ${optionLabel(item)}` : ""} from wishlist`}
                onClick={() => remove(item)}
              >
                Remove
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
