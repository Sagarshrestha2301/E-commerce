import type { Metadata } from "next";
import { CartClient } from "@/components/store/CartClient";

export const metadata: Metadata = { title: "Your bag" };

export default function CartPage() {
  return (
    <div className="shell py-12 md:py-16">
      <h1 className="page-title">Shopping bag</h1>
      <p className="mt-2 text-[13px] text-[var(--muted)]">
        Your bag is saved until you check out. Prices include applicable taxes, and stock is confirmed when you place your order.
      </p>
      <div className="mt-10">
        <CartClient />
      </div>
    </div>
  );
}
