import { errors } from "@/lib/errors";
import { logger } from "@/lib/logger";

export type SmsMessage = { to: string; message: string };

type SmsFetch = (url: string, init: RequestInit) => Promise<Response>;

type SmsOptions = {
  url?: string;
  key?: string;
  timeoutMs?: number;
  fetchImpl?: SmsFetch;
};

/**
 * Sends one SMS through the configured HTTP provider.
 *
 * The provider contract is deliberately generic (POST JSON with a bearer key)
 * because the final Nepali SMS vendor is still a launch decision. Any network
 * error, timeout or non-2xx response surfaces as a 500 so the caller does not
 * present a "code sent" screen when nothing was delivered.
 */
export async function sendSms(message: SmsMessage, options: SmsOptions = {}): Promise<void> {
  const url = options.url ?? process.env.SMS_API_URL;
  const key = options.key ?? process.env.SMS_API_KEY;
  if (!url || !key) throw errors.server("SMS provider is not configured");

  const fetchImpl = options.fetchImpl ?? fetch;
  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${key}`
      },
      body: JSON.stringify({ to: message.to, message: message.message }),
      signal: AbortSignal.timeout(options.timeoutMs ?? 10_000)
    });
  } catch (error) {
    logger.error("sms.send_failed", {
      to: message.to.slice(0, 7) + "***",
      reason: error instanceof Error ? error.name : "unknown"
    });
    throw errors.server("Could not send the verification code");
  }

  if (!response.ok) {
    logger.error("sms.provider_error", { status: response.status });
    throw errors.server("Could not send the verification code");
  }
}
