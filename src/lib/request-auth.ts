import "server-only";

import { ensureGuestCartToken, getAuth, getGuestCartToken } from "@/lib/auth";
import { sha256 } from "@/lib/ids";
import type { CartOwner } from "@/server/services/cart";

export async function resolveCartOwner(): Promise<CartOwner> {
  const auth = await getAuth();
  if (auth) return { userId: auth.userId };
  const token = await ensureGuestCartToken();
  return { guestTokenHash: sha256(token) };
}

export async function resolveExistingGuestToken(): Promise<string | null> {
  return getGuestCartToken();
}

export async function optionalAuth() {
  return getAuth();
}
