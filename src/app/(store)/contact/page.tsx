import type { Metadata } from "next";
import Link from "next/link";
import { WhatsAppIcon } from "@/components/store/WhatsAppIcon";
import { getSettings } from "@/lib/settings";
import { whatsappHref } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "Contact us" };

export default async function ContactPage() {
  const settings = await getSettings();
  const contactPhone = String(settings["store.contactPhone"] ?? "+9779800000000");
  const contactEmail = String(settings["store.contactEmail"] ?? "hello@example.com");

  return (
    <div className="shell max-w-4xl py-14">
      <p className="eyebrow">Customer care</p>
      <h1 className="page-title mt-3">Contact us</h1>
      <p className="mt-4 max-w-xl text-sm leading-7 text-[var(--muted)]">
        Questions about sizing, an order, delivery or a return? Our team is available Sunday to
        Friday, 10:00–18:00 Nepal time.
      </p>
      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        <div className="card p-5">
          <p className="eyebrow">Call or WhatsApp</p>
          <a href={`tel:${contactPhone}`} className="mt-2 block underline decoration-line underline-offset-4">
            {contactPhone}
          </a>
          <a
            href={whatsappHref(contactPhone, "Hi AARAM, I'd like help with an order.")}
            target="_blank"
            rel="noopener noreferrer"
            className="btn mt-4 w-full"
          >
            <WhatsAppIcon />
            Order on WhatsApp
          </a>
        </div>
        <div className="card p-5">
          <p className="eyebrow">Email</p>
          <a href={`mailto:${contactEmail}`} className="mt-2 block underline decoration-line underline-offset-4">
            {contactEmail}
          </a>
        </div>
        <div className="card p-5">
          <p className="eyebrow">Studio</p>
          <p className="mt-2">Jhamsikhel, Lalitpur, Nepal</p>
          <p className="mt-1 text-[11px] text-[var(--muted)]">Visits by appointment</p>
        </div>
        <div className="card p-5">
          <p className="eyebrow">Complaints</p>
          <p className="mt-2 text-sm">Use the written complaint form for a tracked response.</p>
          <Link href="/complaint" className="mt-2 inline-block text-[11px] underline">Submit a complaint</Link>
        </div>
      </div>
      <div className="mt-10 border-t border-[var(--line)] pt-6 text-[12px] leading-6 text-[var(--muted)]">
        <p>
          For order-specific help, include your order number (for example ORD-…). Business
          registration, PAN/VAT details and the e-commerce listing number will be published here
          once registration is complete and reviewed.
        </p>
      </div>
    </div>
  );
}
