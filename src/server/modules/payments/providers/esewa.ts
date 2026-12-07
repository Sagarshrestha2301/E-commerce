import { createHmac, timingSafeEqual } from "node:crypto";
import { appBaseUrl } from "@/lib/app-url";
import { errors } from "@/lib/errors";
import { sha256 } from "@/lib/ids";
import type {
  InitiationInput,
  ProviderAdapter,
  ProviderInitiation,
  ProviderRefundInput,
  ProviderVerification
} from "./types";

/**
 * eSewa ePay v2.
 *
 * Docs: https://developer.esewa.com.np/pages/Epay-V2
 *
 * - Initiation is an HTML form POST (not a hosted redirect). The browser must
 *   submit `fields` to `action`.
 * - The signature is HMAC-SHA256 over the `signed_field_names` values joined as
 *   `name=value`, keyed with the merchant secret and Base64-encoded (raw digest,
 *   not the hex form).
 * - `total_amount` must equal amount + tax + service + delivery, and must be
 *   signed exactly as it is sent (rupees, two decimals), or eSewa returns
 *   ES104 "Invalid payload signature".
 * - `transaction_uuid` accepts only letters, digits and hyphens and must be
 *   unique per attempt, so it is derived from our reference instead of sent
 *   verbatim.
 * - The browser return carries Base64 JSON in `data`. Its signature is verified
 *   and then the transaction-status API is treated as the source of truth.
 * - eSewa publishes no refund API for ePay v2; refunds happen in the merchant
 *   panel, so `refund()` refuses instead of pretending.
 */

const SANDBOX_FORM_URL = "https://rc-epay.esewa.com.np/api/epay/main/v2/form";
const SANDBOX_STATUS_URL = "https://rc.esewa.com.np/api/epay/transaction/status/";

const REQUEST_SIGNED_FIELDS = "total_amount,transaction_uuid,product_code";
const REQUIRED_RESPONSE_FIELDS = [
  "transaction_code",
  "status",
  "total_amount",
  "transaction_uuid",
  "product_code"
];

function config() {
  return {
    productCode: process.env.ESEWA_PRODUCT_CODE?.trim() ?? "",
    secretKey: process.env.ESEWA_SECRET_KEY?.trim() ?? "",
    formUrl: process.env.ESEWA_FORM_URL?.trim() || SANDBOX_FORM_URL,
    statusUrl: process.env.ESEWA_STATUS_URL?.trim() || SANDBOX_STATUS_URL
  };
}

export function esewaConfigured() {
  const { productCode, secretKey } = config();
  return Boolean(productCode && secretKey);
}

export function paisaToRupees(paisa: number) {
  return (paisa / 100).toFixed(2);
}

/**
 * eSewa rejects `_` and `/`, so the attempt reference cannot be used directly.
 * A truncated SHA-256 keeps it deterministic (the return can be re-derived and
 * compared) while staying inside eSewa's allowed character set.
 */
export function esewaTransactionUuid(reference: string) {
  return sha256(`esewa:${reference}`).slice(0, 40);
}

/**
 * Builds the signed message in `signedFieldNames` order. Used for both the
 * request and the response, because eSewa signs each with the same scheme but
 * lists different fields.
 */
export function signEsewaFields(
  fields: Record<string, unknown>,
  signedFieldNames: string,
  secretKey: string
) {
  const message = signedFieldNames
    .split(",")
    .map((name) => {
      const trimmed = name.trim();
      return `${trimmed}=${fields[trimmed] ?? ""}`;
    })
    .join(",");
  return createHmac("sha256", secretKey).update(message).digest("base64");
}

export function verifyEsewaSignature(
  fields: Record<string, unknown>,
  secretKey: string
): boolean {
  const listed = String(fields.signed_field_names ?? "");
  const signature = String(fields.signature ?? "");
  if (!listed || !signature) return false;
  const expected = Buffer.from(signEsewaFields(fields, listed, secretKey));
  const provided = Buffer.from(signature);
  return expected.length === provided.length && timingSafeEqual(expected, provided);
}

/**
 * `total_amount` arrives as a formatted string ("1,000.0"). Commas are stripped
 * and the value is converted from rupees to paisa.
 */
export function parseEsewaAmount(value: unknown): number | null {
  if (typeof value === "number") return Math.round(value * 100);
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/,/g, "").trim();
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned) * 100);
}

/** Base64 in a query string loses `+` to a space; restore it before decoding. */
function decodeBase64Json(value: string): unknown {
  const restored = value.replace(/ /g, "+").trim();
  const padded = restored + "=".repeat((4 - (restored.length % 4)) % 4);
  const json = Buffer.from(padded, "base64").toString("utf8");
  return JSON.parse(json);
}

