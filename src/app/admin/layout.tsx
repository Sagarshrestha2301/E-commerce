import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminNav } from "@/components/admin/AdminNav";
import { SignOutButton } from "@/components/admin/SignOutButton";
import { getAuth } from "@/lib/auth";
import { countUnreadNewOrderAlerts } from "@/server/services/engagement";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const auth = await getAuth();
  if (!auth) redirect("/login?next=/admin");
  if (!auth.isStaff) redirect("/account");
  const newOrderCount = auth.permissions.includes("orders.read")
    ? await countUnreadNewOrderAlerts(auth.userId)
    : 0;

  return (
    <div className="admin-shell flex min-h-screen flex-col lg:flex-row">
      <aside className="w-full shrink-0 border-b border-line bg-paper px-5 py-5 lg:min-h-screen lg:w-[15.5rem] lg:border-b-0 lg:border-r lg:px-4">
        <div className="flex items-center justify-between lg:block">
          <Link
            href="/admin"
            className="font-display text-[1.5rem] leading-none tracking-[-0.01em]"
          >
            AARAM<span className="text-accent">.</span>
          </Link>
          <span className="mt-1 block text-[9.5px] uppercase tracking-[0.16em] text-[var(--muted)]">
            Admin
          </span>
        </div>

        <div className="mt-5 border-y border-line py-3">
          <p className="text-[13px]">{auth.displayName ?? auth.phone}</p>
          <p className="mt-0.5 text-[10px] uppercase tracking-[0.1em] text-[var(--muted)]">
            {auth.roles.join(" · ")}
          </p>
          <div className="mt-2.5 flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center text-[11px] text-ink/70 transition-colors hover:text-ink"
            >
              View store
            </Link>
            <SignOutButton />
          </div>
        </div>

        <div className="mt-4">
          <AdminNav permissions={auth.permissions} newOrderCount={newOrderCount} />
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <div className="px-5 py-8 md:px-8 lg:px-10">{children}</div>
      </div>
    </div>
  );
}
