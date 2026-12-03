import assert from "node:assert/strict";
import test from "node:test";
import { CUSTOMER_STATUS, canTransition } from "../../src/lib/order-status";

test("orders follow the fulfilment state machine", () => {
  assert.equal(canTransition("pending", "confirmed"), true);
  assert.equal(canTransition("confirmed", "processing"), true);
  assert.equal(canTransition("processing", "packed"), true);
  assert.equal(canTransition("packed", "ready_for_dispatch"), true);
  assert.equal(canTransition("ready_for_dispatch", "shipped"), true);
  assert.equal(canTransition("shipped", "delivered"), true);
  assert.equal(canTransition("delivered", "completed"), true);
});

test("illegal jumps are rejected", () => {
  assert.equal(canTransition("pending", "shipped"), false);
  assert.equal(canTransition("shipped", "processing"), false);
  assert.equal(canTransition("cancelled", "pending"), false);
  assert.equal(canTransition("returned", "delivered"), false);
});

test("delivery failures can be retried or cancelled", () => {
  assert.equal(canTransition("delivery_failed", "shipped"), true);
  assert.equal(canTransition("delivery_failed", "delivered"), true);
  assert.equal(canTransition("delivery_failed", "cancelled"), true);
});

test("customer-facing statuses avoid internal warehouse detail", () => {
  assert.equal(CUSTOMER_STATUS.processing, "Confirmed");
  assert.equal(CUSTOMER_STATUS.packed, "Confirmed");
  assert.equal(CUSTOMER_STATUS.ready_for_dispatch, "Confirmed");
  assert.equal(CUSTOMER_STATUS.delivery_failed, "Delivery failed");
});
