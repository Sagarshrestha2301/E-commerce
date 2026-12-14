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
            className="font-display text-[1.6rem] leading-none tracking-[-0.03em]"
          >
            AARAM
          </Link>
          <span className="mt-1 block text-[12.5px] font-semibold text-muted">Shop admin</span>
        </div>

        <div className="mt-5 border-y border-dashed border-line-strong py-3">
          <p className="text-[14px]">{auth.displayName ?? auth.phone}</p>
          <p className="mt-0.5 text-[12.5px] text-muted">{auth.roles.join(" · ")}</p>
          <div className="mt-2 flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center text-[13px] text-link hover:underline"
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
