import { esewaAdapter } from "./esewa";
import { khaltiAdapter } from "./khalti";
import type { ProviderAdapter, ProviderCode } from "./types";

export type {
  InitiationInput,
  ProviderAdapter,
  ProviderCode,
  ProviderInitiation,
  ProviderRefundInput,
  ProviderVerification,
  VerificationOutcome
} from "./types";
export { esewaAdapter, esewaTransactionUuid, paisaToRupees, parseEsewaAmount, signEsewaFields, verifyEsewaSignature } from "./esewa";
export { khaltiAdapter, khaltiRefundUrl, mapKhaltiStatus } from "./khalti";

const ADAPTERS: Record<ProviderCode, ProviderAdapter> = {
  esewa: esewaAdapter,
  khalti: khaltiAdapter
};

export function getProviderAdapter(provider: string): ProviderAdapter | null {
  return ADAPTERS[provider as ProviderCode] ?? null;
}
