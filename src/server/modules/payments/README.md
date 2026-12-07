# payments Module

`services/payments.ts` owns every payment state change. Provider-specific
protocol work lives in `providers/` and never writes to the database.

## Flow

1. `startPaymentAttempt` creates an attempt and asks the provider to initiate.
   - eSewa returns signed form fields; the customer is sent to
     `/checkout/payment/redirect`, which POSTs them.
   - Khalti returns a hosted `payment_url`; the customer is redirected there.
   - With no credentials the attempt falls back to the sandbox simulator.
2. The provider returns the customer to
   `/api/v1/payments/returns/{provider}/{reference}`.
3. The adapter verifies the return server-to-server (eSewa: response signature
   plus the transaction-status API; Khalti: `POST /epayment/lookup/`), and
   `settleProviderReturn` settles it through `applySuccessfulPayment`.
4. Refunds go through `createRefund` / `completeRefund`. Khalti refunds call
   `/api/merchant-transaction/{transaction_id}/refund/` when the adapter is
   configured. eSewa has no public refund API, so its refunds stay manual and
   must be completed with a bank reference after the merchant panel is used.

## Credentials

| Variable | Purpose |
| --- | --- |
| `ESEWA_PRODUCT_CODE` | eSewa merchant product code |
| `ESEWA_SECRET_KEY` | HMAC secret for request and response signatures |
| `ESEWA_FORM_URL` | ePay v2 form endpoint (defaults to sandbox) |
| `ESEWA_STATUS_URL` | transaction status endpoint (defaults to sandbox) |
| `KHALTI_SECRET_KEY` | Khalti live secret key for the sandbox or production admin |
| `KHALTI_BASE_URL` | API base (defaults to `https://dev.khalti.com/api/v2`) |

Signatures and payload formats follow
[eSewa ePay v2](https://developer.esewa.com.np/pages/Epay-V2) and
[Khalti ePayment](https://docs.khalti.com/khalti-epayment/). Re-check both
before going live; provider field names and status codes can change.
