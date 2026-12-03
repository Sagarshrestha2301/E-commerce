import Link from "next/link";
import { whatsappHref } from "@/lib/whatsapp";

export function Footer({ contactPhone, contactEmail }: { contactPhone: string; contactEmail: string }) {
  return (
    <footer className="on-dark grain mt-16 bg-ink text-paper">
      <div className="shell relative z-[2] grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr] lg:gap-10">
        <div>
          <p className="font-display text-[1.9rem] leading-none tracking-[-0.01em]">
            AARAM<span className="text-paper/40">.</span>
          </p>
          <p className="mt-4 max-w-xs text-[13px] leading-6 text-paper/55">
            Everyday clothing in natural fibres. Delivered across Nepal with cash
            on delivery.
          </p>
          <div className="mt-6 space-y-1 text-[12.5px] text-paper/45">
            <a href={`tel:${contactPhone}`} className="block transition-colors hover:text-paper">
              {contactPhone}
            </a>
            <a href={`mailto:${contactEmail}`} className="block transition-colors hover:text-paper">
              {contactEmail}
            </a>
            <a
              href={whatsappHref(contactPhone, "Hi AARAM, I'd like help with an order.")}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block pt-1 transition-colors hover:text-paper"
            >
              Order on WhatsApp
            </a>
          </div>
        </div>

        <div>
          <p className="text-[10.5px] uppercase tracking-[0.14em] text-paper/40">Shop</p>
          <ul className="mt-4 space-y-2.5 text-[13.5px] text-paper/70">
            <li><Link href="/shop?sort=newest" className="transition-colors hover:text-paper">New in</Link></li>
            <li><Link href="/shop?audience=women" className="transition-colors hover:text-paper">Women</Link></li>
            <li><Link href="/shop?audience=men" className="transition-colors hover:text-paper">Men</Link></li>
            <li><Link href="/shop?sale=true" className="transition-colors hover:text-paper">Sale</Link></li>
            <li><Link href="/shop" className="transition-colors hover:text-paper">All pieces</Link></li>
          </ul>
        </div>

        <div>
          <p className="text-[10.5px] uppercase tracking-[0.14em] text-paper/40">Help</p>
          <ul className="mt-4 space-y-2.5 text-[13.5px] text-paper/70">
            <li><Link href="/account/orders" className="transition-colors hover:text-paper">Track an order</Link></li>
            <li><Link href="/policies/shipping" className="transition-colors hover:text-paper">Shipping &amp; delivery</Link></li>
            <li><Link href="/policies/returns-exchanges" className="transition-colors hover:text-paper">Returns &amp; exchanges</Link></li>
            <li><Link href="/contact" className="transition-colors hover:text-paper">Contact us</Link></li>
            <li><Link href="/complaint" className="transition-colors hover:text-paper">Complaints</Link></li>
          </ul>
        </div>

        <div>
          <p className="text-[10.5px] uppercase tracking-[0.14em] text-paper/40">AARAM</p>
          <ul className="mt-4 space-y-2.5 text-[13.5px] text-paper/70">
            <li><Link href="/about" className="transition-colors hover:text-paper">About</Link></li>
            <li><Link href="/policies/privacy" className="transition-colors hover:text-paper">Privacy policy</Link></li>
            <li><Link href="/policies/terms" className="transition-colors hover:text-paper">Terms</Link></li>
            <li><Link href="/login" className="transition-colors hover:text-paper">Sign in</Link></li>
          </ul>
        </div>
      </div>

      <div className="relative z-[2] border-t border-paper/12">
        <div className="shell flex flex-col gap-2 py-5 text-[10.5px] text-paper/35 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} AARAM · Prices in NPR</p>
          <p>Cash on delivery · eSewa · Khalti</p>
        </div>
      </div>
    </footer>
  );
}
