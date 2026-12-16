"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ApiClientError, apiFetch, formatNpr, idempotencyKey } from "@/lib/client";

type Address = {
  id: string;
  label: string | null;
  recipientName: string;
  phone: string;
  province: string;
  district: string;
  municipality: string;
  wardNumber: string | null;
  streetAddress: string;
  landmark: string | null;
  isDefault: boolean;
};

type Zone = {
  id: string;
  name: string;
  district: string | null;
  feePaisa: number;
  fee: string;
  estimatedMinDays: number | null;
  estimatedMaxDays: number | null;
};

type CartLine = {
  id: string;
  productName: string;
  options: { size: string | null; color: string | null };
  quantity: number;
  lineTotal: { formatted: string };
  image: string | null;
  productSlug: string;
  isAvailable: boolean;
  warning: string | null;
};

type Quote = {
  items: Array<{ variantId: string; productName: string; quantity: number; lineTotalPaisa: number }>;
  subtotalPaisa: number;
  discountPaisa: number;
  deliveryFeePaisa: number;
  taxPaisa: number;
  grandTotalPaisa: number;
  deliveryZone: { id: string; name: string };
};

export function CheckoutForm() {
  const router = useRouter();
  const [bootstrap, setBootstrap] = useState<{
    cart: { items: CartLine[]; checkoutReady: boolean; itemCount: number };
    addresses: Address[];
    deliveryZones: Zone[];
  } | null>(null);
  const [addressId, setAddressId] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [couponApplied, setCouponApplied] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<"cod" | "esewa" | "khalti">("cod");
  const [customerNote, setCustomerNote] = useState("");
  const [terms, setTerms] = useState(false);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const keyRef = useRef(idempotencyKey("order"));

  async function loadBootstrap(selectId?: string) {
    const result = await apiFetch<{
      data: {
        cart: { items: CartLine[]; checkoutReady: boolean; itemCount: number };
        addresses: Address[];
        deliveryZones: Zone[];
      };
    }>("/api/v1/checkout/bootstrap");
    setBootstrap(result.data);
    const chosen =
      selectId ??
      result.data.addresses.find((address) => address.isDefault)?.id ??
      result.data.addresses[0]?.id ??
      "";
    setAddressId(chosen);
    if (!result.data.addresses.length) setShowAddressForm(true);
  }

  useEffect(() => {
    loadBootstrap().catch((error) =>
      setMessage(error instanceof Error ? error.message : "Could not load checkout")
    );
  }, []);

  async function calculateQuote(selectedAddress = addressId, selectedZone = zoneId) {
    if (!selectedAddress) return;
    setBusy(true);
    setMessage(null);
    try {
      const result = await apiFetch<{ data: Quote }>("/api/v1/checkout/quote", {
        method: "POST",
        body: JSON.stringify({
          addressId: selectedAddress,
          deliveryZoneId: selectedZone || null,
          couponCode: couponApplied,
          paymentMethod
        })
      });
      setQuote(result.data);
    } catch (error) {
      setQuote(null);
      setMessage(error instanceof Error ? error.message : "Could not calculate the total");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (addressId && bootstrap) {
      calculateQuote(addressId, zoneId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addressId, zoneId, paymentMethod, bootstrap]);

  async function applyCoupon(event: React.FormEvent) {
    event.preventDefault();
    const code = couponCode.trim();
    if (!code) {
      setCouponApplied(null);
      await calculateQuote();
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const result = await apiFetch<{ data: Quote }>("/api/v1/checkout/quote", {
        method: "POST",
        body: JSON.stringify({
          addressId,
          deliveryZoneId: zoneId || null,
          couponCode: code,
          paymentMethod
        })
      });
      setCouponApplied(code);
      setQuote(result.data);
    } catch (error) {
      setCouponApplied(null);
      setMessage(error instanceof Error ? error.message : "This coupon could not be applied");
    } finally {
      setBusy(false);
    }
  }

  async function placeOrder() {
    if (!quote || !addressId) return;
    setBusy(true);
    setMessage(null);
    try {
      const result = await apiFetch<{
        data: {
          orderId: string;
          orderNumber: string;
          payment: { id: string; method: string; status: string };
          nextAction: string;
        };
      }>("/api/v1/checkout/orders", {
        method: "POST",
        headers: { "Idempotency-Key": keyRef.current },
        body: JSON.stringify({
          addressId,
          deliveryZoneId: zoneId || null,
          couponCode: couponApplied,
          paymentMethod,
          customerNote: customerNote || null,
          expectedGrandTotalPaisa: quote.grandTotalPaisa,
          termsAccepted: true
        })
      });
      if (result.data.nextAction === "pay") {
        const attempt = await apiFetch<{ data: { checkoutUrl: string } }>(
          `/api/v1/payments/${result.data.payment.id}/attempts`,
          { method: "POST", body: JSON.stringify({}) }
        );
        window.location.href = attempt.data.checkoutUrl;
        return;
      }
      router.push(`/account/orders/${result.data.orderId}?placed=1`);
      router.refresh();
    } catch (error) {
      keyRef.current = idempotencyKey("order");
      if (error instanceof ApiClientError && error.code === "PRICE_CHANGED") {
        await calculateQuote();
        setMessage(error.message);
        return;
      }
      setMessage(error instanceof Error ? error.message : "Could not place the order");
      setBusy(false);
    }
  }

  if (!bootstrap) {
    return (
      <p className="py-20 text-center text-sm text-[var(--muted)]">
        {message ?? "Preparing checkout…"}
      </p>
    );
  }

  if (bootstrap.cart.items.length === 0) {
    return (
      <div className="border border-dashed border-[var(--line)] px-6 py-16 text-center">
        <p className="text-2xl">Your bag is empty.</p>
        <Link href="/shop" className="btn mt-6">Explore the collection</Link>
      </div>
    );
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_360px]">
      <div className="space-y-8">
        <section>
          <div className="flex items-center justify-between">
            <h2 className="text-xl">1. Delivery address</h2>
            <button
              type="button"
              className="inline-flex min-h-11 items-center text-[11px] underline"
              onClick={() => setShowAddressForm((value) => !value)}
            >
              {showAddressForm ? "Use saved address" : "Add new address"}
            </button>
          </div>

          {!showAddressForm ? (
            <div className="mt-4 space-y-2">
              {bootstrap.addresses.map((address) => (
                <label
                  key={address.id}
                  className={`flex cursor-pointer gap-3 border p-4 ${
                    addressId === address.id ? "border-[var(--foreground)] bg-[var(--card)]" : "border-[var(--line)]"
                  }`}
                >
                  <input
                    type="radio"
                    name="address"
                    value={address.id}
                    checked={addressId === address.id}
                    onChange={() => setAddressId(address.id)}
                    className="mt-1"
                  />
                  <span className="text-sm">
                    <span className="block">{address.recipientName} · {address.phone}</span>
                    <span className="mt-0.5 block text-[13px] text-[var(--muted)]">
                      {address.streetAddress}, {address.municipality}, {address.district}, {address.province}
                      {address.wardNumber ? ` (Ward ${address.wardNumber})` : ""}
                    </span>
                    {address.label ? <span className="badge mt-2">{address.label}</span> : null}
                  </span>
                </label>
              ))}
            </div>
          ) : (
            <NewAddressForm
              onCreated={async (id) => {
                setShowAddressForm(false);
                await loadBootstrap(id);
              }}
              onCancel={bootstrap.addresses.length ? () => setShowAddressForm(false) : undefined}
            />
          )}
        </section>

        <section>
          <h2 className="text-xl">2. Delivery</h2>
          <label className="label mt-4" htmlFor="zone">Delivery zone</label>
          <select
            id="zone"
            className="select"
            value={zoneId}
            onChange={(event) => setZoneId(event.target.value)}
          >
            <option value="">Select automatically from my address</option>
            {bootstrap.deliveryZones.map((zone) => (
              <option key={zone.id} value={zone.id}>
                {zone.name} — {zone.fee}
                {zone.estimatedMinDays ? ` · ${zone.estimatedMinDays}–${zone.estimatedMaxDays} days` : ""}
              </option>
            ))}
          </select>
          {quote?.deliveryZone ? (
            <p className="mt-2 text-[11px] text-[var(--muted)]">
              Chosen zone: {quote.deliveryZone.name}
            </p>
          ) : null}
        </section>

        <section>
          <h2 className="text-xl">3. Payment</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              ["cod", "Cash on Delivery", "Pay the courier when your order arrives"],
              ["esewa", "eSewa", "Pay securely with your eSewa wallet"],
              ["khalti", "Khalti", "Pay securely with your Khalti wallet"]
            ].map(([value, title, detail]) => (
              <label
                key={value}
                className={`cursor-pointer border p-4 ${
                  paymentMethod === value ? "border-[var(--foreground)] bg-[var(--card)]" : "border-[var(--line)]"
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  value={value}
                  checked={paymentMethod === value}
                  onChange={() => setPaymentMethod(value as typeof paymentMethod)}
                  className="mr-2"
                />
                <span className="text-sm">{title}</span>
                <span className="mt-1 block text-[11px] leading-5 text-[var(--muted)]">{detail}</span>
              </label>
            ))}
          </div>
          {paymentMethod === "cod" ? (
            <p className="mt-3 text-[11px] text-[var(--muted)]">
              COD orders require a quick confirmation on the next screen before dispatch.
            </p>
          ) : null}
        </section>

        <section>
          <label className="label" htmlFor="note">Delivery note (optional)</label>
          <textarea
            id="note"
            className="textarea"
            rows={3}
            maxLength={1000}
            placeholder="Landmark, preferred delivery time, or anything the courier should know"
            value={customerNote}
            onChange={(event) => setCustomerNote(event.target.value)}
          />
        </section>

        <label className="flex items-start gap-3 border border-[var(--line)] bg-[var(--card)] p-4 text-[12px] leading-6">
          <input
            type="checkbox"
            checked={terms}
            onChange={(event) => setTerms(event.target.checked)}
            className="mt-1"
          />
          <span>
            I agree to the{" "}
            <Link href="/policies/terms" className="underline">terms</Link>,{" "}
            <Link href="/policies/returns-exchanges" className="underline">returns and exchange policy</Link> and{" "}
            <Link href="/policies/privacy" className="underline">privacy policy</Link>. I understand
            that voluntary size exchanges are available within 3 days of delivery and that statutory
            remedies remain unaffected.
          </span>
        </label>
      </div>

      <aside className="h-fit border border-[var(--line)] bg-[var(--card)] p-6 lg:sticky lg:top-28">
        <h2 className="text-xl">Your order</h2>
        <div
          className="mt-4 max-h-64 space-y-3 overflow-auto pr-1"
          tabIndex={0}
          role="region"
          aria-label="Items in this order"
        >
          {bootstrap.cart.items.map((item) => (
            <div key={item.id} className="flex justify-between gap-3 text-xs">
              <div>
                <p>{item.productName} × {item.quantity}</p>
                <p className="text-[10px] text-[var(--muted)]">
                  {[item.options.size, item.options.color].filter(Boolean).join(" · ")}
                </p>
                {item.warning ? <p className="text-[10px] text-[var(--danger)]">{item.warning}</p> : null}
              </div>
              <p>{item.lineTotal.formatted}</p>
            </div>
          ))}
        </div>

        <form onSubmit={applyCoupon} className="mt-5 border-t border-[var(--line)] pt-4">
          <label className="label" htmlFor="coupon">Coupon code</label>
          <div className="flex gap-2">
            <input
              id="coupon"
              className="input"
              value={couponCode}
              onChange={(event) => setCouponCode(event.target.value.toUpperCase())}
              placeholder="WELCOME10"
            />
            <button type="submit" className="btn btn-outline !px-3" disabled={busy}>
              Apply
            </button>
          </div>
          {couponApplied ? (
            <p className="mt-2 text-[11px] text-[var(--success)]">Coupon {couponApplied} applied.</p>
          ) : null}
        </form>

        {!quote ? (
          <p role="status" className="mt-4 text-[11px] text-[var(--muted)]">
            Calculating delivery and total…
          </p>
        ) : null}
        <dl
          aria-busy={!quote}
          className="mt-5 space-y-2 border-t border-[var(--line)] pt-4 text-sm"
        >
          <div className="flex justify-between">
            <dt className="text-[var(--muted)]">Subtotal</dt>
            <dd>{quote ? formatNpr(quote.subtotalPaisa) : "—"}</dd>
          </div>
          {quote && quote.discountPaisa > 0 ? (
            <div className="flex justify-between text-[var(--success)]">
              <dt>Discount</dt>
              <dd>− NPR {(quote.discountPaisa / 100).toLocaleString("en-NP", { minimumFractionDigits: 2 })}</dd>
            </div>
          ) : null}
          <div className="flex justify-between">
            <dt className="text-[var(--muted)]">Delivery</dt>
            <dd>{quote ? formatNpr(quote.deliveryFeePaisa) : "—"}</dd>
          </div>
          <div className="flex justify-between border-t border-[var(--line)] pt-3 text-base">
            <dt>Total</dt>
            <dd>{quote ? formatNpr(quote.grandTotalPaisa) : "—"}</dd>
          </div>
        </dl>
        <p className="mt-1 text-[10px] text-[var(--muted)]">Includes applicable taxes.</p>

        {message ? (
          <p role="alert" className="mt-3 text-[11px] text-[var(--danger)]">
            {message}
          </p>
        ) : null}
        {!bootstrap.cart.checkoutReady ? (
          <p className="mt-3 text-[11px] text-[var(--danger)]">
            Some items are no longer available. Please update your bag.
          </p>
        ) : null}

        <button
          type="button"
          className="btn mt-5 w-full"
          disabled={!quote || !terms || busy || !bootstrap.cart.checkoutReady}
          onClick={placeOrder}
        >
          {busy ? "Placing order…" : "Place order"}
        </button>
        {!terms ? (
          <p className="mt-2 text-[11px] text-[var(--muted)]">
            Agree to the terms above to place your order.
          </p>
        ) : null}
        <p className="mt-3 text-center text-[10px] text-[var(--muted)]">
          Your order is recalculated and stock is reserved on the server.
        </p>
      </aside>
    </div>
  );
}

function NewAddressForm({
  onCreated,
  onCancel
}: {
  onCreated: (id: string) => Promise<void>;
  onCancel?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    try {
      const result = await apiFetch<{ data: { id: string } }>("/api/v1/users/me/addresses", {
        method: "POST",
        body: JSON.stringify({
          label: form.get("label") || null,
          recipientName: form.get("recipientName"),
          phone: form.get("phone"),
          province: form.get("province"),
          district: form.get("district"),
          municipality: form.get("municipality"),
          wardNumber: form.get("wardNumber") || null,
          streetAddress: form.get("streetAddress"),
          landmark: form.get("landmark") || null,
          deliveryNotes: form.get("deliveryNotes") || null,
          isDefault: true
        })
      });
      await onCreated(result.data.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the address");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-4 grid gap-3 border border-[var(--line)] bg-[var(--card)] p-4 sm:grid-cols-2">
      <div>
        <label className="label" htmlFor="recipientName">Recipient name</label>
        <input id="recipientName" name="recipientName" className="input" required />
      </div>
      <div>
        <label className="label" htmlFor="addressPhone">Mobile number</label>
        <input id="addressPhone" name="phone" className="input" inputMode="tel" placeholder="98XXXXXXXX" required />
      </div>
      <div>
        <label className="label" htmlFor="province">Province</label>
        <input id="province" name="province" className="input" placeholder="Bagmati" required />
      </div>
      <div>
        <label className="label" htmlFor="district">District</label>
        <input id="district" name="district" className="input" placeholder="Kathmandu" required />
      </div>
      <div>
        <label className="label" htmlFor="municipality">Municipality</label>
        <input id="municipality" name="municipality" className="input" required />
      </div>
      <div>
        <label className="label" htmlFor="wardNumber">Ward</label>
        <input id="wardNumber" name="wardNumber" className="input" />
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="streetAddress">Street / tole</label>
        <input id="streetAddress" name="streetAddress" className="input" required />
      </div>
      <div>
        <label className="label" htmlFor="landmark">Landmark</label>
        <input id="landmark" name="landmark" className="input" />
      </div>
      <div>
        <label className="label" htmlFor="addressLabel">Label</label>
        <input id="addressLabel" name="label" className="input" placeholder="Home, office…" />
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="addressNotes">Delivery instructions</label>
        <textarea id="addressNotes" name="deliveryNotes" className="textarea" rows={2} />
      </div>
      {error ? (
        <p role="alert" className="text-xs text-[var(--danger)] sm:col-span-2">
          {error}
        </p>
      ) : null}
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" className="btn" disabled={busy}>
          {busy ? "Saving…" : "Save address"}
        </button>
        {onCancel ? (
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            Cancel
          </button>
        ) : null}
      </div>
    </form>
  );
}
