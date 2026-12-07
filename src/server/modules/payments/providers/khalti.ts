import { appBaseUrl } from "@/lib/app-url";
import { errors } from "@/lib/errors";
import type {
  InitiationInput,
  ProviderAdapter,
  ProviderRefundInput,
  ProviderRefundResult,
  ProviderVerification
} from "./types";

/**
 * Khalti ePayment (KPG-2).
 *
 * Docs: https://docs.khalti.com/khalti-epayment/ and https://docs.khalti.com/api/refund/
 *
 * - Every server call uses `Authorization: Key <secret>` (not `Bearer`).
 * - Initiate returns `payment_url`; the customer is redirected there.
 * - The return URL carries `pidx` and is *not* trusted. `POST /epayment/lookup/`
 *   with the `pidx` is the source of truth, and its `purchase_order_id` is
 *   compared with our attempt reference.
 * - `total_amount` is in paisa, and Khalti rejects amounts at or below 1000.
 * - Refunds live outside `/v2/`: POST
 *   `{origin}/api/merchant-transaction/{transaction_id}/refund/`, with an
 *   `amount` for a partial refund and no body for a full one.
 */

const SANDBOX_BASE_URL = "https://dev.khalti.com/api/v2";
const MIN_AMOUNT_PAISA = 1000;

function config() {
  return {
    secretKey: process.env.KHALTI_SECRET_KEY?.trim() ?? "",
    baseUrl: (process.env.KHALTI_BASE_URL?.trim() || SANDBOX_BASE_URL).replace(/\/+$/, "")
  };
}

export function khaltiConfigured() {
  return Boolean(config().secretKey);
}

export function mapKhaltiStatus(status: string, refunded: boolean): "paid" | "failed" | "pending" {
  if (status === "Completed") return refunded ? "pending" : "paid";
  if (status === "User canceled" || status === "Expired") return "failed";
  // Pending, Initiated, Refunded and anything new: never fulfil on an unknown.
  return "pending";
}

/** The refund endpoint is not under `/v2/`. */
export function khaltiRefundUrl(baseUrl: string, transactionId: string) {
  const origin = baseUrl.replace(/\/api\/v2$/, "");
  return `${origin}/api/merchant-transaction/${encodeURIComponent(transactionId)}/refund/`;
}

async function khaltiFetch<T>(url: string, body: unknown): Promise<T> {
  const { secretKey } = config();
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Key ${secretKey}`,
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000)
    });
  } catch {
    throw errors.badGateway("Khalti could not be reached");
  }

  const text = await response.text();
  let payload: unknown = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const detail =
      payload && typeof payload === "object" && "detail" in payload
        ? String((payload as { detail?: unknown }).detail)
        : `HTTP ${response.status}`;
    throw errors.badGateway(`Khalti rejected the request: ${detail}`);
  }
  return payload as T;
}

export const khaltiAdapter: ProviderAdapter = {
  code: "khalti",

  isConfigured: khaltiConfigured,

  async initiate(input: InitiationInput) {
    const { secretKey, baseUrl } = config();
    if (!secretKey) throw errors.server("Khalti is not configured");
    if (input.amountPaisa < MIN_AMOUNT_PAISA) {
      throw errors.badRequest("Khalti requires an amount of at least NPR 10");
    }

    const base = appBaseUrl();
    const customerInfo = {
      name: input.customer?.name ?? undefined,
      phone: input.customer?.phone ?? undefined,
      email: input.customer?.email ?? undefined
    };
    const hasCustomer = Object.values(customerInfo).some(Boolean);

    const payload = await khaltiFetch<{ pidx?: string; payment_url?: string }>(
      `${baseUrl}/epayment/initiate/`,
      {
        return_url: `${base}/api/v1/payments/returns/khalti/${encodeURIComponent(
          input.reference
        )}`,
        website_url: base,
        amount: input.amountPaisa,
        purchase_order_id: input.reference,
        purchase_order_name: `Order ${input.orderNumber}`,
        ...(hasCustomer ? { customer_info: customerInfo } : {})
      }
    );

    if (!payload.payment_url) {
      throw errors.badGateway("Khalti did not return a payment URL");
    }
    return { kind: "redirect", url: payload.payment_url };
  },

  async verifyReturn(params, reference): Promise<ProviderVerification> {
    const { secretKey, baseUrl } = config();
    if (!secretKey) throw errors.notFound("Unknown payment provider");

    const pidx = params.get("pidx");
    if (!pidx) {
      // Khalti sends `status=User canceled` with an empty transaction id, but
      // without a pidx there is nothing to look up.
      return {
        reference,
        outcome: "pending",
        transactionId: null,
        amountPaisa: null,
        raw: { reason: "missing_pidx" }
      };
    }

    const lookup = await khaltiFetch<{
      pidx?: string;
      status?: string;
      transaction_id?: string;
      total_amount?: number;
      refunded?: boolean;
      purchase_order_id?: string;
    }>(`${baseUrl}/epayment/lookup/`, { pidx });

    if (lookup.purchase_order_id && lookup.purchase_order_id !== reference) {
      throw errors.badRequest("Khalti response does not match this payment attempt");
    }

    const transactionId = lookup.transaction_id ? String(lookup.transaction_id) : null;
    const status = String(lookup.status ?? "");
    return {
      reference,
      outcome: mapKhaltiStatus(status, Boolean(lookup.refunded)),
      transactionId,
      amountPaisa: typeof lookup.total_amount === "number" ? lookup.total_amount : null,
      raw: lookup
    };
  },

  async refund(input: ProviderRefundInput): Promise<ProviderRefundResult> {
    const { secretKey, baseUrl } = config();
    if (!secretKey) throw errors.server("Khalti is not configured");

    const response = await khaltiFetch<{ refund_id?: string; idx?: string }>(
      khaltiRefundUrl(baseUrl, input.transactionId),
      input.isFull ? {} : { amount: input.amountPaisa }
    );

    return {
      providerRefundId: String(response.refund_id ?? response.idx ?? `KHALTI-${input.transactionId}`)
    };
  }
};
