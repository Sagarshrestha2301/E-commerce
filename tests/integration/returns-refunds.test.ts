import "dotenv/config";
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { Client, addToCart, closeDb, createAddress, login, loginOwner, sql, sqlOne } from "./helpers";

after(closeDb);

let counter = 0;

async function productWithTwoSizes(mStock = 3, lStock = 2) {
  const owner = await loginOwner();
  counter += 1;
  const slug = `ret-${Date.now().toString(36)}-${counter}`;
  const created = await owner.client.post("/api/v1/admin/products", {
    name: `Return Test ${counter}`,
    slug,
    basePricePaisa: 150000,
    status: "draft",
    categoryIds: [],
    audienceCodes: []
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const productId = created.body.data.id as string;
  for (const [code, stock] of [
    ["m", mStock],
    ["l", lStock]
  ] as const) {
    const variant = await owner.client.post(`/api/v1/admin/products/${productId}/variants`, {
      sku: `SKU-${slug}-${code}`,
      sizeCode: code,
      initialStock: stock
    });
    assert.equal(variant.status, 201, JSON.stringify(variant.body));
  }
  await owner.client.post(`/api/v1/admin/products/${productId}/images`, {
    storageKey: `${slug}.jpg`,
    isPrimary: true
  });
  await owner.client.post(`/api/v1/admin/products/${productId}/publish`, {});
  const rows = await sql<{ id: string; public_id: string; sku: string }>(
    "SELECT id::text, public_id, sku FROM product_variants WHERE sku LIKE $1 ORDER BY sku",
    [`SKU-${slug}-%`]
  );
  assert.equal(rows.length, 2);
  const m = rows.find((row) => row.sku.endsWith("-m"));
  const l = rows.find((row) => row.sku.endsWith("-l"));
  assert.ok(m && l);
  return { m, l };
}

async function deliveredOrder(quantity = 1) {
  const product = await productWithTwoSizes(3, 2);
  const customer = await login();
  const address = await createAddress(customer.client);
  assert.equal((await addToCart(customer.client, product.m.public_id, quantity)).status, 200);
  const placed = await customer.client.post(
    "/api/v1/checkout/orders",
    { addressId: address.id, paymentMethod: "cod", termsAccepted: true },
    { "idempotency-key": `ret-${Date.now()}-${Math.random().toString(36).slice(2)}` }
  );
  assert.equal(placed.status, 201, JSON.stringify(placed.body));
  const orderId = placed.body.data.orderId as string;
  await customer.client.post(`/api/v1/orders/${orderId}/confirm-cod`, { confirmation: true });

  const owner = await loginOwner();
  for (const action of ["start-processing", "mark-packed", "ready-for-dispatch"]) {
    assert.equal((await owner.client.post(`/api/v1/admin/orders/${orderId}/${action}`, {})).status, 200);
  }
  const courier = await sqlOne<{ public_id: string }>(
    "SELECT public_id FROM couriers WHERE code = 'pathao'"
  );
  const shipment = await owner.client.post(`/api/v1/admin/orders/${orderId}/shipments`, {
    courierId: courier?.public_id
  });
  assert.equal(shipment.status, 201, JSON.stringify(shipment.body));
  const shipmentId = shipment.body.data.publicId as string;
  await owner.client.post(`/api/v1/admin/shipments/${shipmentId}/book`, {});
  await owner.client.post(`/api/v1/admin/shipments/${shipmentId}/handover`, {});
  await owner.client.post(`/api/v1/admin/shipments/${shipmentId}/delivery-attempts`, {
    outcome: "delivered"
  });

  const eligibility = await customer.client.get(`/api/v1/orders/${orderId}/return-eligibility`);
  assert.equal(eligibility.status, 200, JSON.stringify(eligibility.body));
  const item = eligibility.body.data.items[0];
  const payment = await sqlOne<{ public_id: string; amount_paisa: string }>(
    "SELECT public_id, amount_paisa::text FROM payments WHERE order_id = (SELECT id FROM orders WHERE public_id = $1)",
    [orderId]
  );
  assert.ok(payment);
  return {
    customer,
    owner,
    orderId,
    orderItemId: item.orderItemId as string,
    eligibleQuantity: item.eligibleQuantity as number,
    product,
    paymentId: payment.public_id,
    paymentAmount: Number(payment.amount_paisa)
  };
}

async function requestReturn(
  orderId: string,
  customer: Client,
  type: "return" | "size_exchange",
  items: Array<{ orderItemId: string; quantity: number; requestedVariantId?: string }>
) {
  return customer.post(`/api/v1/orders/${orderId}/returns`, {
    type,
    reason: "The fit is not as expected",
    items
  });
}

async function advanceReturn(
  owner: Client,
  returnId: string,
  to: "inspected" | "exchange_processing" | "refund_processing"
) {
  assert.equal(
    (await owner.post(`/api/v1/admin/returns/${returnId}/approve`, {})).status,
    200
  );
  assert.equal((await owner.post(`/api/v1/admin/returns/${returnId}/receive`, {})).status, 200);
  const detail = await sqlOne<{ id: string }>(
    "SELECT id::text FROM return_requests WHERE public_id = $1",
    [returnId]
  );
  assert.ok(detail);
  const items = await sql<{ id: string; quantity: number }>(
    "SELECT id::text, quantity FROM return_items WHERE return_request_id = $1",
    [detail.id]
  );
  const inspected = await owner.post(`/api/v1/admin/returns/${returnId}/inspect`, {
    items: items.map((row) => ({
      returnItemId: Number(row.id),
      inspectionResult: "resellable",
      restockQuantity: row.quantity
    }))
  });
  assert.equal(inspected.status, 200, JSON.stringify(inspected.body));
  assert.equal(inspected.body.data.status, to);
}

test("only delivered orders are returnable and quantities are capped at what was delivered", async () => {
  const product = await productWithTwoSizes(2, 1);
  const customer = await login();
  const address = await createAddress(customer.client);
  await addToCart(customer.client, product.m.public_id, 2);
  const placed = await customer.client.post(
    "/api/v1/checkout/orders",
    { addressId: address.id, paymentMethod: "cod", termsAccepted: true },
    { "idempotency-key": `not-delivered-${Date.now()}` }
  );
  const pendingOrderId = placed.body.data.orderId as string;
  const early = await customer.client.get(
    `/api/v1/orders/${pendingOrderId}/return-eligibility`
  );
  assert.equal(early.status, 400);

  const delivered = await deliveredOrder(2);
  assert.equal(delivered.eligibleQuantity, 2);

  const first = await requestReturn(delivered.orderId, delivered.customer.client, "return", [
    { orderItemId: delivered.orderItemId, quantity: 1 }
  ]);
  assert.equal(first.status, 201, JSON.stringify(first.body));
  const returnId = first.body.data.id as string;

  const tooMany = await requestReturn(delivered.orderId, delivered.customer.client, "return", [
    { orderItemId: delivered.orderItemId, quantity: 2 }
  ]);
  assert.equal(tooMany.status, 400, "open claims reduce eligible quantity");

  const remaining = await requestReturn(delivered.orderId, delivered.customer.client, "return", [
    { orderItemId: delivered.orderItemId, quantity: 1 }
  ]);
  assert.equal(remaining.status, 201);

  const stranger = await login();
  const notMine = await stranger.client.get(`/api/v1/returns/${returnId}`);
  assert.equal(notMine.status, 404);
});

test("the voluntary exchange window does not block a statutory return", async () => {
  const delivered = await deliveredOrder(1);
  await sql(
    `UPDATE orders SET delivered_at = now() - interval '10 days' WHERE public_id = $1`,
    [delivered.orderId]
  );

  const exchange = await requestReturn(delivered.orderId, delivered.customer.client, "size_exchange", [
    {
      orderItemId: delivered.orderItemId,
      quantity: 1,
      requestedVariantId: delivered.product.l.public_id
    }
  ]);
  assert.equal(exchange.status, 409);
  assert.match(exchange.body.error.message, /exchange window/i);

  const refund = await requestReturn(delivered.orderId, delivered.customer.client, "return", [
    { orderItemId: delivered.orderItemId, quantity: 1 }
  ]);
  assert.equal(refund.status, 201, "statutory remedies stay available");
});

test("inspection restocks resellable units exactly once", async () => {
  const delivered = await deliveredOrder(2);
  const created = await requestReturn(delivered.orderId, delivered.customer.client, "return", [
    { orderItemId: delivered.orderItemId, quantity: 2 }
  ]);
  assert.equal(created.status, 201);
  const returnId = created.body.data.id as string;

  const before = await sqlOne<{ on_hand_qty: number }>(
    "SELECT on_hand_qty FROM inventory WHERE variant_id = $1",
    [delivered.product.m.id]
  );
  assert.equal(before?.on_hand_qty, 1, "two units left stock at delivery");

  const owner = await delivered.owner;
  await owner.client.post(`/api/v1/admin/returns/${returnId}/approve`, {});
  await owner.client.post(`/api/v1/admin/returns/${returnId}/receive`, {});
  const internal = await sqlOne<{ id: string }>(
    "SELECT id::text FROM return_requests WHERE public_id = $1",
    [returnId]
  );
  const items = await sql<{ id: string }>(
    "SELECT id::text FROM return_items WHERE return_request_id = $1",
    [internal?.id]
  );
  const inspectBody = {
    items: items.map((row) => ({
      returnItemId: Number(row.id),
      inspectionResult: "resellable",
      restockQuantity: 1
    }))
  };
  const first = await owner.client.post(`/api/v1/admin/returns/${returnId}/inspect`, inspectBody);
  assert.equal(first.status, 200, JSON.stringify(first.body));
  const afterFirst = await sqlOne<{ on_hand_qty: number }>(
    "SELECT on_hand_qty FROM inventory WHERE variant_id = $1",
    [delivered.product.m.id]
  );
  assert.equal(afterFirst?.on_hand_qty, 2);

  await owner.client.post(`/api/v1/admin/returns/${returnId}/inspect`, inspectBody);
  const afterSecond = await sqlOne<{ on_hand_qty: number }>(
    "SELECT on_hand_qty FROM inventory WHERE variant_id = $1",
    [delivered.product.m.id]
  );
  assert.equal(afterSecond?.on_hand_qty, 2, "re-inspecting does not restock twice");
});

test("an approved exchange reserves replacement stock and creates a replacement order", async () => {
  const delivered = await deliveredOrder(1);
  const created = await requestReturn(delivered.orderId, delivered.customer.client, "size_exchange", [
    {
      orderItemId: delivered.orderItemId,
      quantity: 1,
      requestedVariantId: delivered.product.l.public_id
    }
  ]);
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const returnId = created.body.data.id as string;

  const reservedBefore = await sqlOne<{ reserved_qty: number }>(
    "SELECT reserved_qty FROM inventory WHERE variant_id = $1",
    [delivered.product.l.id]
  );
  await advanceReturn(delivered.owner.client, returnId, "exchange_processing");

  const exchange = await delivered.owner.client.post(
    `/api/v1/admin/returns/${returnId}/create-exchange`,
    {}
  );
  assert.equal(exchange.status, 201, JSON.stringify(exchange.body));
  assert.ok(exchange.body.data.orderId);

  const reservedAfter = await sqlOne<{ reserved_qty: number }>(
    "SELECT reserved_qty FROM inventory WHERE variant_id = $1",
    [delivered.product.l.id]
  );
  assert.equal(
    reservedAfter!.reserved_qty,
    reservedBefore!.reserved_qty + 1,
    "replacement unit is reserved for the new order"
  );

  const again = await delivered.owner.client.post(
    `/api/v1/admin/returns/${returnId}/create-exchange`,
    {}
  );
  assert.equal(again.status, 409, "an exchange is fulfilled once");
});

test("return refunds are idempotent and cannot exceed the captured amount", async () => {
  const delivered = await deliveredOrder(1);
  const created = await requestReturn(delivered.orderId, delivered.customer.client, "return", [
    { orderItemId: delivered.orderItemId, quantity: 1 }
  ]);
  const returnId = created.body.data.id as string;
  await advanceReturn(delivered.owner.client, returnId, "refund_processing");

  const key = `refund-return-${Date.now()}`;
  const body = { amountPaisa: delivered.paymentAmount, reason: "Returned unused" };
  const first = await delivered.owner.client.post(
    `/api/v1/admin/returns/${returnId}/create-refund`,
    body,
    { "idempotency-key": key }
  );
  assert.equal(first.status, 201, JSON.stringify(first.body));
  const replay = await delivered.owner.client.post(
    `/api/v1/admin/returns/${returnId}/create-refund`,
    body,
    { "idempotency-key": key }
  );
  assert.equal(replay.body.data.id, first.body.data.id);

  const tooMuch = await delivered.owner.client.post(
    `/api/v1/admin/returns/${returnId}/create-refund`,
    { ...body, amountPaisa: 1 },
    { "idempotency-key": `refund-over-${Date.now()}` }
  );
  assert.equal(tooMuch.status, 400);

  const payment = await delivered.customer.client.get(`/api/v1/payments/${delivered.paymentId}`);
  const pending = payment.body.data.refunds.find(
    (refund: { id: string }) => refund.id === first.body.data.id
  );
  assert.equal(pending.status, "processing", "a refund is not completed until confirmed");
});

test("COD refunds require a bank reference before completion", async () => {
  const delivered = await deliveredOrder(1);
  const created = await requestReturn(delivered.orderId, delivered.customer.client, "return", [
    { orderItemId: delivered.orderItemId, quantity: 1 }
  ]);
  const returnId = created.body.data.id as string;
  await advanceReturn(delivered.owner.client, returnId, "refund_processing");
  const refund = await delivered.owner.client.post(
    `/api/v1/admin/returns/${returnId}/create-refund`,
    { amountPaisa: delivered.paymentAmount, reason: "COD return" },
    { "idempotency-key": `cod-refund-${Date.now()}` }
  );
  assert.equal(refund.status, 201, JSON.stringify(refund.body));
  assert.equal(refund.body.data.method, "bank_transfer");

  const withoutReference = await delivered.owner.client.post(
    `/api/v1/admin/refunds/${refund.body.data.id}/complete`,
    {}
  );
  assert.equal(withoutReference.status, 400);

  const completed = await delivered.owner.client.post(
    `/api/v1/admin/refunds/${refund.body.data.id}/complete`,
    { bankReference: "BANK-REF-7788" }
  );
  assert.equal(completed.status, 200, JSON.stringify(completed.body));
  const row = await sqlOne<{ status: string; bank_reference: string }>(
    "SELECT status, bank_reference FROM refunds WHERE public_id = $1",
    [refund.body.data.id]
  );
  assert.equal(row?.status, "completed");
  assert.equal(row?.bank_reference, "BANK-REF-7788");
});
