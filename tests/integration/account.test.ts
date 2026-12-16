import "dotenv/config";
import assert from "node:assert/strict";
import test, { after } from "node:test";
import {
  Client,
  addToCart,
  closeDb,
  createAddress,
  login,
  loginOwner,
  seedVariant,
  sql,
  sqlOne,
  uniquePhone
} from "./helpers";

after(closeDb);

async function deliveredItem(phone: string) {
  const user = await sqlOne<{ id: string }>(
    "SELECT id::text FROM users WHERE phone_e164 = $1",
    [phone]
  );
  assert.ok(user);
  const variant = await seedVariant();
  const order = await sqlOne<{ id: string; public_id: string }>(
    `INSERT INTO orders
       (public_id, order_number, user_id, status, currency, subtotal_paisa,
        grand_total_paisa, confirmed_at, delivered_at, updated_at)
     VALUES (gen_random_uuid(), $1, $2, 'delivered', 'NPR', 100000, 100000,
             now(), now(), now())
     RETURNING id::text, public_id`,
    [`ORD-TEST-${Date.now()}-${Math.floor(Math.random() * 1000)}`, user.id]
  );
  assert.ok(order);
  const product = await sqlOne<{ slug: string }>(
    "SELECT slug FROM products WHERE public_id = $1",
    [variant.productId]
  );
  const item = await sqlOne<{ public_id: string }>(
    `INSERT INTO order_items
       (public_id, order_id, product_id, variant_id, product_name_snapshot,
        sku_snapshot, quantity, unit_price_paisa, line_total_paisa)
     VALUES (gen_random_uuid(), $1,
             (SELECT id FROM products WHERE public_id = $2),
             (SELECT id FROM product_variants WHERE public_id = $3),
             $4, $5, 1, 100000, 100000)
     RETURNING public_id`,
    [order.id, variant.productId, variant.variantId, variant.productName, variant.sku]
  );
  assert.ok(item);
  return { orderId: order.public_id, orderItemId: item.public_id, slug: product?.slug };
}

test("wishlist requires login and handles unavailable variants", async () => {
  const variant = await seedVariant();
  const guest = new Client();
  assert.equal((await guest.get("/api/v1/wishlist")).status, 401);
  assert.equal((await guest.post("/api/v1/wishlist", { variantId: variant.variantId })).status, 401);

  const { client } = await login();
  const added = await client.post("/api/v1/wishlist", { variantId: variant.variantId });
  assert.equal(added.status, 200, JSON.stringify(added.body));
  const list = await client.get("/api/v1/wishlist");
  assert.ok(
    list.body.data.some((item: { variantId: string }) => item.variantId === variant.variantId)
  );

  await sql("UPDATE product_variants SET is_active = false WHERE public_id = $1", [
    variant.variantId
  ]);
  const unavailable = await client.post("/api/v1/wishlist", { variantId: variant.variantId });
  assert.equal(unavailable.status, 404);
  await sql("UPDATE product_variants SET is_active = true WHERE public_id = $1", [
    variant.variantId
  ]);

  const removed = await client.delete("/api/v1/wishlist", { variantId: variant.variantId });
  assert.equal(removed.status, 200);
  const after = await client.get("/api/v1/wishlist");
  assert.equal(
    after.body.data.some((item: { variantId: string }) => item.variantId === variant.variantId),
    false
  );
});

