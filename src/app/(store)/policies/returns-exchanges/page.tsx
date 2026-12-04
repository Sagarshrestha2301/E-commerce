import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Returns & exchanges" };

export default function ReturnsPolicyPage() {
  return (
    <article className="shell max-w-3xl py-14 text-[14px] leading-7">
      <p className="eyebrow">Customer care</p>
      <h1 className="page-title mt-3">Returns &amp; exchanges</h1>
      <p className="mt-6 text-[var(--muted)]">
        We want you to be comfortable in what you wear. If the fit is not right, you can request a
        size exchange within 3 days of delivery. We pay the delivery charge for the replacement.
      </p>
      <h2 className="mt-9 text-2xl">Size exchanges</h2>
      <ul className="mt-3 list-disc space-y-1 pl-5">
        <li>Request through your account within 3 days of delivery.</li>
        <li>Items must be unworn, unwashed and in their original condition with tags attached.</li>
        <li>The replacement is subject to stock availability.</li>
        <li>Exchange delivery to you is free.</li>
      </ul>
      <h2 className="mt-9 text-2xl">Returns for refund</h2>
      <p className="mt-3">
        Start a return from the delivered order in your account. Our team reviews the request and
        gives you return instructions. Returned items are inspected before a refund is approved.
      </p>
      <p className="mt-3">
        Refunds are issued to the original payment method where the provider supports it. For Cash
        on Delivery orders, refunds are made by bank transfer after we receive the necessary details.
        A refund is only shown as completed after the money has been sent.
      </p>
      <h2 className="mt-9 text-2xl">Defective or misdescribed goods</h2>
      <p className="mt-3">
        Nothing in this policy limits your statutory rights. If an item is defective, damaged or not
        as described, contact us with photographs and your order number. We will arrange an
        appropriate remedy under applicable consumer law.
      </p>
      <h2 className="mt-9 text-2xl">Items that cannot be exchanged</h2>
      <p className="mt-3">
        For hygiene and fairness reasons, worn, washed, altered or damaged-by-use items cannot be
        exchanged under the voluntary size exchange policy.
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
            <Link href="/policies/privacy" className="link-underline tap">
              Privacy policy
            </Link>
          </li>
          <li>
            <Link href="/policies/terms" className="link-underline tap">
              Terms &amp; conditions
            </Link>
          </li>
        </ul>
      </nav>
    </article>
  );
}
