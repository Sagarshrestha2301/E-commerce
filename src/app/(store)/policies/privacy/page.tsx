import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Privacy policy" };

export default function PrivacyPolicyPage() {
  return (
    <article className="shell max-w-3xl py-14 text-[14px] leading-7">
      <p className="eyebrow">Information</p>
      <h1 className="page-title mt-3">Privacy policy</h1>
      <p className="mt-6 text-[var(--muted)]">
        This policy explains what we collect and why. It is written to be readable, not to replace
        your legal rights.
      </p>
      <h2 className="mt-9 text-2xl">What we collect</h2>
      <ul className="mt-3 list-disc space-y-1 pl-5">
        <li>Your mobile number, used for one-time sign-in codes and order updates.</li>
        <li>Your name, email (if provided) and delivery addresses.</li>
        <li>Order, payment and refund records needed to fulfil and support your purchases.</li>
        <li>Technical information such as session and guest-cart identifiers.</li>
      </ul>
      <h2 className="mt-9 text-2xl">How we protect it</h2>
      <p className="mt-3">
        Sign-in codes are stored as hashes, never in plain text. Session tokens are stored as hashes
        in secure, HTTP-only cookies. We do not store card details or provider secrets in the
        browser. Access to customer information is limited to staff who need it for support,
        fulfilment or accounting.
      </p>
      <h2 className="mt-9 text-2xl">Who we share it with</h2>
      <p className="mt-3">
        We share only what is necessary with our courier partners (name, phone, address), payment
        providers (order reference and amount) and SMS provider (phone number for the sign-in code).
        We do not sell customer data.
      </p>
      <h2 className="mt-9 text-2xl">Retention and your choices</h2>
      <p className="mt-3">
        You can view and edit your profile and addresses, and deactivate your account from your
        account area. Deactivation prevents future sign-in but we retain order, payment and refund
        records where required for legal, tax and accounting purposes.
      </p>
      <h2 className="mt-9 text-2xl">Contact</h2>
      <p className="mt-3">
        For privacy questions, use the complaint form or contact our team using the details on the
        contact page. We will respond within a reasonable period.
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
            <Link href="/policies/terms" className="link-underline tap">
              Terms &amp; conditions
            </Link>
          </li>
        </ul>
      </nav>
    </article>
  );
}