test("reviews require a verified purchase and cannot self-assign a moderation state", async () => {
  const variant = await seedVariant();
  const stranger = await login();
  const notPurchased = await stranger.client.post("/api/v1/reviews", {
    orderItemId: "00000000-0000-4000-8000-000000000000",
    rating: 5
  });
  assert.equal(notPurchased.status, 403);

  const buyer = await login();
  const delivered = await deliveredItem(buyer.phone);
  const created = await buyer.client.post("/api/v1/reviews", {
    orderItemId: delivered.orderItemId,
    rating: 5,
    title: "Lovely fabric",
    body: "Fits well and arrived quickly.",
    status: "published"
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  assert.equal(created.body.data.status, "pending");

  const duplicate = await buyer.client.post("/api/v1/reviews", {
    orderItemId: delivered.orderItemId,
    rating: 4
  });
  assert.equal(duplicate.status, 409);

  const stored = await sqlOne<{ status: string }>(
    "SELECT status FROM reviews WHERE public_id = $1",
    [created.body.data.id]
  );
  assert.equal(stored?.status, "pending", "the customer cannot publish their own review");

  const owner = await loginOwner();
  const published = await owner.client.post(
    `/api/v1/admin/reviews/${created.body.data.id}/publish`,
    {}
  );
  assert.equal(published.status, 200, JSON.stringify(published.body));

  if (delivered.slug) {
    const product = await new Client().get(`/api/v1/catalog/products/${delivered.slug}`);
    assert.ok(
      product.body.data.reviews.some(
        (review: { id: string }) => review.id === created.body.data.id
      )
    );
    const listing = await new Client().get(
      `/api/v1/catalog/products/${delivered.slug}/reviews?limit=5`
    );
    assert.equal(listing.status, 200, JSON.stringify(listing.body));
    assert.ok(
      listing.body.data.some(
        (review: { id: string }) => review.id === created.body.data.id
      )
    );
    assert.ok(listing.body.meta.total >= 1);
    assert.equal(listing.body.meta.limit, 5);
  }
  const unknownProduct = await new Client().get(
    "/api/v1/catalog/products/no-such-product/reviews"
  );
  assert.equal(unknownProduct.status, 404);

  const customerModeration = await buyer.client.post(
    `/api/v1/admin/reviews/${created.body.data.id}/hide`,
    {}
  );
  assert.equal(customerModeration.status, 403);
  void variant;
});

test("notification read state is customer-specific", async () => {
  const product = await seedVariant();
  const alice = await login();
  const bob = await login();
  const address = await createAddress(alice.client);
  await addToCart(alice.client, product.variantId, 1);
  const placed = await alice.client.post(
    "/api/v1/checkout/orders",
    { addressId: address.id, paymentMethod: "cod", termsAccepted: true },
    { "idempotency-key": `notify-${Date.now()}` }
  );
  assert.equal(placed.status, 201, JSON.stringify(placed.body));

  const aliceNotifications = await alice.client.get("/api/v1/notifications");
  assert.ok(aliceNotifications.body.data.length >= 1);
  const notificationId = aliceNotifications.body.data[0].id as string;

  const bobNotifications = await bob.client.get("/api/v1/notifications");
  assert.equal(
    bobNotifications.body.data.some(
      (notification: { id: string }) => notification.id === notificationId
    ),
    false
  );
  const crossRead = await bob.client.post(`/api/v1/notifications/${notificationId}/read`, {});
  assert.equal(crossRead.status, 200);
  assert.equal(crossRead.body.data.updated, 0);

  const read = await alice.client.post(`/api/v1/notifications/${notificationId}/read`, {});
  assert.equal(read.body.data.updated, 1);
  const refreshed = await alice.client.get("/api/v1/notifications");
  assert.equal(
    refreshed.body.data.find((item: { id: string }) => item.id === notificationId).read,
    true
  );

  const all = await alice.client.post("/api/v1/notifications/read-all", {});
  assert.equal(all.status, 200);
});

test("complaints are rate limited per contact number", async () => {
  const phone = uniquePhone();
  const body = {
    contactPhone: phone,
    subject: "Order not delivered",
    message: "My parcel has not arrived and I would like an update."
  };
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const response = await new Client().post("/api/v1/complaints", body);
    assert.equal(response.status, 201, JSON.stringify(response.body));
  }
  const limited = await new Client().post("/api/v1/complaints", body);
  assert.equal(limited.status, 429);
});

test("policy pages are reachable without a session", async () => {
  for (const path of [
    "/policies/shipping",
    "/policies/returns-exchanges",
    "/policies/privacy",
    "/policies/terms"
  ]) {
    const response = await new Client().get(path);
    assert.equal(response.status, 200, `${path} should render`);
  }
});
