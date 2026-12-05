"use client";

import { usePathname } from "next/navigation";
import { whatsappHref } from "@/lib/whatsapp";
import { WhatsAppIcon } from "./WhatsAppIcon";

const message = "Hi AARAM, I'd like help with an order.";

export function WhatsAppButton({ phone }: { phone: string }) {
  const pathname = usePathname();
  // The product page has its own prefilled WhatsApp link, and on cart,
  // checkout, login, shop and account screens the floating tag would sit over
  // the content.
  const hidden =
    pathname.startsWith("/product/") ||
    pathname.startsWith("/shop") ||
    pathname.startsWith("/cart") ||
    pathname.startsWith("/wishlist") ||
    pathname.startsWith("/account") ||
    pathname.startsWith("/checkout") ||
    pathname.startsWith("/login");

  if (hidden) return null;

  return (
    <a
      href={whatsappHref(phone, message)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Order or ask for help on WhatsApp"
      className="wa-tag"
    >
      <WhatsAppIcon className="h-[18px] w-[18px] shrink-0" />
      <span className="wa-tag-label">Order on WhatsApp</span>
    </a>
  );
}
