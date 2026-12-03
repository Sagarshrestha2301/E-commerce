import "dotenv/config";
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { addToCart, closeDb, createAddress, login, loginOwner, sql, sqlOne } from "./helpers";

after(closeDb);

let counter = 0;

async function stockedProduct(stock: number) {
  const owner = await loginOwner();
  counter += 1;
  const slug = `fulfil-${Date.now().toString(36)}-${counter}`;
  const created = await owner.client.post("/api/v1/admin/products", {
    name: `Fulfilment Test ${counter}`,
    slug,
    basePricePaisa: 90000,
    status: "draft",
    categoryIds: [],
    audienceCodes: []
  });
  const productId = created.body.data.id as string;
  await owner.client.post(`/api/v1/admin/products/${productId}/variants`, {
    sku: `SKU-${slug}`,
    sizeCode: "m",
    initialStock: stock
  });
  await owner.client.post(`/api/v1/admin/products/${productId}/images`, {
    storageKey: `${slug}.jpg`,
    isPrimary: true
  });
  await owner.client.post(`/api/v1/admin/products/${productId}/publish`, {});
  const row = await sqlOne<{ id: string; public_id: string }>(
    "SELECT id::text, public_id FROM product_variants WHERE sku = $1",
    [`SKU-${slug}`]
  );
  assert.ok(row);
  return { variantId: row.public_id, internalVariantId: row.id };
}

async function courierId() {
  const row = await sqlOne<{ public_id: string }>(
    "SELECT public_id FROM couriers WHERE code = 'pathao'"
  );
  assert.ok(row);
  return row.public_id;
}

async function orderOf(method: "cod" | "esewa", stock = 5, quantity = 1) {
  const product = await stockedProduct(stock);
  const customer = await login();
  const address = await createAddress(customer.client);
  assert.equal((await addToCart(customer.client, product.variantId, quantity)).status, 200);
  const placed = await customer.client.post(
    "/api/v1/checkout/orders",
    { addressId: address.id, paymentMethod: method, termsAccepted: true },
    { "idempotency-key": `fulfil-${method}-${Date.now()}-${Math.random().toString(36).slice(2)}` }
  );
  assert.equal(placed.status, 201, JSON.stringify(placed.body));
  return { customer, product, orderId: placed.body.data.orderId as string };
}

async function readyForDispatch(orderId: string) {
  const owner = await loginOwner();
  for (const action of ["start-processing", "mark-packed", "ready-for-dispatch"]) {
    const response = await owner.client.post(`/api/v1/admin/orders/${orderId}/${action}`, {});
    assert.equal(response.status, 200, `${action}: ${JSON.stringify(response.body)}`);
  }
}

test("a confirmed order moves through dispatch and handover once", async () => {
  const { customer, product, orderId } = await orderOf("cod", 3, 2);
  const confirmed = await customer.client.post(`/api/v1/orders/${orderId}/confirm-cod`, {
    confirmation: true
  });
  assert.equal(confirmed.status, 200);
  await readyForDispatch(orderId);

  const owner = await loginOwner();
  const shipment = await owner.client.post(`/api/v1/admin/orders/${orderId}/shipments`, {
    courierId: await courierId(),
    trackingNumber: "TRACK-1001",
    shippingFeePaisa: 10000
  });
  assert.equal(shipment.status, 201, JSON.stringify(shipment.body));
  const shipmentId = shipment.body.data.publicId as string;

  const booked = await owner.client.post(`/api/v1/admin/shipments/${shipmentId}/book`, {
    trackingNumber: "TRACK-1002",
    shippingFeePaisa: 12000
  });
  assert.equal(booked.status, 200, JSON.stringify(booked.body));
  assert.equal(booked.body.data.status, "booked");

  const handover = await owner.client.post(`/api/v1/admin/shipments/${shipmentId}/handover`, {});
  assert.equal(handover.status, 200, JSON.stringify(handover.body));

  const stock = await sqlOne<{ on_hand_qty: number; reserved_qty: number }>(
    "SELECT on_hand_qty, reserved_qty FROM inventory WHERE variant_id = $1",
    [product.internalVariantId]
  );
  assert.equal(stock?.on_hand_qty, 1);
  assert.equal(stock?.reserved_qty, 0);

  const repeat = await owner.client.post(`/api/v1/admin/shipments/${shipmentId}/handover`, {});
  assert.equal(repeat.status, 200);
  assert.equal(repeat.body.data.duplicate, true);
  const stockAfter = await sqlOne<{ on_hand_qty: number }>(
    "SELECT on_hand_qty FROM inventory WHERE variant_id = $1",
    [product.internalVariantId]
  );
  assert.equal(stockAfter?.on_hand_qty, 1, "stock is consumed exactly once");

  const movements = await sqlOne<{ count: string }>(
    "SELECT count(*) FROM stock_movements WHERE variant_id = $1 AND movement_type = 'sale'",
    [product.internalVariantId]
  );
  assert.equal(Number(movements?.count), 1);

  const order = await customer.client.get(`/api/v1/orders/${orderId}`);
  assert.equal(order.body.data.status, "shipped");

  const settlement = await sqlOne<{ status: string; expected_amount_paisa: string }>(
    "SELECT status, expected_amount_paisa::text FROM cod_settlements WHERE shipment_id = (SELECT id FROM shipments WHERE public_id = $1)",
    [shipmentId]
  );
  assert.ok(settlement, "COD settlement is opened at handover");
  assert.ok(shipment.body.data.publicId);
});

test("illegal order transitions are rejected", async () => {
  const { orderId } = await orderOf("cod", 2);
  const owner = await loginOwner();
  const skipped = await owner.client.post(`/api/v1/admin/orders/${orderId}/mark-packed`, {});
  assert.equal(skipped.status, 409);
  const cancelForLater = await owner.client.post(`/api/v1/admin/orders/${orderId}/cancel`, {
    reason: "Test cancellation"
  });
  assert.equal(cancelForLater.status, 200);
});

