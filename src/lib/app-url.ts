/**
 * Canonical public origin for metadata, sitemaps and same-origin checks.
 * APP_BASE_URL is preferred; NEXT_PUBLIC_APP_URL is kept as the older fallback.
 */
export function appBaseUrl(): string {
  const configured = process.env.APP_BASE_URL ?? process.env.NEXT_PUBLIC_APP_URL;
  return (configured ?? "http://localhost:3000").replace(/\/+$/, "");
}
