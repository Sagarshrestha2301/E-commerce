"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { apiFetch } from "@/lib/client";

const links = [
  ["/account", "Overview"],
  ["/account/orders", "Orders"],
  ["/account/returns", "Returns & exchanges"],
  ["/account/addresses", "Addresses"],
  ["/account/profile", "Profile"],
  ["/account/notifications", "Notifications"]
];

export function AccountNav({ isStaff }: { isStaff: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  async function signOut() {
    await apiFetch("/api/v1/auth/logout", { method: "POST" }).catch(() => null);
    router.push("/");
    router.refresh();
  }

  return (
    <nav aria-label="Account" className="space-y-1 text-sm">
      {links.map(([href, label]) => (
        <Link
          key={href}
          href={href}
          aria-current={
            pathname === href || (href !== "/account" && pathname.startsWith(href))
              ? "page"
              : undefined
          }
          className={`block border-l-2 px-3 py-2 ${
            pathname === href || (href !== "/account" && pathname.startsWith(href))
              ? "border-[var(--accent)] bg-[var(--surface)]"
              : "border-transparent text-[var(--muted)] hover:text-ink"
          }`}
        >
          {label}
        </Link>
      ))}
      {isStaff ? (
        <Link href="/admin" className="block border-l-2 border-transparent px-3 py-2 text-[var(--muted)] hover:text-ink">
          Admin dashboard
        </Link>
      ) : null}
      <button
        type="button"
        onClick={() => startTransition(signOut)}
        disabled={pending}
        className="block w-full border-l-2 border-transparent px-3 py-2 text-left text-[var(--muted)] hover:text-ink"
      >
        {pending ? "Signing out…" : "Sign out"}
      </button>
    </nav>
  );
}