function mapEsewaStatus(status: string): "paid" | "failed" | "pending" {
  if (status === "COMPLETE") return "paid";
  if (status === "CANCELED" || status === "NOT_FOUND") return "failed";
  return "pending";
}

async function lookupStatus(
  statusUrl: string,
  productCode: string,
  transactionUuid: string,
  totalAmount: string
) {
  const url = new URL(statusUrl);
  url.searchParams.set("product_code", productCode);
  url.searchParams.set("transaction_uuid", transactionUuid);
  url.searchParams.set("total_amount", totalAmount);
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(15_000)
  });
  if (!response.ok) {
    throw new Error(`eSewa status check returned ${response.status}`);
  }
  return (await response.json()) as { status?: string; ref_id?: string };
}

export const esewaAdapter: ProviderAdapter = {
  code: "esewa",

  isConfigured: esewaConfigured,

  async initiate(input: InitiationInput): Promise<ProviderInitiation> {
    const { productCode, secretKey, formUrl } = config();
    if (!productCode || !secretKey) {
      throw errors.server("eSewa is not configured");
    }

    const total = paisaToRupees(input.amountPaisa);
    const transactionUuid = esewaTransactionUuid(input.reference);
    const base = appBaseUrl();
    // The reference lives in the path because eSewa appends its own `data`
    // query parameter to the success/failure URL.
    const returnUrl = `${base}/api/v1/payments/returns/esewa/${encodeURIComponent(
      input.reference
    )}`;

    const fields: Record<string, string> = {
      amount: total,
      tax_amount: "0",
      product_service_charge: "0",
      product_delivery_charge: "0",
      total_amount: total,
      transaction_uuid: transactionUuid,
      product_code: productCode,
      success_url: returnUrl,
      failure_url: returnUrl,
      signed_field_names: REQUEST_SIGNED_FIELDS
    };
    fields.signature = signEsewaFields(fields, REQUEST_SIGNED_FIELDS, secretKey);

    return { kind: "form", action: formUrl, fields };
  },

  async verifyReturn(params, reference): Promise<ProviderVerification> {
    const { productCode, secretKey, statusUrl } = config();
    if (!productCode || !secretKey) {
      throw errors.notFound("Unknown payment provider");
    }

    const data = params.get("data");
    if (!data) {
      // The customer came back without a payload (back button, cancellation).
      // Nothing can be asserted, so the payment stays pending.
      return {
        reference,
        outcome: "pending",
        transactionId: null,
        amountPaisa: null,
        raw: { reason: "missing_data" }
      };
    }

    let payload: Record<string, unknown>;
    try {
      const decoded = decodeBase64Json(data);
      if (!decoded || typeof decoded !== "object") throw new Error("not an object");
      payload = decoded as Record<string, unknown>;
    } catch {
      throw errors.badRequest("Malformed eSewa response");
    }

    const listed = String(payload.signed_field_names ?? "").split(",");
    if (!REQUIRED_RESPONSE_FIELDS.every((field) => listed.includes(field))) {
      throw errors.badRequest("eSewa response is missing signed fields");
    }
    if (!verifyEsewaSignature(payload, secretKey)) {
      throw errors.badRequest("Invalid eSewa signature");
    }

    const transactionUuid = String(payload.transaction_uuid ?? "");
    if (transactionUuid !== esewaTransactionUuid(reference)) {
      throw errors.badRequest("eSewa response does not match this payment attempt");
    }

    const totalAmount = String(payload.total_amount ?? "");
    const callbackAmount = parseEsewaAmount(totalAmount);
    const callbackStatus = mapEsewaStatus(String(payload.status ?? ""));

    if (callbackStatus !== "paid") {
      return {
        reference,
        outcome: callbackStatus,
        transactionId: payload.transaction_code ? String(payload.transaction_code) : null,
        amountPaisa: callbackAmount,
        raw: payload
      };
    }

    // The redirect is only a claim. The status API decides, and it must be
    // asked with the same amount string that was signed.
    let status: { status?: string; ref_id?: string };
    try {
      status = await lookupStatus(statusUrl, productCode, transactionUuid, totalAmount);
    } catch {
      return {
        reference,
        outcome: "pending",
        transactionId: null,
        amountPaisa: callbackAmount,
        raw: { ...payload, verification: "status_api_unreachable" }
      };
    }

    return {
      reference,
      outcome: mapEsewaStatus(String(status.status ?? "")),
      transactionId: status.ref_id ? String(status.ref_id) : payload.transaction_code
        ? String(payload.transaction_code)
        : null,
      amountPaisa: callbackAmount,
      raw: { callback: payload, status }
    };
  },

  async refund(input: ProviderRefundInput) {
    void input;
    throw errors.badRequest(
      "eSewa has no public refund API. Refund in the eSewa merchant panel, then complete the refund here with the bank reference."
    );
  }
};
