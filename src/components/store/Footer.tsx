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
          <p className="mt-4 max-w-xs text-[13px] leading-6 text-paper/65">
            Everyday clothing in natural fibres. Delivered across Nepal with cash
            on delivery.
          </p>
          <div className="mt-4 space-y-1 text-[12.5px] text-paper/65">
            <a
              href={`tel:${contactPhone}`}
              className="flex min-h-11 items-center transition-colors hover:text-paper"
            >
              {contactPhone}
            </a>
            <a
              href={`mailto:${contactEmail}`}
              className="flex min-h-11 items-center transition-colors hover:text-paper"
            >
              {contactEmail}
            </a>
            <a
              href={whatsappHref(contactPhone, "Hi AARAM, I'd like help with an order.")}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-11 items-center transition-colors hover:text-paper"
            >
              Order on WhatsApp
            </a>
          </div>
        </div>

        <nav aria-labelledby="footer-shop">
          <h2
            id="footer-shop"
            className="font-sans text-[10.5px] font-normal uppercase tracking-[0.14em] text-paper/65"
          >
            Shop
          </h2>
          <ul className="mt-2 text-[13.5px] text-paper/75">
            <li>
              <Link href="/shop?sort=newest" className="flex min-h-11 items-center transition-colors hover:text-paper">
                New in
              </Link>
            </li>
            <li>
              <Link href="/shop?audience=women" className="flex min-h-11 items-center transition-colors hover:text-paper">
                Women
              </Link>
            </li>
            <li>
              <Link href="/shop?audience=men" className="flex min-h-11 items-center transition-colors hover:text-paper">
                Men
              </Link>
            </li>
            <li>
              <Link href="/shop?sale=true" className="flex min-h-11 items-center transition-colors hover:text-paper">
                Sale
              </Link>
            </li>
            <li>
              <Link href="/shop" className="flex min-h-11 items-center transition-colors hover:text-paper">
                All pieces
              </Link>
            </li>
          </ul>
        </nav>

        <nav aria-labelledby="footer-help">
          <h2
            id="footer-help"
            className="font-sans text-[10.5px] font-normal uppercase tracking-[0.14em] text-paper/65"
          >
            Help
          </h2>
          <ul className="mt-2 text-[13.5px] text-paper/75">
            <li>
              <Link href="/account/orders" className="flex min-h-11 items-center transition-colors hover:text-paper">
                Track an order
              </Link>
            </li>
            <li>
              <Link href="/policies/shipping" className="flex min-h-11 items-center transition-colors hover:text-paper">
                Shipping &amp; delivery
              </Link>
            </li>
            <li>
              <Link
                href="/policies/returns-exchanges"
                className="flex min-h-11 items-center transition-colors hover:text-paper"
              >
                Returns &amp; exchanges
              </Link>
            </li>
            <li>
              <Link href="/contact" className="flex min-h-11 items-center transition-colors hover:text-paper">
                Contact us
              </Link>
            </li>
            <li>
              <Link href="/complaint" className="flex min-h-11 items-center transition-colors hover:text-paper">
                Complaints
              </Link>
            </li>
          </ul>
        </nav>

        <nav aria-labelledby="footer-aaram">
          <h2
            id="footer-aaram"
            className="font-sans text-[10.5px] font-normal uppercase tracking-[0.14em] text-paper/65"
          >
            AARAM
          </h2>
          <ul className="mt-2 text-[13.5px] text-paper/75">
            <li>
              <Link href="/about" className="flex min-h-11 items-center transition-colors hover:text-paper">
                About
              </Link>
            </li>
            <li>
              <Link href="/policies/privacy" className="flex min-h-11 items-center transition-colors hover:text-paper">
                Privacy policy
              </Link>
            </li>
            <li>
              <Link href="/policies/terms" className="flex min-h-11 items-center transition-colors hover:text-paper">
                Terms
              </Link>
            </li>
            <li>
              <Link href="/login" className="flex min-h-11 items-center transition-colors hover:text-paper">
                Sign in
              </Link>
            </li>
          </ul>
        </nav>
      </div>

      <div className="shell relative z-[2] overflow-hidden pb-2 pt-10">
        <p aria-hidden="true" className="footer-wordmark">
          AARAM
        </p>
      </div>

      <div className="relative z-[2] border-t border-paper/15">
        <div className="shell flex flex-col gap-2 py-5 text-[10.5px] text-paper/65 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} AARAM · Prices in NPR</p>
          <p className="sm:pr-56">Cash on delivery · eSewa · Khalti</p>
        </div>
      </div>
    </footer>
  );
}