test("handover is refused when online payment was never captured", async () => {
  const { orderId } = await orderOf("esewa", 2);
  // Staff cannot advance an unpaid order, so force the state to exercise the
  // handover guard itself.
  await sql(`UPDATE orders SET status = 'ready_for_dispatch' WHERE public_id = $1`, [orderId]);
  const owner = await loginOwner();
  const shipment = await owner.client.post(`/api/v1/admin/orders/${orderId}/shipments`, {
    courierId: await courierId()
  });
  assert.equal(shipment.status, 201, JSON.stringify(shipment.body));
  const shipmentId = shipment.body.data.publicId as string;
  await owner.client.post(`/api/v1/admin/shipments/${shipmentId}/book`, {});

  const handover = await owner.client.post(`/api/v1/admin/shipments/${shipmentId}/handover`, {});
  assert.equal(handover.status, 409);
  assert.match(handover.body.error.message, /payment/i);
});

test("a failed delivery attempt is not a customer return", async () => {
  const { customer, orderId } = await orderOf("cod", 2);
  await customer.client.post(`/api/v1/orders/${orderId}/confirm-cod`, { confirmation: true });
  await readyForDispatch(orderId);
  const owner = await loginOwner();
  const shipment = await owner.client.post(`/api/v1/admin/orders/${orderId}/shipments`, {
    courierId: await courierId()
  });
  const shipmentId = shipment.body.data.publicId as string;
  await owner.client.post(`/api/v1/admin/shipments/${shipmentId}/book`, {});
  await owner.client.post(`/api/v1/admin/shipments/${shipmentId}/handover`, {});

  const failed = await owner.client.post(
    `/api/v1/admin/shipments/${shipmentId}/delivery-attempts`,
    { outcome: "failed", failureReason: "Customer not at home" }
  );
  assert.equal(failed.status, 201, JSON.stringify(failed.body));

  const order = await sqlOne<{ status: string }>(
    "SELECT status FROM orders WHERE public_id = $1",
    [orderId]
  );
  assert.equal(
    order?.status,
    "delivery_failed",
    "a failed attempt is tracked as its own state, not as a return"
  );
  const returns = await sqlOne<{ count: string }>(
    "SELECT count(*) FROM return_requests WHERE order_id = (SELECT id FROM orders WHERE public_id = $1)",
    [orderId]
  );
  assert.equal(Number(returns?.count), 0, "no return is invented by a courier failure");

  const delivered = await owner.client.post(
    `/api/v1/admin/shipments/${shipmentId}/delivery-attempts`,
    { outcome: "delivered" }
  );
  assert.equal(delivered.status, 201);
  const deliveredOrder = await sqlOne<{ status: string }>(
    "SELECT status FROM orders WHERE public_id = $1",
    [orderId]
  );
  assert.equal(deliveredOrder?.status, "delivered");

  const payment = await sqlOne<{ status: string }>(
    "SELECT status FROM payments WHERE order_id = (SELECT id FROM orders WHERE public_id = $1)",
    [orderId]
  );
  assert.equal(payment?.status, "paid", "COD collection marks the payment paid");

  const tracking = await customer.client.get(`/api/v1/orders/${orderId}/tracking`);
  assert.equal(tracking.status, 200);
  assert.ok(Array.isArray(tracking.body.data.history));
  const serialised = JSON.stringify(tracking.body.data);
  assert.equal(/reserved_qty|supplier|cost/i.test(serialised), false);
});

test("customers cannot book or hand over shipments", async () => {
  const { customer, orderId } = await orderOf("cod", 2);
  const shipments = await customer.client.get("/api/v1/admin/shipments");
  assert.equal(shipments.status, 403);
  const create = await customer.client.post(`/api/v1/admin/orders/${orderId}/shipments`, {
    courierId: "00000000-0000-4000-8000-000000000000"
  });
  assert.equal(create.status, 403);
});

test("staff can print an invoice and a packing slip for an order", async () => {
  const { orderId } = await orderOf("cod", 2);
  const owner = await loginOwner();
  const invoice = await owner.client.get(`/admin/orders/${orderId}/invoice`);
  assert.equal(invoice.status, 200);
  assert.match(String(invoice.body), /Invoice/i);
  assert.match(String(invoice.body), /tax/i);

  const slip = await owner.client.get(`/admin/orders/${orderId}/packing-slip`);
  assert.equal(slip.status, 200);
  assert.match(String(slip.body), /Packingslip|Packing slip/i);

  const customer = await login();
  const denied = await customer.client.get(`/admin/orders/${orderId}/invoice`);
  assert.equal(
    /VAT tax invoice/i.test(String(denied.body)),
    false,
    "customers are redirected away from admin invoices"
  );
});

test("shipments cannot be booked after handover", async () => {
  const { customer, orderId } = await orderOf("cod", 2);
  await customer.client.post(`/api/v1/orders/${orderId}/confirm-cod`, { confirmation: true });
  await readyForDispatch(orderId);
  const owner = await loginOwner();
  const shipment = await owner.client.post(`/api/v1/admin/orders/${orderId}/shipments`, {
    courierId: await courierId()
  });
  const shipmentId = shipment.body.data.publicId as string;
  await owner.client.post(`/api/v1/admin/shipments/${shipmentId}/book`, {});
  await owner.client.post(`/api/v1/admin/shipments/${shipmentId}/handover`, {});

  const rebook = await owner.client.post(`/api/v1/admin/shipments/${shipmentId}/book`, {});
  assert.equal(rebook.status, 409);
  void sql;
});
