import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Terms & conditions" };

export default function TermsPage() {
  return (
    <article className="shell max-w-3xl py-14 text-[14px] leading-7">
      <p className="eyebrow">Information</p>
      <h1 className="page-title mt-3">Terms &amp; conditions</h1>
      <p className="mt-6 text-[var(--muted)]">
        By ordering from AARAM you agree to these terms. Please read them together with our
        shipping, returns and privacy policies.
      </p>
      <h2 className="mt-9 text-2xl">Orders</h2>
      <p className="mt-3">
        An order is accepted when it is confirmed on our system. Prices, availability and delivery
        charges are recalculated on the server at checkout. If stock or pricing changed, we will
        show you the updated amount before you confirm. We may cancel an order if payment cannot be
        verified, stock is unavailable or fraud is suspected.
      </p>
      <h2 className="mt-9 text-2xl">Pricing and tax</h2>
      <p className="mt-3">
        All customer-facing prices are in Nepalese Rupees and include applicable taxes. Delivery is
        charged separately by zone and shown before order placement.
      </p>
      <h2 className="mt-9 text-2xl">Cash on Delivery</h2>
      <p className="mt-3">
        COD orders must be confirmed by the customer before dispatch. Unconfirmed COD orders expire
        after the configured confirmation window. Payment is collected by the courier on delivery.
      </p>
      <h2 className="mt-9 text-2xl">Cancellation</h2>
      <p className="mt-3">
        You may cancel an order from your account until it is handed to the courier. After handover,
        please use the returns process. If a payment was captured, a refund is opened when the order
        is cancelled.
      </p>
      <h2 className="mt-9 text-2xl">Reviews and conduct</h2>
      <p className="mt-3">
        Reviews are limited to verified purchasers and are moderated. Please keep reviews honest and
        respectful. We may remove content that is unlawful or unrelated to the product.
      </p>
      <h2 className="mt-9 text-2xl">Business information</h2>
      <p className="mt-3">
        Legal business name, PAN/VAT details, e-commerce listing number and registered address must
        be published here before public launch, following business registration and professional
        review.
      </p>
      <p className="mt-8 text-[12px] text-[var(--muted)]">
        Last updated <time dateTime="2026-12-04">4 December 2026</time>.
      </p>
      <nav aria-label="Related policies" className="mt-8 border-t border-line pt-5 text-[12.5px]">
        <ul className="flex flex-wrap gap-x-5 gap-y-1">
          <li>
            <Link href="/policies/shipping" className="link-underline tap">
              Shipping &amp; delivery
            </Link>
          </li>
          <li>
            <Link href="/policies/returns-exchanges" className="link-underline tap">
              Returns &amp; exchanges
            </Link>
          </li>
          <li>
            <Link href="/policies/privacy" className="link-underline tap">
              Privacy policy
            </Link>
          </li>
        </ul>
      </nav>
    </article>
  );
}
