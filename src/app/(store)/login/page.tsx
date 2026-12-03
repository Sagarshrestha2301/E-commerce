import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/store/LoginForm";
import { getAuth } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const auth = await getAuth();
  const requested = (await searchParams).next;
  const next = requested && requested.startsWith("/") && !requested.startsWith("//") ? requested : "/account";
  if (auth) redirect(next);

  return (
    <div className="shell grid min-h-[60vh] items-start gap-12 py-14 lg:grid-cols-2 lg:gap-20 lg:py-20">
      <div>
        <p className="eyebrow">Account</p>
        <h1 className="mt-4 max-w-[11ch]">Sign in without a password.</h1>
        <p className="mt-6 max-w-sm text-[13.5px] leading-7 text-[var(--muted)]">
          Use your mobile number to sign in. We will send a one-time code by SMS.
          There is no password to remember.
        </p>
        <p className="mt-4 max-w-sm text-[13.5px] leading-7 text-[var(--muted)]">
          Signing in lets you check out, follow an order, save addresses and request
          an exchange. A bag you build as a guest is kept when you sign in.
        </p>
      </div>

      <div className="w-full max-w-md">
        <LoginForm next={next} />
      </div>
    </div>
  );
}
