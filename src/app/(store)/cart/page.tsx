import type { Metadata } from "next";
import { CartClient } from "@/components/store/CartClient";

export const metadata: Metadata = { title: "Your bag" };

export default function CartPage() {
  return (
    <div className="shell py-12 md:py-16">
      <h1 className="page-title">Shopping bag</h1>
      <p className="mt-2 text-[13px] text-[var(--muted)]">
        Pieces are held for you while you browse. Prices include applicable taxes.
      </p>
      <div className="mt-10">
        <CartClient />
      </div>
    </div>
  );
}
