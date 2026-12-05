"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { apiFetch, notifyCartUpdated } from "@/lib/client";

type CartItem = {
  id: string;
  variantId: string;
  productSlug: string;
  productName: string;
  image: string | null;
  options: { size: string | null; color: string | null; material: string | null };
  quantity: number;
  unitPrice: { formatted: string };
  lineTotal: { formatted: string; amountPaisa: number };
  availableQuantity: number;
  isAvailable: boolean;
  warning: string | null;
};

type Cart = {
  items: CartItem[];
  subtotal: { formatted: string; amountPaisa: number };
  itemCount: number;
  checkoutReady: boolean;
};

export function CartClient() {
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const result = await apiFetch<{ data: Cart }>("/api/v1/cart");
      setCart(result.data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your bag");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function update(item: CartItem, quantity: number) {
    try {
      const result = await apiFetch<{ data: Cart }>(`/api/v1/cart/items/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ quantity })
      });
      setCart(result.data);
      notifyCartUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the bag");
    }
  }

  async function remove(item: CartItem) {
    try {
      const result = await apiFetch<{ data: Cart }>(`/api/v1/cart/items/${item.id}`, {
        method: "DELETE"
      });
      setCart(result.data);
      notifyCartUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove the item");
    }
  }

  if (loading) {
    return (
      <div role="status" className="py-24 text-center text-sm text-[var(--muted)]">
        Loading your bag…
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="border border-dashed border-[var(--line)] px-6 py-20 text-center">
        <p className="text-2xl">Your bag is empty.</p>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Pieces you add stay here until you check out.
        </p>
        <Link href="/shop" className="btn mt-7">Explore the collection</Link>
      </div>
    );
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_340px]">
      <div>
        {error ? (
          <p role="alert" className="mb-4 border border-[var(--danger)] px-3 py-2 text-xs text-[var(--danger)]">
            {error}
          </p>
        ) : null}
        <div className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
          {cart.items.map((item) => (
            <div key={item.id} className="flex gap-4 py-5">
              <Link href={`/product/${item.productSlug}`} className="group w-24 shrink-0">
                <div className="image-shell aspect-[3/4] overflow-hidden bg-[var(--surface)]">
                  {item.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.image} alt={item.productName} className="h-full w-full object-cover" />
                  ) : null}
                </div>
              </Link>
              <div className="flex flex-1 flex-col justify-between gap-2">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <Link
                        href={`/product/${item.productSlug}`}
                        className="text-sm underline decoration-transparent decoration-1 underline-offset-4 transition-colors hover:decoration-ink/40"
                      >
                        {item.productName}
                      </Link>
                      <p className="mt-1 text-[11px] uppercase tracking-[0.12em] text-[var(--muted)]">
                        {[item.options.size, item.options.color].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <p className="whitespace-nowrap text-sm">{item.lineTotal.formatted}</p>
                  </div>
                  {item.warning ? (
                    <p className="mt-2 text-[11px] text-[var(--danger)]">{item.warning}</p>
                  ) : null}
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center border border-[var(--line)] bg-[var(--card)]">
                    <button
                      type="button"
                      aria-label={`Decrease quantity of ${item.productName}`}
                      className="min-h-11 min-w-11 px-2.5 py-1 transition-colors hover:bg-[var(--surface-strong)]"
                      onClick={() => update(item, Math.max(0, item.quantity - 1))}
                    >
                      −
                    </button>
                    <span className="w-7 text-center text-xs">{item.quantity}</span>
                    <button
                      type="button"
                      aria-label={`Increase quantity of ${item.productName}`}
                      className="min-h-11 min-w-11 px-2.5 py-1 transition-colors hover:bg-[var(--surface-strong)]"
                      disabled={item.quantity >= Math.min(20, item.availableQuantity)}
                      onClick={() => update(item, item.quantity + 1)}
                    >
                      +
                    </button>
                  </div>
                  <button
                    type="button"
                    className="min-h-11 px-2 text-[10px] uppercase tracking-[0.14em] text-[var(--muted)] underline transition-colors hover:text-[var(--danger)]"
                    onClick={() => remove(item)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
        <Link
          href="/shop"
          className="mt-4 inline-flex min-h-11 items-center text-[11px] uppercase tracking-[0.14em] underline"
        >
          Continue shopping
        </Link>
      </div>

      <aside className="h-fit border border-[var(--line)] bg-[var(--card)] p-6 lg:sticky lg:top-28">
        <h2 className="text-xl">Order summary</h2>
        <dl className="mt-5 space-y-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-[var(--muted)]">
              Subtotal ({cart.itemCount} {cart.itemCount === 1 ? "item" : "items"})
            </dt>
            <dd>{cart.subtotal.formatted}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-[var(--muted)]">Delivery</dt>
            <dd className="text-[11px] uppercase tracking-[0.08em]">Calculated at checkout</dd>
          </div>
        </dl>
        <div className="mt-4 flex justify-between border-t border-[var(--line)] pt-4 text-base">
          <span>Estimated total</span>
          <span>{cart.subtotal.formatted}</span>
        </div>
        <p className="mt-2 text-[10px] text-[var(--muted)]">
          Prices include applicable taxes. Final delivery is confirmed at checkout.
        </p>
        {cart.checkoutReady ? (
          <Link href="/checkout" className="btn mt-6 w-full">Proceed to checkout</Link>
        ) : (
          <div className="mt-6 space-y-2">
            <button type="button" className="btn w-full" disabled>Proceed to checkout</button>
            <p className="text-[11px] text-[var(--danger)]">
              Please resolve the stock warnings above before continuing.
            </p>
          </div>
        )}
        <p className="mt-4 text-center text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">
          COD · eSewa · Khalti
        </p>
      </aside>
    </div>
  );
}
