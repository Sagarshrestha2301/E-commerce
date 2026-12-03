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
  sqlOne,
  uniquePhone
} from "./helpers";

after(closeDb);

let counter = 0;

async function productWithStock(stock: number, pricePaisa = 150000) {
  const owner = await loginOwner();
  counter += 1;
  const slug = `stock-${Date.now().toString(36)}-${counter}`;
  const created = await owner.client.post("/api/v1/admin/products", {
    name: `Stock Test ${counter}`,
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
  const image = await owner.client.post(`/api/v1/admin/products/${productId}/images`, {
    storageKey: `${slug}.jpg`,
    altText: "Test image",
    isPrimary: true
  });
  assert.equal(image.status, 201, JSON.stringify(image.body));
  const published = await owner.client.post(`/api/v1/admin/products/${productId}/publish`, {});
  assert.equal(published.status, 200, JSON.stringify(published.body));
  const row = await sqlOne<{ id: string; public_id: string }>(
    "SELECT id::text, public_id FROM product_variants WHERE sku = $1",
    [`SKU-${slug}`]
  );
  assert.ok(row);
  return { productId, variantId: row.public_id, internalVariantId: row.id, sku: `SKU-${slug}` };
}

async function placeCodOrder(client: Client, variantId: string) {
  const address = await createAddress(client);
  const added = await addToCart(client, variantId, 1);
  assert.equal(added.status, 200, JSON.stringify(added.body));
  const key = `it-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const placed = await client.post(
    "/api/v1/checkout/orders",
    { addressId: address.id, paymentMethod: "cod", termsAccepted: true },
    { "idempotency-key": key }
  );
  return { placed, address, key };
}

test("guests can shop without an account and carts are isolated by token", async () => {
  const product = await productWithStock(5);
  const guest = new Client();
  const added = await addToCart(guest, product.variantId, 1);
  assert.equal(added.status, 200);
  assert.equal(added.body.data.itemCount, 1);
  assert.equal(guest.hasCookie("cart_token"), true);

  const persisted = await guest.get("/api/v1/cart");
  assert.equal(persisted.body.data.itemCount, 1);

  const stranger = new Client();
  stranger.setCookie("cart_token", "f".repeat(64));
  const guessed = await stranger.get("/api/v1/cart");
  assert.equal(guessed.body.data.itemCount, 0);
  assert.equal(guessed.body.data.id, null);
});

test("guest cart merges once on login and merging again is idempotent", async () => {
  const product = await productWithStock(10);
  const guest = new Client();
  assert.equal((await addToCart(guest, product.variantId, 2)).status, 200);

  const { client } = await login(guest, uniquePhone());
  const merged = await client.get("/api/v1/cart");
  assert.equal(merged.body.data.itemCount, 2);

  const again = await client.post("/api/v1/cart/merge");
  assert.equal(again.status, 200);
  assert.equal(again.body.data.itemCount, 2);

  const third = await client.post("/api/v1/cart/merge");
  assert.equal(third.body.data.itemCount, 2);
});

test("cart quantities respect per-item limits and available stock", async () => {
  const product = await productWithStock(3);
  const { client } = await login();

  const tooMany = await addToCart(client, product.variantId, 4);
  assert.equal(tooMany.status, 409);

  const overLimit = await addToCart(client, product.variantId, 21);
  assert.equal(overLimit.status, 400);

  const ok = await addToCart(client, product.variantId, 3);
  assert.equal(ok.status, 200);
  const itemId = ok.body.data.items[0].id as string;

  const exceed = await client.patch(`/api/v1/cart/items/${itemId}`, { quantity: 4 });
  assert.equal(exceed.status, 409);
});

test("an inactive variant cannot be added to the cart", async () => {
  const product = await productWithStock(2);
  const owner = await loginOwner();
  const deactivated = await owner.client.patch(`/api/v1/admin/variants/${product.variantId}`, {
    isActive: false
  });
  assert.equal(deactivated.status, 200, JSON.stringify(deactivated.body));

  const { client } = await login();
  const response = await addToCart(client, product.variantId, 1);
  assert.equal(response.status, 404);
});

test("available stock is on-hand minus reserved", async () => {
  const product = await productWithStock(2);
  await sql("UPDATE inventory SET reserved_qty = 2 WHERE variant_id = $1", [
    product.internalVariantId
  ]);
  const { client } = await login();
  const response = await addToCart(client, product.variantId, 1);
  assert.equal(response.status, 409);
  await sql("UPDATE inventory SET reserved_qty = 0 WHERE variant_id = $1", [
    product.internalVariantId
  ]);
});

test("concurrent checkouts cannot over-reserve the last unit", async () => {
  const product = await productWithStock(1);
  const first = await login();
  const second = await login();
  const firstAddress = await createAddress(first.client);
  const secondAddress = await createAddress(second.client);
  assert.equal((await addToCart(first.client, product.variantId, 1)).status, 200);
  assert.equal((await addToCart(second.client, product.variantId, 1)).status, 200);

  const [a, b] = await Promise.all([
    first.client.post(
      "/api/v1/checkout/orders",
      { addressId: firstAddress.id, paymentMethod: "cod", termsAccepted: true },
      { "idempotency-key": `race-a-${Date.now()}` }
    ),
    second.client.post(
      "/api/v1/checkout/orders",
      { addressId: secondAddress.id, paymentMethod: "cod", termsAccepted: true },
      { "idempotency-key": `race-b-${Date.now()}` }
    )
  ]);
  const statuses = [a.status, b.status].sort();
  assert.deepEqual(statuses, [201, 409], JSON.stringify([a.body, b.body]));

  const stock = await sqlOne<{ reserved_qty: number }>(
    "SELECT reserved_qty FROM inventory WHERE variant_id = $1",
    [product.internalVariantId]
  );
  assert.equal(stock?.reserved_qty, 1);
});

test("the same idempotency key never reserves twice", async () => {
  const product = await productWithStock(5);
  const { client } = await login();
  const { placed, address, key } = await placeCodOrder(client, product.variantId);
  assert.equal(placed.status, 201, JSON.stringify(placed.body));

  const replay = await client.post(
    "/api/v1/checkout/orders",
    { addressId: address.id, paymentMethod: "cod", termsAccepted: true },
    { "idempotency-key": key }
  );
  assert.equal(replay.body.data.orderId, placed.body.data.orderId);

  const stock = await sqlOne<{ reserved_qty: number }>(
    "SELECT reserved_qty FROM inventory WHERE variant_id = $1",
    [product.internalVariantId]
  );
  assert.equal(stock?.reserved_qty, 1);
});

test("cancellation releases stock exactly once", async () => {
  const product = await productWithStock(2);
  const { client } = await login();
  const { placed } = await placeCodOrder(client, product.variantId);
  assert.equal(placed.status, 201);
  const orderId = placed.body.data.orderId as string;

  const cancelled = await client.post(`/api/v1/orders/${orderId}/cancel`, {
    reason: "Changed my mind"
  });
  assert.equal(cancelled.status, 200, JSON.stringify(cancelled.body));
  const second = await client.post(`/api/v1/orders/${orderId}/cancel`, {
    reason: "Changed my mind"
  });
  assert.equal(second.status, 409);

  const stock = await sqlOne<{ reserved_qty: number; on_hand_qty: number }>(
    "SELECT reserved_qty, on_hand_qty FROM inventory WHERE variant_id = $1",
    [product.internalVariantId]
  );
  assert.equal(stock?.reserved_qty, 0);
  assert.equal(stock?.on_hand_qty, 2);
});

test("expired reservations cancel the order and release stock once", async () => {
  const product = await productWithStock(2);
  const { client } = await login();
  const { placed } = await placeCodOrder(client, product.variantId);
  assert.equal(placed.status, 201);
  const orderId = placed.body.data.orderId as string;

  await sql(
    `UPDATE stock_reservations SET expires_at = now() - interval '1 minute'
      WHERE order_id = (SELECT id FROM orders WHERE public_id = $1)`,
    [orderId]
  );
  await sql(
    `UPDATE orders SET reservation_expires_at = now() - interval '1 minute' WHERE public_id = $1`,
    [orderId]
  );

  const first = await expireDueReservations();
  assert.ok(first.expired >= 1, "the due reservation is expired");
  const second = await expireDueReservations();
  assert.equal(second.expired, 0);

  const stock = await sqlOne<{ reserved_qty: number }>(
    "SELECT reserved_qty FROM inventory WHERE variant_id = $1",
    [product.internalVariantId]
  );
  assert.equal(stock?.reserved_qty, 0);
  const order = await sqlOne<{ status: string }>(
    "SELECT status FROM orders WHERE public_id = $1",
    [orderId]
  );
  assert.equal(order?.status, "cancelled");
  const reservation = await sqlOne<{ status: string }>(
    `SELECT status FROM stock_reservations
      WHERE order_id = (SELECT id FROM orders WHERE public_id = $1)`,
    [orderId]
  );
  assert.equal(reservation?.status, "expired");
});

test("inventory adjustments write a movement and audit row and guard invariants", async () => {
  const product = await productWithStock(4);
  const owner = await loginOwner();
  const movementsBefore = await sqlOne<{ count: string }>(
    "SELECT count(*) FROM stock_movements WHERE variant_id = $1",
    [product.internalVariantId]
  );

  const key = `adjust-${Date.now()}`;
  const raised = await owner.client.post(
    `/api/v1/admin/inventory/${product.variantId}/adjustments`,
    { quantityDelta: 3, reason: "Stock count correction" },
    { "idempotency-key": key }
  );
  assert.equal(raised.status, 200, JSON.stringify(raised.body));
  assert.equal(raised.body.data.onHand, 7);

  const replay = await owner.client.post(
    `/api/v1/admin/inventory/${product.variantId}/adjustments`,
    { quantityDelta: 3, reason: "Stock count correction" },
    { "idempotency-key": key }
  );
  assert.equal(replay.body.data.onHand, 7);

  const movementsAfter = await sqlOne<{ count: string }>(
    "SELECT count(*) FROM stock_movements WHERE variant_id = $1",
    [product.internalVariantId]
  );
  assert.equal(Number(movementsAfter?.count), Number(movementsBefore?.count) + 1);

  const audit = await sqlOne<{ count: string }>(
    `SELECT count(*) FROM audit_logs WHERE action = 'inventory.adjusted' AND entity_id = $1`,
    [product.variantId]
  );
  assert.equal(Number(audit?.count), 1);

  const negative = await owner.client.post(
    `/api/v1/admin/inventory/${product.variantId}/adjustments`,
    { quantityDelta: -100, reason: "Bad adjustment" },
    { "idempotency-key": `neg-${Date.now()}` }
  );
  assert.equal(negative.status, 400);

  await sql("UPDATE inventory SET reserved_qty = 7 WHERE variant_id = $1", [
    product.internalVariantId
  ]);
  const belowReserved = await owner.client.post(
    `/api/v1/admin/inventory/${product.variantId}/adjustments`,
    { quantityDelta: -1, reason: "Would break reservation" },
    { "idempotency-key": `res-${Date.now()}` }
  );
  assert.equal(belowReserved.status, 400);
  await sql("UPDATE inventory SET reserved_qty = 0 WHERE variant_id = $1", [
    product.internalVariantId
  ]);
});

test("customers cannot adjust inventory", async () => {
  const product = await productWithStock(2);
  const { client } = await login();
  const response = await client.post(
    `/api/v1/admin/inventory/${product.variantId}/adjustments`,
    { quantityDelta: 5, reason: "Nope" },
    { "idempotency-key": `deny-${Date.now()}` }
  );
  assert.equal(response.status, 403);
});
