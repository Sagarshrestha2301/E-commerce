import "dotenv/config";
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { signProviderEvent } from "@/server/services/payments";
import {
  Client,
  addToCart,
  closeDb,
  createAddress,
  login,
  loginOwner,
  sql,
  sqlOne
} from "./helpers";

after(closeDb);

let counter = 0;

async function stockedProduct(stock = 5, pricePaisa = 100000) {
  const owner = await loginOwner();
  counter += 1;
  const slug = `pay-${Date.now().toString(36)}-${counter}`;
  const created = await owner.client.post("/api/v1/admin/products", {
    name: `Payment Test ${counter}`,
    slug,
    basePricePaisa: pricePaisa,
    status: "draft",
    categoryIds: [],
    audienceCodes: []
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const productId = created.body.data.id as string;
  const variant = await owner.client.post(`/api/v1/admin/products/${productId}/variants`, {
    sku: `SKU-${slug}`,
    sizeCode: "m",
    initialStock: stock
  });
  assert.equal(variant.status, 201);
  await owner.client.post(`/api/v1/admin/products/${productId}/images`, {
    storageKey: `${slug}.jpg`,
    isPrimary: true
  });
  await owner.client.post(`/api/v1/admin/products/${productId}/publish`, {});
  const row = await sqlOne<{ public_id: string }>(
    "SELECT public_id FROM product_variants WHERE sku = $1",
    [`SKU-${slug}`]
  );
  assert.ok(row);
  return row.public_id;
}

async function unpaidOnlineOrder() {
  const variantId = await stockedProduct();
  const customer = await login();
  const address = await createAddress(customer.client);
  assert.equal((await addToCart(customer.client, variantId, 1)).status, 200);
  const placed = await customer.client.post(
    "/api/v1/checkout/orders",
    { addressId: address.id, paymentMethod: "esewa", termsAccepted: true },
    { "idempotency-key": `pay-${Date.now()}-${Math.random().toString(36).slice(2)}` }
  );
  assert.equal(placed.status, 201, JSON.stringify(placed.body));
  return {
    customer,
    orderId: placed.body.data.orderId as string,
    paymentId: placed.body.data.payment.id as string,
    amountPaisa: placed.body.data.grandTotal.amountPaisa as number
  };
}

type EventInput = {
  provider: "esewa" | "khalti";
  eventId: string;
  transactionId: string;
  paymentId: string;
  amountPaisa: number;
  currency?: string;
  status: "success" | "failure";
  eventType?: string;
  signature?: string;
};

function event(input: EventInput) {
  const signed = {
    provider: input.provider,
    eventId: input.eventId,
    transactionId: input.transactionId,
    amountPaisa: input.amountPaisa,
    status: input.status
  };
  return {
    eventId: input.eventId,
    eventType: input.eventType ?? "payment.completed",
    transactionId: input.transactionId,
    paymentId: input.paymentId,
    amountPaisa: input.amountPaisa,
    currency: input.currency ?? "NPR",
    status: input.status,
    signature: input.signature ?? signProviderEvent(signed),
    payload: { source: "integration-test" }
  };
}

function sendWebhook(provider: string, body: unknown) {
  return new Client().post(`/api/v1/payments/webhooks/${provider}`, body);
}

test("a signed provider success marks the payment paid and confirms the order", async () => {
  const { customer, paymentId, amountPaisa } = await unpaidOnlineOrder();
  const response = await sendWebhook(
    "esewa",
    event({
      provider: "esewa",
      eventId: `evt-${Date.now()}`,
      transactionId: `TXN-${Date.now()}`,
      paymentId,
      amountPaisa,
      status: "success"
    })
  );
  assert.equal(response.status, 200, JSON.stringify(response.body));

  const payment = await customer.client.get(`/api/v1/payments/${paymentId}`);
  assert.equal(payment.body.data.status, "paid");
  assert.ok(payment.body.data.paidAt);
  const order = await customer.client.get(`/api/v1/orders/${payment.body.data.orderId}`);
  assert.equal(order.body.data.status, "confirmed");
});

test("wrong amount, currency, provider and signature are rejected", async () => {
  const { paymentId, amountPaisa } = await unpaidOnlineOrder();
  const base = {
    provider: "esewa" as const,
    eventId: `evt-bad-${Date.now()}`,
    transactionId: `TXN-BAD-${Date.now()}`,
    paymentId,
    amountPaisa,
    status: "success" as const
  };

  const wrongAmount = await sendWebhook(
    "esewa",
    event({ ...base, amountPaisa: amountPaisa - 1, eventId: `${base.eventId}-amount` })
  );
  assert.equal(wrongAmount.status, 400);

  const wrongCurrency = await sendWebhook(
    "esewa",
    event({ ...base, currency: "USD", eventId: `${base.eventId}-currency` })
  );
  assert.equal(wrongCurrency.status, 400);

  const wrongProvider = await sendWebhook(
    "khalti",
    event({ ...base, provider: "khalti", eventId: `${base.eventId}-provider` })
  );
  assert.equal(wrongProvider.status, 400);

  const badSignature = await sendWebhook(
    "esewa",
    event({
      ...base,
      eventId: `${base.eventId}-signature`,
      signature: "0".repeat(64)
    })
  );
  assert.equal(badSignature.status, 400);

  const payment = await sqlOne<{ status: string }>(
    "SELECT status FROM payments WHERE public_id = $1",
    [paymentId]
  );
  assert.equal(payment?.status, "pending", "no rejection can mark the payment paid");
});

test("duplicate callbacks are idempotent", async () => {
  const { paymentId, amountPaisa } = await unpaidOnlineOrder();
  const body = event({
    provider: "esewa",
    eventId: `dup-${Date.now()}`,
    transactionId: `TXN-DUP-${Date.now()}`,
    paymentId,
    amountPaisa,
    status: "success"
  });
  const first = await sendWebhook("esewa", body);
  assert.equal(first.status, 200);
  const replay = await sendWebhook("esewa", body);
  assert.equal(replay.status, 200);
  assert.equal(replay.body.data.status, "duplicate");

  const payment = await sqlOne<{ status: string }>(
    "SELECT status FROM payments WHERE public_id = $1",
    [paymentId]
  );
  assert.equal(payment?.status, "paid");
  const events = await sqlOne<{ count: string }>(
    "SELECT count(*) FROM payment_provider_events WHERE payment_id = (SELECT id FROM payments WHERE public_id = $1)",
    [paymentId]
  );
  assert.equal(Number(events?.count), 1);
});

test("a late failure callback cannot regress a paid payment", async () => {
  const { paymentId, amountPaisa } = await unpaidOnlineOrder();
  const success = await sendWebhook(
    "esewa",
    event({
      provider: "esewa",
      eventId: `late-ok-${Date.now()}`,
      transactionId: `TXN-LATE-${Date.now()}`,
      paymentId,
      amountPaisa,
      status: "success"
    })
  );
  assert.equal(success.status, 200);

  const lateFailure = await sendWebhook(
    "esewa",
    event({
      provider: "esewa",
      eventId: `late-fail-${Date.now()}`,
      transactionId: `TXN-LATE-${Date.now()}`,
      paymentId,
      amountPaisa,
      status: "failure"
    })
  );
  assert.equal(lateFailure.status, 200);

  const payment = await sqlOne<{ status: string }>(
    "SELECT status FROM payments WHERE public_id = $1",
    [paymentId]
  );
  assert.equal(payment?.status, "paid", "paid state is terminal for failure events");
});

test("a late success after cancellation opens a refund instead of resurrecting the order", async () => {
  const { customer, orderId, paymentId, amountPaisa } = await unpaidOnlineOrder();
  const cancelled = await customer.client.post(`/api/v1/orders/${orderId}/cancel`, {
    reason: "Customer changed their mind"
  });
  assert.equal(cancelled.status, 200, JSON.stringify(cancelled.body));

  const response = await sendWebhook(
    "esewa",
    event({
      provider: "esewa",
      eventId: `late-success-${Date.now()}`,
      transactionId: `TXN-RECON-${Date.now()}`,
      paymentId,
      amountPaisa,
      status: "success"
    })
  );
  assert.equal(response.status, 200, JSON.stringify(response.body));

  const order = await sqlOne<{ status: string }>(
    "SELECT status FROM orders WHERE public_id = $1",
    [orderId]
  );
  assert.equal(order?.status, "cancelled");
  const refund = await sqlOne<{ amount_paisa: string; status: string }>(
    "SELECT amount_paisa::text, status FROM refunds WHERE payment_id = (SELECT id FROM payments WHERE public_id = $1)",
    [paymentId]
  );
  assert.ok(refund);
  assert.equal(Number(refund.amount_paisa), amountPaisa);
  assert.equal(refund.status, "pending");
});

test("failed attempts stay failed and retries create distinct attempts", async () => {
  const { customer, paymentId } = await unpaidOnlineOrder();

  const first = await customer.client.post(`/api/v1/payments/${paymentId}/attempts`, {});
  assert.equal(first.status, 201, JSON.stringify(first.body));
  const second = await customer.client.post(`/api/v1/payments/${paymentId}/attempts`, {});
  assert.equal(second.status, 201);
  assert.notEqual(first.body.data.attemptId, second.body.data.attemptId);

  const failed = await customer.client.post(
    `/api/v1/payments/attempts/${first.body.data.attemptId}/simulate`,
    { outcome: "failure" }
  );
  assert.equal(failed.status, 200);
  assert.equal(failed.body.data.status, "failed");
  const payment = await customer.client.get(`/api/v1/payments/${paymentId}`);
  assert.equal(payment.body.data.status, "failed");

  const closed = await customer.client.post(
    `/api/v1/payments/attempts/${first.body.data.attemptId}/simulate`,
    { outcome: "success" }
  );
  assert.equal(closed.status, 409, "a closed attempt cannot later report success");
  const order = await customer.client.get(`/api/v1/orders/${payment.body.data.orderId}`);
  assert.equal(order.body.data.status, "pending", "no false success");
});

test("refunds cannot exceed the captured amount", async () => {
  const { customer, paymentId, amountPaisa } = await unpaidOnlineOrder();
  const success = await sendWebhook(
    "esewa",
    event({
      provider: "esewa",
      eventId: `refund-ok-${Date.now()}`,
      transactionId: `TXN-REF-${Date.now()}`,
      paymentId,
      amountPaisa,
      status: "success"
    })
  );
  assert.equal(success.status, 200);
  const owner = await loginOwner();

  const tooMuch = await owner.client.post(
    `/api/v1/admin/payments/${paymentId}/refunds`,
    { amountPaisa: amountPaisa + 1, reason: "Too much" },
    { "idempotency-key": `refund-too-much-${Date.now()}` }
  );
  assert.equal(tooMuch.status, 400);

  const partial = await owner.client.post(
    `/api/v1/admin/payments/${paymentId}/refunds`,
    { amountPaisa: Math.floor(amountPaisa / 2), reason: "Partial refund" },
    { "idempotency-key": `refund-partial-${Date.now()}` }
  );
  assert.equal(partial.status, 201, JSON.stringify(partial.body));

  const rest = await owner.client.post(
    `/api/v1/admin/payments/${paymentId}/refunds`,
    { amountPaisa: amountPaisa, reason: "Rest" },
    { "idempotency-key": `refund-rest-${Date.now()}` }
  );
  assert.equal(rest.status, 400, "committed refunds count against the remaining balance");

  const completed = await owner.client.post(
    `/api/v1/admin/refunds/${partial.body.data.id}/complete`,
    {}
  );
  assert.equal(completed.status, 200);
  const payment = await customer.client.get(`/api/v1/payments/${paymentId}`);
  assert.equal(payment.body.data.status, "partially_refunded");
});

test("webhooks for unknown payments are rejected", async () => {
  const response = await sendWebhook(
    "esewa",
    event({
      provider: "esewa",
      eventId: `unknown-${Date.now()}`,
      transactionId: `TXN-UNKNOWN-${Date.now()}`,
      paymentId: "00000000-0000-4000-8000-000000000000",
      amountPaisa: 100,
      status: "success"
    })
  );
  assert.equal(response.status, 404);
});

test("customers cannot read another customer's payment", async () => {
  const { paymentId } = await unpaidOnlineOrder();
  const stranger = await login();
  const response = await stranger.client.get(`/api/v1/payments/${paymentId}`);
  assert.equal(response.status, 404);
});

test("COD payments cannot be started online", async () => {
  const variantId = await stockedProduct(2);
  const customer = await login();
  const address = await createAddress(customer.client);
  await addToCart(customer.client, variantId, 1);
  const placed = await customer.client.post(
    "/api/v1/checkout/orders",
    { addressId: address.id, paymentMethod: "cod", termsAccepted: true },
    { "idempotency-key": `cod-pay-${Date.now()}` }
  );
  const attempt = await customer.client.post(
    `/api/v1/payments/${placed.body.data.payment.id}/attempts`,
    {}
  );
  assert.equal(attempt.status, 400);
  void sql;
});
