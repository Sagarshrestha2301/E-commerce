import Link from "next/link";
import { whatsappHref } from "@/lib/whatsapp";
import { WhatsAppIcon } from "./WhatsAppIcon";

const columns = [
  {
    title: "Shop",
    links: [
      { href: "/shop?sort=newest", label: "New in" },
      { href: "/shop?audience=women", label: "Women" },
      { href: "/shop?audience=men", label: "Men" },
      { href: "/shop?sale=true", label: "Sale" },
      { href: "/shop", label: "All pieces" }
    ]
  },
  {
    title: "Help",
    links: [
      { href: "/account/orders", label: "Track an order" },
      { href: "/policies/shipping", label: "Shipping & delivery" },
      { href: "/policies/returns-exchanges", label: "Returns & exchanges" },
      { href: "/contact", label: "Contact us" },
      { href: "/complaint", label: "Complaints" }
    ]
  },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About" },
      { href: "/policies/privacy", label: "Privacy policy" },
      { href: "/policies/terms", label: "Terms" },
      { href: "/login", label: "Sign in" }
    ]
  }
];

export function Footer({ contactPhone, contactEmail }: { contactPhone: string; contactEmail: string }) {
  return (
    <footer className="band mt-20">
      <div className="relative grid gap-10 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:flex lg:justify-between lg:gap-8">
        <div>
          <p className="font-display text-[2rem] leading-none tracking-[-0.03em]">AARAM</p>
          <p className="mt-4 max-w-xs text-[14px] leading-6 text-on-band/70">
            Everyday clothing in natural fibres. Delivered across Nepal with cash
            on delivery.
          </p>
          <div className="mt-3 text-[14px] text-on-band/80">
            <a href={`tel:${contactPhone}`} className="flex min-h-11 items-center hover:text-on-band">
              {contactPhone}
            </a>
            <a href={`mailto:${contactEmail}`} className="flex min-h-11 items-center hover:text-on-band">
              {contactEmail}
            </a>
            <a
              href={whatsappHref(contactPhone, "Hi AARAM, I'd like help with an order.")}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Order on WhatsApp"
              title="Order on WhatsApp"
              className="flex min-h-11 min-w-11 items-center justify-start hover:text-on-band"
            >
              <WhatsAppIcon className="h-5 w-5" />
            </a>
          </div>
        </div>

        {columns.map((column) => (
          <nav key={column.title} aria-labelledby={`footer-${column.title.toLowerCase()}`}>
            <h2
              id={`footer-${column.title.toLowerCase()}`}
              className="font-sans text-[13px] font-semibold text-on-band"
            >
              {column.title}
            </h2>
            <ul className="mt-1 text-[14px] text-on-band/75">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="flex min-h-11 items-center hover:text-on-band">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className="wordmark-box overflow-hidden px-4 pb-2 pt-8 sm:px-6">
        <p aria-hidden="true" className="footer-wordmark">
          <span>A</span><span>A</span><span>R</span><span>A</span><span>M</span>
        </p>
      </div>

      <div className="border-t border-on-band/15">
        <div className="flex flex-col gap-2 px-4 py-5 text-[12px] text-on-band/65 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>© {new Date().getFullYear()} AARAM · Prices in NPR</p>
          <p className="sm:pr-20">Cash on delivery · eSewa · Khalti</p>
        </div>
      </div>
    </footer>
  );
}
