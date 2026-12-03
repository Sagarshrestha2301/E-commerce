"use client";

import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/client";

export function SignOutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="text-[11px] text-ink/55 transition-colors hover:text-ink"
      onClick={async () => {
        await apiFetch("/api/v1/auth/logout", { method: "POST" }).catch(() => null);
        router.push("/");
        router.refresh();
      }}
    >
      Sign out
    </button>
  );
}
