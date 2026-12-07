/**
 * Provider adapter contract.
 *
 * Every adapter is responsible for three things and nothing else:
 * 1. Build the provider's initiation payload (form fields or a hosted URL).
 * 2. Verify a browser return *server to server* and report provider truth.
 * 3. Ask the provider to refund a captured transaction, where the provider has
 *    a real refund API.
 *
 * Adapters never write payment state. That stays in `services/payments.ts` so
 * the settlement, idempotency and audit rules are identical for every provider.
 */

export type ProviderCode = "esewa" | "khalti";

export const PROVIDER_CODES: readonly ProviderCode[] = ["esewa", "khalti"];

export function isProviderCode(value: string): value is ProviderCode {
  return (PROVIDER_CODES as readonly string[]).includes(value);
}

export interface ProviderCustomer {
  name?: string | null;
  phone?: string | null;
  email?: string | null;
}

export interface InitiationInput {
  /** Our attempt reference. Used as the provider's idempotency key. */
  reference: string;
  amountPaisa: number;
  orderNumber: string;
  orderPublicId: string;
  customer?: ProviderCustomer;
}

/**
 * A hosted URL (Khalti) or a set of form fields the browser must POST (eSewa).
 */
export type ProviderInitiation =
  | { kind: "form"; action: string; fields: Record<string, string> }
  | { kind: "redirect"; url: string };

export type VerificationOutcome = "paid" | "failed" | "pending";

export interface ProviderVerification {
  /** Our attempt reference the provider confirmed it was paying for. */
  reference: string;
  outcome: VerificationOutcome;
  /** Provider transaction id (eSewa ref_id / transaction_code, Khalti transaction_id). */
  transactionId: string | null;
  /** Amount the provider says it collected, in paisa. */
  amountPaisa: number | null;
  raw: unknown;
}

export interface ProviderRefundInput {
  /** Provider transaction id resolved from `payments.provider_reference`. */
  transactionId: string;
  amountPaisa: number;
  isFull: boolean;
}

export interface ProviderRefundResult {
  providerRefundId: string;
}

export interface ProviderAdapter {
  readonly code: ProviderCode;
  /** True only when the credentials needed to talk to the provider are present. */
  isConfigured(): boolean;
  initiate(input: InitiationInput): Promise<ProviderInitiation>;
  /**
   * @param params the provider's query string. `reference` comes from the
   * return URL path (eSewa appends its own `data` param, so the reference
   * cannot live in the query string).
   */
  verifyReturn(params: URLSearchParams, reference: string): Promise<ProviderVerification>;
  refund(input: ProviderRefundInput): Promise<ProviderRefundResult>;
}
