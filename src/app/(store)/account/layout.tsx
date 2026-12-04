import { redirect } from "next/navigation";
import { AccountNav } from "@/components/store/AccountNav";
import { getAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const auth = await getAuth();
  if (!auth) redirect("/login?next=/account");
  return (
    <div className="shell grid gap-10 pb-24 pt-10 md:grid-cols-[220px_1fr]">
      <aside aria-label="Account details and navigation" className="lg:sticky lg:top-28 lg:h-fit">
        <p className="eyebrow">My account</p>
        <p className="mt-4 font-display text-2xl">{auth.displayName ?? auth.phone}</p>
        <p className="text-[11px] text-[var(--muted)]">{auth.phone}</p>
        <div className="mt-6 border-t border-line pt-4">
          <AccountNav isStaff={auth.isStaff} />
        </div>
      </aside>
      <div>{children}</div>
    </div>
  );
}
