import type { Metadata } from "next";

export const metadata: Metadata = { title: "Shipping & delivery" };

export default function ShippingPolicyPage() {
  return (
    <article className="shell max-w-3xl py-14 text-[14px] leading-7">
      <p className="eyebrow">Customer care</p>
      <h1 className="page-title mt-3">Shipping &amp; delivery</h1>
      <p className="mt-6 text-[var(--muted)]">
        We deliver to addresses serviceable by our courier partners, Pathao and Nepal Can Move.
        Delivery charges are calculated by zone at checkout and shown before you place your order.
      </p>
      <h2 className="mt-9 text-2xl">Delivery zones and charges</h2>
      <ul className="mt-3 list-disc space-y-1 pl-5">
        <li>Kathmandu Valley (Kathmandu, Lalitpur, Bhaktapur): NPR 100, usually 1–2 working days.</li>
        <li>Pokhara (Kaski): NPR 200, usually 2–4 working days.</li>
        <li>Other serviceable districts: NPR 250, usually 3–7 working days.</li>
      </ul>
      <h2 className="mt-9 text-2xl">Order processing</h2>
      <p className="mt-3">
        Orders are prepared after payment is verified for online payments, or after you confirm a
        Cash on Delivery order. Unconfirmed COD orders expire after the configured confirmation
        window and release their reserved stock.
      </p>
      <h2 className="mt-9 text-2xl">Payment methods</h2>
      <p className="mt-3">
        We accept Cash on Delivery in courier-serviceable areas, eSewa and Khalti. Online payment is
        verified on our server before an order is confirmed. We never mark an order paid based only
        on the browser returning from a provider page.
      </p>
      <h2 className="mt-9 text-2xl">Delivery attempts</h2>
      <p className="mt-3">
        If delivery is unsuccessful, our team will contact you using the number on the order to
        arrange another attempt. Please keep your phone reachable around the expected delivery date.
      </p>
      <p className="mt-8 text-[12px] text-[var(--muted)]">
        Policy version 1.0. Final legal and tax review is required before public launch. Shipping
        charges and timings may be updated as courier coverage changes.
      </p>
    </article>
  );
}
