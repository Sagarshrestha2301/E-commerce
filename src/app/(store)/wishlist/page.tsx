import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { WishlistClient } from "@/components/store/WishlistClient";
import { getAuth } from "@/lib/auth";

export const metadata: Metadata = { title: "Saved pieces" };
export const dynamic = "force-dynamic";

export default async function WishlistPage() {
  const auth = await getAuth();
  if (!auth) redirect("/login?next=/wishlist");
  return (
    <div className="shell py-12 md:py-16">
      <p className="eyebrow">Saved</p>
      <h1 className="page-title mt-2">Your wishlist</h1>
      <p className="mt-3 max-w-lg text-sm text-[var(--muted)]">
        Keep an eye on pieces you love. Availability is checked again when you add them to your bag.
      </p>
      <div className="mt-10">
        <WishlistClient />
      </div>
    </div>
  );
}
