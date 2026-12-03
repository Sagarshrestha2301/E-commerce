import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CheckoutForm } from "@/components/store/CheckoutForm";
import { getAuth } from "@/lib/auth";

export const metadata: Metadata = { title: "Checkout" };
export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const auth = await getAuth();
  if (!auth) redirect("/login?next=/checkout");
  return (
    <div className="shell py-12 md:py-16">
      <p className="eyebrow">Secure checkout</p>
      <h1 className="page-title mt-3">Checkout</h1>
      <div className="mt-10">
        <CheckoutForm />
      </div>
    </div>
  );
}
