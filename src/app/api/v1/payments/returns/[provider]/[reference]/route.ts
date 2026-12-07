import { redirect } from "next/navigation";
import { settleProviderReturn } from "@/server/services/payments";

/**
 * Provider browser return.
 *
 * eSewa redirects here with a Base64 `data` payload; Khalti redirects here with
 * `pidx`. Neither is trusted: `settleProviderReturn` verifies the signature and
 * asks the provider server-to-server before any payment state changes.
 *
 * The customer is always sent to the order result page, which reads the settled
 * state from the database. A verification failure must not leak provider detail
 * to the browser, so it lands on the order list with a plain marker.
 */
export async function GET(
  req: Request,
  context: { params: Promise<{ provider: string; reference: string }> }
) {
  const { provider, reference } = await context.params;
  const params = new URL(req.url).searchParams;

  let target = "/account/orders?payment=unverified";
  try {
    const result = await settleProviderReturn(provider, reference, params);
    target = `/checkout/result?order=${encodeURIComponent(result.orderId)}`;
  } catch (error) {
    console.error("[payments] provider return verification failed", {
      provider,
      reason: error instanceof Error ? error.message : "unknown"
    });
  }

  redirect(target);
}
