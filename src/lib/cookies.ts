export const SESSION_DAYS = 30;

/**
 * Cookie flags live here (not in auth.ts) so they can be unit tested without
 * a Next.js request context. Secure is enabled whenever the app runs in
 * production, and both cookies are HttpOnly and SameSite=Lax.
 */
export function sessionCookieOptions(
  expiresAt: Date,
  production = process.env.NODE_ENV === "production"
) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: production,
    path: "/",
    expires: expiresAt
  };
}

export function guestCookieOptions(production = process.env.NODE_ENV === "production") {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: production,
    path: "/",
    maxAge: 60 * 60 * 24 * 30
  };
}
