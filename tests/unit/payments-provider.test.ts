import assert from "node:assert/strict";
import test from "node:test";
import {
  esewaAdapter,
  esewaTransactionUuid,
  mapKhaltiStatus,
  parseEsewaAmount,
  paisaToRupees,
  khaltiRefundUrl,
  signEsewaFields,
  verifyEsewaSignature
} from "@/server/modules/payments/providers";

const SECRET = "8gBm/:&EnhH.1/q";

test("eSewa signs the documented field order and verifies a round trip", () => {
  const fields = {
    total_amount: "1000.00",
    transaction_uuid: "abc-123",
    product_code: "EPAYTEST"
  };
  const signature = signEsewaFields(fields, "total_amount,transaction_uuid,product_code", SECRET);
  assert.match(signature, /^[A-Za-z0-9+/]+={0,2}$/);

  const signed = { ...fields, signed_field_names: "total_amount,transaction_uuid,product_code", signature };
  assert.equal(verifyEsewaSignature(signed, SECRET), true);
  assert.equal(
    verifyEsewaSignature({ ...signed, total_amount: "999.00" }, SECRET),
    false,
    "a changed amount must not verify"
  );
  assert.equal(verifyEsewaSignature({ ...signed, signed_field_names: undefined }, SECRET), false);
});

test("eSewa transaction ids stay inside the allowed character set", () => {
  const reference = "Zx_9-fQ3_random-token_";
  const uuid = esewaTransactionUuid(reference);
  assert.match(uuid, /^[A-Za-z0-9-]+$/);
  assert.equal(esewaTransactionUuid(reference), uuid, "must be deterministic");
  assert.notEqual(esewaTransactionUuid(reference), esewaTransactionUuid(`${reference}x`));
});

test("eSewa amounts are converted from formatted rupees to paisa", () => {
  assert.equal(parseEsewaAmount("1000.0"), 100000);
  assert.equal(parseEsewaAmount("1,000.50"), 100050);
  assert.equal(parseEsewaAmount(1000), 100000);
  assert.equal(parseEsewaAmount("not-a-number"), null);
  assert.equal(paisaToRupees(150050), "1500.50");
});

test("Khalti statuses never treat an unknown or refunded state as paid", () => {
  assert.equal(mapKhaltiStatus("Completed", false), "paid");
  assert.equal(mapKhaltiStatus("Completed", true), "pending");
  assert.equal(mapKhaltiStatus("User canceled", false), "failed");
  assert.equal(mapKhaltiStatus("Expired", false), "failed");
  assert.equal(mapKhaltiStatus("Initiated", false), "pending");
  assert.equal(mapKhaltiStatus("Refunded", false), "pending");
  assert.equal(mapKhaltiStatus("Something new", false), "pending");
});

test("Khalti refunds use the endpoint outside /v2", () => {
  assert.equal(
    khaltiRefundUrl("https://dev.khalti.com/api/v2", "txn-1"),
    "https://dev.khalti.com/api/merchant-transaction/txn-1/refund/"
  );
});

test("adapters refuse to verify without credentials instead of trusting the redirect", async () => {
  delete process.env.ESEWA_PRODUCT_CODE;
  delete process.env.ESEWA_SECRET_KEY;

  await assert.rejects(
    esewaAdapter.verifyReturn(new URLSearchParams({ data: "e30=" }), "ref"),
    /Unknown payment provider/
  );
  await assert.rejects(
    esewaAdapter.refund({ transactionId: "t", amountPaisa: 100, isFull: true }),
    /no public refund API/
  );
});

test("eSewa rejects a forged return payload when configured", async () => {
  process.env.ESEWA_PRODUCT_CODE = "EPAYTEST";
  process.env.ESEWA_SECRET_KEY = SECRET;
  try {
    const forged = Buffer.from(
      JSON.stringify({
        transaction_code: "X",
        status: "COMPLETE",
        total_amount: "1000.0",
        transaction_uuid: esewaTransactionUuid("ref"),
        product_code: "EPAYTEST",
        signed_field_names: "transaction_code,status,total_amount,transaction_uuid,product_code",
        signature: "0".repeat(44)
      })
    ).toString("base64");

    await assert.rejects(
      esewaAdapter.verifyReturn(new URLSearchParams({ data: forged }), "ref"),
      /Invalid eSewa signature/
    );
  } finally {
    delete process.env.ESEWA_PRODUCT_CODE;
    delete process.env.ESEWA_SECRET_KEY;
  }
});
