import "dotenv/config";
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { signProviderEvent } from "@/server/services/payments";
import {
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

async function productWithStock(stock: number, pricePaisa = 150000) {
  const owner = await loginOwner();
  counter += 1;
  const slug = `race-${Date.now().toString(36)}-${counter}`;
  const created = await owner.client.post("/api/v1/admin/products", {
    name: `Race Test ${counter}`,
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

async function readyCustomer(variantId: string, quantity = 1) {
  const customer = await login();
  const address = await createAddress(customer.client);
  const added = await addToCart(customer.client, variantId, quantity);
  assert.equal(added.status, 200, JSON.stringify(added.body));
  return { customer, address };
}

function place(
  customer: Awaited<ReturnType<typeof readyCustomer>>["customer"],
  addressId: string,
  extra: Record<string, unknown> = {}
) {
  return customer.client.post(
    "/api/v1/checkout/orders",
    { addressId, paymentMethod: "cod", termsAccepted: true, ...extra },
    { "idempotency-key": `race-${Date.now()}-${Math.random().toString(36).slice(2)}` }
  );
}

test("two concurrent checkouts cannot oversell the last unit", async () => {
  const product = await productWithStock(1);
  const first = await readyCustomer(product.variantId);
  const second = await readyCustomer(product.variantId);

  const results = await Promise.all([
    place(first.customer, first.address.id),
    place(second.customer, second.address.id)
  ]);
  const statuses = results.map((result) => result.status).sort();

  assert.equal(
    statuses.filter((status) => status === 201).length,
    1,
    `exactly one order should be placed, got ${JSON.stringify(statuses)}`
  );
  assert.equal(
    statuses.filter((status) => status === 409).length,
    1,
    `the loser should get a stock conflict, got ${JSON.stringify(statuses)}`
  );

  const inventory = await sqlOne<{ on_hand_qty: number; reserved_qty: number }>(
    "SELECT on_hand_qty, reserved_qty FROM inventory WHERE variant_id = $1",
    [product.internalVariantId]
  );
  assert.ok(inventory);
  assert.equal(inventory.reserved_qty, 1);
  assert.ok(inventory.reserved_qty <= inventory.on_hand_qty);
  const orders = await sql<{ count: string }>(
    `SELECT COUNT(*)::text AS count
       FROM orders o
       JOIN order_items i ON i.order_id = o.id
      WHERE i.variant_id = $1 AND o.status <> 'cancelled'`,
    [product.internalVariantId]
  );
  assert.equal(Number(orders[0]?.count), 1);
});

test("a coupon usage limit holds when checkouts arrive together", async () => {
  const owner = await loginOwner();
  const code = `RACE${Date.now().toString(36).toUpperCase()}`;
  const coupon = await owner.client.post("/api/v1/admin/coupons", {
    code,
    discountType: "fixed",
    discountValue: 10000,
    minimumOrderPaisa: 0,
    usageLimitTotal: 1,
    isActive: true
  });
  assert.equal(coupon.status, 201, JSON.stringify(coupon.body));

  const product = await productWithStock(5);
  const first = await readyCustomer(product.variantId);
  const second = await readyCustomer(product.variantId);

  const results = await Promise.all([
    place(first.customer, first.address.id, { couponCode: code }),
    place(second.customer, second.address.id, { couponCode: code })
  ]);
  const statuses = results.map((result) => result.status).sort();

  assert.equal(
    statuses.filter((status) => status === 201).length,
    1,
    `only one order may use the coupon, got ${JSON.stringify(statuses)}`
  );
  assert.equal(
    statuses.filter((status) => status === 400).length,
    1,
    `the other checkout should be rejected as a limited coupon, got ${JSON.stringify(statuses)}`
  );

  const redemptions = await sqlOne<{ count: string }>(
    `SELECT COUNT(*)::text AS count
       FROM coupon_redemptions r
       JOIN coupons c ON c.id = r.coupon_id
      WHERE c.code = $1`,
    [code]
  );
  assert.equal(Number(redemptions?.count), 1);
});

test("two concurrent full refunds cannot over-refund a captured payment", async () => {
  const product = await productWithStock(2, 120000);
  const { customer, address } = await readyCustomer(product.variantId);
  const placed = await customer.client.post(
    "/api/v1/checkout/orders",
    { addressId: address.id, paymentMethod: "esewa", termsAccepted: true },
    { "idempotency-key": `race-refund-${Date.now()}` }
  );
  assert.equal(placed.status, 201, JSON.stringify(placed.body));
  const paymentId = placed.body.data.payment.id as string;
  const amountPaisa = placed.body.data.grandTotal.amountPaisa as number;

  const eventId = `race-paid-${Date.now()}`;
  const transactionId = `TXN-RACE-${Date.now()}`;
  const verified = await customer.client.post("/api/v1/payments/webhooks/esewa", {
    eventId,
    eventType: "payment.completed",
    transactionId,
    paymentId,
    amountPaisa,
    currency: "NPR",
    status: "success",
    signature: signProviderEvent({
      provider: "esewa",
      eventId,
      transactionId,
      amountPaisa,
      status: "success"
    }),
    payload: { source: "concurrency-test" }
  });
  assert.equal(verified.status, 200, JSON.stringify(verified.body));

  const owner = await loginOwner();
  const results = await Promise.all([
    owner.client.post(
      `/api/v1/admin/payments/${paymentId}/refunds`,
      { amountPaisa, reason: "Race refund one" },
      { "idempotency-key": `race-refund-a-${Date.now()}` }
    ),
    owner.client.post(
      `/api/v1/admin/payments/${paymentId}/refunds`,
      { amountPaisa, reason: "Race refund two" },
      { "idempotency-key": `race-refund-b-${Date.now()}` }
    )
  ]);
  const statuses = results.map((result) => result.status).sort();

  assert.equal(
    statuses.filter((status) => status === 201).length,
    1,
    `only one full refund may be created, got ${JSON.stringify(statuses)}`
  );
  assert.equal(
    statuses.filter((status) => status === 400).length,
    1,
    `the second refund should be rejected, got ${JSON.stringify(statuses)}`
  );

  const committed = await sqlOne<{ total: string }>(
    `SELECT COALESCE(SUM(amount_paisa), 0)::text AS total
       FROM refunds
      WHERE payment_id = (SELECT id FROM payments WHERE public_id = $1)
        AND status IN ('pending', 'processing', 'completed')`,
    [paymentId]
  );
  assert.ok(Number(committed?.total) <= amountPaisa);
  assert.equal(Number(committed?.total), amountPaisa);
});
