import "dotenv/config";
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { expireDueReservations } from "@/server/services/orders";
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

async function stockedProduct(stock: number, pricePaisa = 120000) {
  const owner = await loginOwner();
  counter += 1;
  const slug = `checkout-${Date.now().toString(36)}-${counter}`;
  const created = await owner.client.post("/api/v1/admin/products", {
    name: `Checkout Test ${counter}`,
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
  assert.equal(variant.status, 201, JSON.stringify(variant.body));
  await owner.client.post(`/api/v1/admin/products/${productId}/images`, {
    storageKey: `${slug}.jpg`,
    isPrimary: true
  });
  const published = await owner.client.post(`/api/v1/admin/products/${productId}/publish`, {});
  assert.equal(published.status, 200, JSON.stringify(published.body));
  const row = await sqlOne<{ id: string; public_id: string }>(
    "SELECT id::text, public_id FROM product_variants WHERE sku = $1",
    [`SKU-${slug}`]
  );
  assert.ok(row);
  return { variantId: row.public_id, internalVariantId: row.id };
}

function orderBody(addressId: string, overrides: Record<string, unknown> = {}) {
  return { addressId, paymentMethod: "cod", termsAccepted: true, ...overrides };
}

test("quote totals are tax-inclusive and require the customer's own address", async () => {
  const product = await stockedProduct(5);
  const alice = await login();
  const bob = await login();
  const aliceAddress = await createAddress(alice.client);
  const bobAddress = await createAddress(bob.client);
  await addToCart(alice.client, product.variantId, 2);

  const quote = await alice.client.post("/api/v1/checkout/quote", {
    addressId: aliceAddress.id,
    paymentMethod: "cod"
  });
  assert.equal(quote.status, 200, JSON.stringify(quote.body));
  assert.equal(quote.body.data.taxIncluded, true);
  assert.equal(quote.body.data.taxPaisa, 0);
  assert.equal(quote.body.data.subtotalPaisa, 240000);
  assert.ok(quote.body.data.grandTotalPaisa > quote.body.data.subtotalPaisa);

  const someoneElses = await alice.client.post("/api/v1/checkout/quote", {
    addressId: bobAddress.id,
    paymentMethod: "cod"
  });
  assert.equal(someoneElses.status, 404);
});

test("an inactive delivery zone is rejected", async () => {
  const product = await stockedProduct(2);
  const customer = await login();
  const address = await createAddress(customer.client);
  await addToCart(customer.client, product.variantId, 1);

  const zone = await sqlOne<{ public_id: string }>(
    `INSERT INTO delivery_zones (public_id, code, name, delivery_fee_paisa, is_active, is_serviceable)
     VALUES (gen_random_uuid(), $1, 'Closed Zone', 5000, false, true)
     RETURNING public_id`,
    [`closed-${Date.now()}`]
  );
  assert.ok(zone);
  const quote = await customer.client.post("/api/v1/checkout/quote", {
    addressId: address.id,
    deliveryZoneId: zone.public_id,
    paymentMethod: "cod"
  });
  assert.equal(quote.status, 400);
});

test("coupon limits, expiry and minimum order are enforced", async () => {
  const owner = await loginOwner();
  const product = await stockedProduct(10, 200000);
  const code = `SAVE-${Date.now().toString(36).toUpperCase()}`;
  const created = await owner.client.post("/api/v1/admin/coupons", {
    code,
    discountType: "fixed",
    discountValue: 50000,
    minimumOrderPaisa: 150000,
    usageLimitTotal: 1,
    isActive: true
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));

  const first = await login();
  const firstAddress = await createAddress(first.client);
  await addToCart(first.client, product.variantId, 1);
  const quote = await first.client.post("/api/v1/checkout/quote", {
    addressId: firstAddress.id,
    couponCode: code,
    paymentMethod: "cod"
  });
  assert.equal(quote.status, 200, JSON.stringify(quote.body));
  assert.equal(quote.body.data.discountPaisa, 50000);
  const placed = await first.client.post(
    "/api/v1/checkout/orders",
    orderBody(firstAddress.id, { couponCode: code }),
    { "idempotency-key": `coupon-${Date.now()}` }
  );
  assert.equal(placed.status, 201, JSON.stringify(placed.body));

  const second = await login();
  const secondAddress = await createAddress(second.client);
  await addToCart(second.client, product.variantId, 1);
  const exhausted = await second.client.post("/api/v1/checkout/quote", {
    addressId: secondAddress.id,
    couponCode: code,
    paymentMethod: "cod"
  });
  assert.equal(exhausted.status, 400);
  assert.match(exhausted.body.error.message, /usage limit/i);

  const tinyCode = `TINY-${Date.now().toString(36).toUpperCase()}`;
  await owner.client.post("/api/v1/admin/coupons", {
    code: tinyCode,
    discountType: "fixed",
    discountValue: 1000,
    minimumOrderPaisa: 900000,
    isActive: true
  });
  const belowMinimum = await second.client.post("/api/v1/checkout/quote", {
    addressId: secondAddress.id,
    couponCode: tinyCode,
    paymentMethod: "cod"
  });
  assert.equal(belowMinimum.status, 400);
  assert.match(belowMinimum.body.error.message, /minimum order/i);

  const expiredCode = `OLD-${Date.now().toString(36).toUpperCase()}`;
  await owner.client.post("/api/v1/admin/coupons", {
    code: expiredCode,
    discountType: "fixed",
    discountValue: 1000,
    endsAt: new Date(Date.now() - 86_400_000).toISOString(),
    isActive: true
  });
  const expired = await second.client.post("/api/v1/checkout/quote", {
    addressId: secondAddress.id,
    couponCode: expiredCode,
    paymentMethod: "cod"
  });
  assert.equal(expired.status, 400);
  assert.match(expired.body.error.message, /expired/i);
});

test("reusing an idempotency key with a different payload is rejected", async () => {
  const product = await stockedProduct(4);
  const customer = await login();
  const address = await createAddress(customer.client);
  await addToCart(customer.client, product.variantId, 1);
  const key = `changed-${Date.now()}`;
  const first = await customer.client.post("/api/v1/checkout/orders", orderBody(address.id), {
    "idempotency-key": key
  });
  assert.equal(first.status, 201);
  const changed = await customer.client.post(
    "/api/v1/checkout/orders",
    orderBody(address.id, { customerNote: "Different payload" }),
    { "idempotency-key": key }
  );
  assert.equal(changed.status, 409);
});

test("a failed checkout rolls back order, reservation and cart changes", async () => {
  const product = await stockedProduct(1);
  const customer = await login();
  const address = await createAddress(customer.client);
  await addToCart(customer.client, product.variantId, 1);

  // Another shopper takes the last unit after this cart was built.
  await sql("UPDATE inventory SET reserved_qty = 1 WHERE variant_id = $1", [
    product.internalVariantId
  ]);
  const ordersBefore = await sqlOne<{ count: string }>(
    "SELECT count(*) FROM orders WHERE user_id = (SELECT id FROM users WHERE phone_e164 = $1)",
    [customer.phone]
  );

  const failed = await customer.client.post(
    "/api/v1/checkout/orders",
    orderBody(address.id),
    { "idempotency-key": `rollback-${Date.now()}` }
  );
  assert.equal(failed.status, 409);

  const ordersAfter = await sqlOne<{ count: string }>(
    "SELECT count(*) FROM orders WHERE user_id = (SELECT id FROM users WHERE phone_e164 = $1)",
    [customer.phone]
  );
  assert.equal(ordersAfter?.count, ordersBefore?.count);
  const cart = await customer.client.get("/api/v1/cart");
  assert.equal(cart.body.data.itemCount, 1, "cart survives a failed checkout");
  await sql("UPDATE inventory SET reserved_qty = 0 WHERE variant_id = $1", [
    product.internalVariantId
  ]);
});

test("customers cannot read or cancel another customer's order", async () => {
  const product = await stockedProduct(3);
  const alice = await login();
  const bob = await login();
  const aliceAddress = await createAddress(alice.client);
  await addToCart(alice.client, product.variantId, 1);
  const placed = await alice.client.post(
    "/api/v1/checkout/orders",
    orderBody(aliceAddress.id),
    { "idempotency-key": `own-${Date.now()}` }
  );
  assert.equal(placed.status, 201);
  const orderId = placed.body.data.orderId as string;

  assert.equal((await bob.client.get(`/api/v1/orders/${orderId}`)).status, 404);
  const cancel = await bob.client.post(`/api/v1/orders/${orderId}/cancel`, {
    reason: "Not mine"
  });
  assert.equal(cancel.status, 404);
  const tracking = await bob.client.get(`/api/v1/orders/${orderId}/tracking`);
  assert.equal(tracking.status, 404);
});

test("expired COD orders cannot be confirmed and cannot be cancelled twice", async () => {
  const product = await stockedProduct(2);
  const customer = await login();
  const address = await createAddress(customer.client);
  await addToCart(customer.client, product.variantId, 1);
  const placed = await customer.client.post(
    "/api/v1/checkout/orders",
    orderBody(address.id),
    { "idempotency-key": `cod-expiry-${Date.now()}` }
  );
  assert.equal(placed.status, 201);
  const orderId = placed.body.data.orderId as string;

  await sql(
    `UPDATE orders SET reservation_expires_at = now() - interval '1 minute' WHERE public_id = $1`,
    [orderId]
  );
  await sql(
    `UPDATE stock_reservations SET expires_at = now() - interval '1 minute'
      WHERE order_id = (SELECT id FROM orders WHERE public_id = $1)`,
    [orderId]
  );
  const expired = await expireDueReservations();
  assert.ok(expired.expired >= 1);

  const confirm = await customer.client.post(`/api/v1/orders/${orderId}/confirm-cod`, {
    confirmation: true
  });
  assert.equal(confirm.status, 409, "cancel order cannot be confirmed");

  const order = await sqlOne<{ status: string }>(
    "SELECT status FROM orders WHERE public_id = $1",
    [orderId]
  );
  assert.equal(order?.status, "cancelled");
  const stock = await sqlOne<{ reserved_qty: number }>(
    "SELECT reserved_qty FROM inventory WHERE variant_id = $1",
    [product.internalVariantId]
  );
  assert.equal(stock?.reserved_qty, 0);
});

test("COD confirmation moves the order to confirmed exactly once", async () => {
  const product = await stockedProduct(2);
  const customer = await login();
  const address = await createAddress(customer.client);
  await addToCart(customer.client, product.variantId, 1);
  const placed = await customer.client.post(
    "/api/v1/checkout/orders",
    orderBody(address.id),
    { "idempotency-key": `cod-confirm-${Date.now()}` }
  );
  const orderId = placed.body.data.orderId as string;

  const confirmed = await customer.client.post(`/api/v1/orders/${orderId}/confirm-cod`, {
    confirmation: true
  });
  assert.equal(confirmed.status, 200);
  const again = await customer.client.post(`/api/v1/orders/${orderId}/confirm-cod`, {
    confirmation: true
  });
  assert.equal(again.status, 409);

  const order = await customer.client.get(`/api/v1/orders/${orderId}`);
  assert.equal(order.body.data.status, "confirmed");
  assert.ok(Array.isArray(order.body.data.history));
  const reservation = await sqlOne<{ expires_at: string | null }>(
    `SELECT expires_at FROM stock_reservations
      WHERE order_id = (SELECT id FROM orders WHERE public_id = $1)`,
    [orderId]
  );
  assert.equal(reservation?.expires_at, null, "paid/confirmed reservations do not expire");
});

test("guest checkout is not possible", async () => {
  const guest = new Client();
  const response = await guest.post("/api/v1/checkout/orders", orderBody("00000000-0000-4000-8000-000000000000"), {
    "idempotency-key": `guest-${Date.now()}`
  });
  assert.equal(response.status, 401);
  assert.equal((await guest.post("/api/v1/checkout/quote", { paymentMethod: "cod" })).status, 401);
});

test("a stale expected total returns PRICE_CHANGED and creates no order", async () => {
  const product = await stockedProduct(3, 150000);
  const customer = await login();
  const address = await createAddress(customer.client);
  await addToCart(customer.client, product.variantId, 1);

  const quote = await customer.client.post("/api/v1/checkout/quote", {
    addressId: address.id,
    paymentMethod: "cod"
  });
  assert.equal(quote.status, 200, JSON.stringify(quote.body));
  const seenTotal = quote.body.data.grandTotalPaisa as number;

  const mismatched = await customer.client.post(
    "/api/v1/checkout/orders",
    orderBody(address.id, { expectedGrandTotalPaisa: seenTotal - 100 }),
    { "idempotency-key": `stale-${Date.now()}` }
  );
  assert.equal(mismatched.status, 409);
  assert.equal(mismatched.body.error.code, "PRICE_CHANGED");
  assert.equal(mismatched.body.error.details.grandTotalPaisa, seenTotal);

  // The store raises the price after the customer saw the quote.
  await sql(
    `UPDATE products SET base_price_paisa = base_price_paisa + 50000
      WHERE id = (SELECT product_id FROM product_variants WHERE public_id = $1)`,
    [product.variantId]
  );
  const priceChanged = await customer.client.post(
    "/api/v1/checkout/orders",
    orderBody(address.id, { expectedGrandTotalPaisa: seenTotal }),
    { "idempotency-key": `raised-${Date.now()}` }
  );
  assert.equal(priceChanged.status, 409);
  assert.equal(priceChanged.body.error.code, "PRICE_CHANGED");
  assert.equal(priceChanged.body.error.details.grandTotalPaisa, seenTotal + 50000);

  const orders = await sqlOne<{ count: string }>(
    "SELECT count(*) FROM orders WHERE user_id = (SELECT id FROM users WHERE phone_e164 = $1)",
    [customer.phone]
  );
  assert.equal(orders?.count, "0", "no order is created for a stale total");
  const cart = await customer.client.get("/api/v1/cart");
  assert.equal(cart.body.data.itemCount, 1, "cart survives the price change");
  const stock = await sqlOne<{ reserved_qty: number }>(
    "SELECT reserved_qty FROM inventory WHERE variant_id = $1",
    [product.internalVariantId]
  );
  assert.equal(stock?.reserved_qty, 0, "no stock is reserved for a stale total");

  const accepted = await customer.client.post(
    "/api/v1/checkout/orders",
    orderBody(address.id, { expectedGrandTotalPaisa: seenTotal + 50000 }),
    { "idempotency-key": `fresh-${Date.now()}` }
  );
  assert.equal(accepted.status, 201, JSON.stringify(accepted.body));
});
