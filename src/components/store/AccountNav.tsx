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

function isCurrent(pathname: string, href: string) {
  return pathname === href || (href !== "/account" && pathname.startsWith(`${href}/`));
}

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
    <nav aria-label="Account" className="text-sm">
      <ul className="flex flex-wrap gap-x-1 md:block">
        {links.map(([href, label]) => {
          const current = isCurrent(pathname, href);
          return (
            <li key={href} className="shrink-0">
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className={`flex min-h-11 items-center whitespace-nowrap border-b-2 border-dashed px-3 md:border-b-0 md:border-l-2 ${
                  current
                    ? "border-[var(--action)] bg-[var(--surface)]"
                    : "border-transparent text-[var(--muted)] hover:text-ink"
                }`}
              >
                {label}
              </Link>
            </li>
          );
        })}
        {isStaff ? (
          <li className="shrink-0">
            <Link
              href="/admin"
              className="flex min-h-11 items-center whitespace-nowrap border-b-2 border-transparent px-3 text-[var(--muted)] hover:text-ink md:border-b-0 md:border-l-2"
            >
              Admin dashboard
            </Link>
          </li>
        ) : null}
        <li className="shrink-0">
          <button
            type="button"
            onClick={() => startTransition(signOut)}
            disabled={pending}
            className="flex min-h-11 items-center whitespace-nowrap border-b-2 border-transparent px-3 text-left text-[var(--muted)] hover:text-ink md:w-full md:border-b-0 md:border-l-2"
          >
            {pending ? "Signing out…" : "Sign out"}
          </button>
        </li>
      </ul>
    </nav>
  );
}
