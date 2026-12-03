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

export function WishlistClient() {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);

  async function load() {
    try {
      const result = await apiFetch<{ data: Item[] }>("/api/v1/wishlist");
      setItems(result.data);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load your saved items");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function remove(item: Item) {
    await apiFetch("/api/v1/wishlist", {
      method: "DELETE",
      body: JSON.stringify({ variantId: item.variantId })
    }).catch(() => null);
    setItems((current) => current.filter((entry) => entry.variantId !== item.variantId));
  }

  async function addToBag(item: Item) {
    try {
      await apiFetch("/api/v1/cart/items", {
        method: "POST",
        body: JSON.stringify({ variantId: item.variantId, quantity: 1 })
      });
      notifyCartUpdated();
      setMessage(`${item.productName} added to your bag.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not add to bag");
    }
  }

  if (loading) return <p className="py-16 text-center text-sm text-[var(--muted)]">Loading saved pieces…</p>;

  if (!items.length) {
    return (
      <div className="border border-dashed border-[var(--line)] px-6 py-20 text-center">
        <p className="text-2xl">Nothing saved yet.</p>
        <p className="mt-2 text-sm text-[var(--muted)]">Tap “Save” on a product to keep it here.</p>
        <Link href="/shop" className="btn mt-7">Browse the collection</Link>
      </div>
    );
  }

  return (
    <div>
      {message ? <p className="mb-4 border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs">{message}</p> : null}
      <div className="stagger grid grid-cols-2 gap-6 md:grid-cols-4">
        {items.map((item) => (
          <article key={item.variantId}>
            <Link href={`/product/${item.productSlug}`}>
              <div className="aspect-[3/4] overflow-hidden bg-[var(--surface)]">
                {item.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.image} alt={item.productName} className="h-full w-full object-cover" />
                ) : null}
              </div>
            </Link>
            <p className="mt-2 text-sm">{item.productName}</p>
            <p className="text-[11px] text-[var(--muted)]">
              {[item.options.size, item.options.color].filter(Boolean).join(" · ")}
            </p>
            <p className="mt-1 text-sm">
              NPR {(item.pricePaisa / 100).toLocaleString("en-NP", { minimumFractionDigits: 2 })}
            </p>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                className="btn btn-outline flex-1 !px-2 !py-1.5 !text-[10px]"
                disabled={!item.isAvailable}
                onClick={() => addToBag(item)}
              >
                {item.isAvailable ? "Add to bag" : "Sold out"}
              </button>
              <button
                type="button"
                className="btn btn-ghost !px-2 !py-1.5 !text-[10px]"
                onClick={() => remove(item)}
              >
                Remove
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
