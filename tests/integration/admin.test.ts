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

async function createStaff(roleCodes: string[] = ["staff"]) {
  const owner = await loginOwner();
  const phone = uniquePhone();
  const created = await owner.client.post("/api/v1/admin/staff", {
    phone,
    displayName: "Integration Staff",
    roleCodes
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  return { owner, phone, id: created.body.data.id as string };
}

test("staff permissions are enforced per endpoint", async () => {
  const { phone } = await createStaff(["staff"]);
  const staff = await login(new Client(), phone);

  assert.equal((await staff.client.get("/api/v1/admin/orders")).status, 200);
  assert.equal((await staff.client.get("/api/v1/admin/settings")).status, 403);
  assert.equal((await staff.client.get("/api/v1/admin/staff")).status, 403);
  const updateSettings = await staff.client.patch("/api/v1/admin/settings", {
    "orders.codConfirmationHours": 24
  });
  assert.equal(updateSettings.status, 403);
});

test("settings reject unknown keys, wrong types and out-of-range values", async () => {
  const owner = await loginOwner();
  const unknown = await owner.client.patch("/api/v1/admin/settings", { "cart.maxPerItem": 10 });
  assert.equal(unknown.status, 400);

  const wrongType = await owner.client.patch("/api/v1/admin/settings", {
    "orders.codConfirmationHours": "24"
  });
  assert.equal(wrongType.status, 400);

  const outOfRange = await owner.client.patch("/api/v1/admin/settings", {
    "orders.onlineReservationMinutes": 0
  });
  assert.equal(outOfRange.status, 400);

  const fractional = await owner.client.patch("/api/v1/admin/settings", {
    "orders.exchangeWindowDays": 2.5
  });
  assert.equal(fractional.status, 400);

  const valid = await owner.client.patch("/api/v1/admin/settings", {
    "orders.codConfirmationHours": 48
  });
  assert.equal(valid.status, 200, JSON.stringify(valid.body));
  assert.equal(valid.body.data["orders.codConfirmationHours"], 48);

  const audit = await sqlOne<{ count: string }>(
    "SELECT count(*) FROM audit_logs WHERE action = 'settings.updated'"
  );
  assert.ok(Number(audit?.count) >= 1);

  await owner.client.patch("/api/v1/admin/settings", { "orders.codConfirmationHours": 24 });
});

test("the last active owner cannot be demoted or deactivated", async () => {
  const owner = await loginOwner();
  const list = await owner.client.get("/api/v1/admin/staff");
  const ownerRow = list.body.data.find((member: { phone: string }) => member.phone === owner.phone);
  assert.ok(ownerRow);

  const demote = await owner.client.request(
    `/api/v1/admin/staff/${ownerRow.id}/roles`,
    { method: "PUT", body: { roleCodes: ["staff"] } }
  );
  assert.equal(demote.status, 409);

  const selfDeactivate = await owner.client.post(
    `/api/v1/admin/staff/${ownerRow.id}/deactivate`,
    {}
  );
  assert.equal(selfDeactivate.status, 400);
});

test("deactivating staff revokes their sessions and blocks new logins", async () => {
  const { id, phone } = await createStaff(["staff"]);
  const staff = await login(new Client(), phone);
  assert.equal((await staff.client.get("/api/v1/admin/orders")).status, 200);

  const owner = await loginOwner();
  const deactivated = await owner.client.post(`/api/v1/admin/staff/${id}/deactivate`, {});
  assert.equal(deactivated.status, 200, JSON.stringify(deactivated.body));

  const session = await staff.client.get("/api/v1/auth/session");
  assert.equal(session.body.data, null);

  await sql("UPDATE otp_challenges SET created_at = now() - interval '5 minutes' WHERE phone_e164 = $1", [
    phone
  ]);
  const retry = new Client();
  const requested = await retry.post("/api/v1/auth/otp/request", { phone });
  assert.equal(requested.status, 200);
  const verified = await retry.post("/api/v1/auth/otp/verify", {
    phone,
    code: requested.body.data.devCode
  });
  assert.equal(verified.status, 403);

  const audit = await sqlOne<{ count: string }>(
    "SELECT count(*) FROM audit_logs WHERE action = 'staff.deactivated' AND entity_id = $1",
    [id]
  );
  assert.equal(Number(audit?.count), 1);
});

test("role permissions can be edited and unknown permissions are rejected", async () => {
  const owner = await loginOwner();
  const code = `temp-${Date.now().toString(36)}`;
  const created = await owner.client.post("/api/v1/admin/roles", {
    code,
    name: "Temporary role",
    permissions: ["dashboard.read"]
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));

  const invalid = await owner.client.request(`/api/v1/admin/roles/${code}/permissions`, {
    method: "PUT",
    body: { permissions: ["dashboard.read", "orders.destroy"] }
  });
  assert.equal(invalid.status, 400);

  const updated = await owner.client.request(`/api/v1/admin/roles/${code}/permissions`, {
    method: "PUT",
    body: { permissions: ["dashboard.read", "orders.read"] }
  });
  assert.equal(updated.status, 200, JSON.stringify(updated.body));

  const roles = await owner.client.get("/api/v1/admin/roles");
  const role = roles.body.data.find((entry: { code: string }) => entry.code === code);
  assert.deepEqual([...role.permissions].sort(), ["dashboard.read", "orders.read"]);

  const audit = await sqlOne<{ count: string }>(
    "SELECT count(*) FROM audit_logs WHERE action = 'role.permissions_updated'"
  );
  assert.ok(Number(audit?.count) >= 1);
});

test("business reports render for permitted staff", async () => {
  const owner = await loginOwner();
  for (const report of [
    "sales",
    "revenue",
    "inventory",
    "products",
    "refunds",
    "cod-settlements",
    "courier-expenses"
  ]) {
    const response = await owner.client.get(`/api/v1/admin/reports/${report}`);
    assert.equal(response.status, 200, `${report}: ${JSON.stringify(response.body)}`);
  }

  const csv = await owner.client.get("/api/v1/admin/reports/courier-expenses?format=csv");
  assert.equal(csv.status, 200);
  assert.match(csv.headers.get("content-type") ?? "", /text\/csv/);
  assert.match(String(csv.body), /courier,code,shipments,shippingFeePaisa,codAmountPaisa/);
  assert.match(csv.headers.get("content-disposition") ?? "", /attachment; filename="courier-expenses\.csv"/);
  const salesCsv = await owner.client.get("/api/v1/admin/reports/sales?format=csv");
  assert.equal(salesCsv.status, 200);
  assert.match(String(salesCsv.body), /^day,orders,grossPaisa/);

  const unknown = await owner.client.get("/api/v1/admin/reports/nonsense");
  assert.equal(unknown.status, 404);

  const customer = await login();
  const denied = await customer.client.get("/api/v1/admin/reports/sales");
  assert.equal(denied.status, 403);
});

test("admin dashboard leads with net sales and the next actions", async () => {
  const owner = await loginOwner();
  const response = await owner.client.get("/admin");
  assert.equal(response.status, 200);
  assert.match(String(response.body), /Net sales, 30 days/);
  assert.match(String(response.body), /Needs attention/);
  assert.match(String(response.body), /Daily gross sales, last 30 days/);

  const summary = await owner.client.get("/api/v1/admin/dashboard/summary");
  assert.equal(summary.status, 200);
  assert.equal(summary.body.data.salesTrend.length, 30);
  for (const row of summary.body.data.salesTrend) {
    assert.match(row.day, /^\d{4}-\d{2}-\d{2}$/);
  }
  assert.equal(
    summary.body.data.net30Paisa,
    summary.body.data.gross30Paisa - summary.body.data.refund30Paisa
  );

  const customer = await login();
  const denied = await customer.client.get("/admin");
  assert.doesNotMatch(String(denied.body), /Net sales, 30 days/);
});

test("order board renders the same authorised data as the table view", async () => {
  const owner = await loginOwner();
  const board = await owner.client.get("/admin/orders?view=board");
  assert.equal(board.status, 200);
  assert.match(String(board.body), /Orders by stage/);
  assert.match(String(board.body), /board-col/);

  const customer = await login();
  const denied = await customer.client.get("/admin/orders?view=board");
  assert.doesNotMatch(String(denied.body), /Orders by stage/);
});

test("a new order alerts staff and appears on the dashboard until read", async () => {
  const owner = await loginOwner();
  const customer = await login();
  const variant = await seedVariant();
  const address = await createAddress(customer.client);
  assert.equal((await addToCart(customer.client, variant.variantId, 1)).status, 200);
  const placed = await customer.client.post(
    "/api/v1/checkout/orders",
    { addressId: address.id, paymentMethod: "cod", termsAccepted: true },
    { "idempotency-key": `new-order-alert-${Date.now()}-${Math.random().toString(36).slice(2)}` }
  );
  assert.equal(placed.status, 201, JSON.stringify(placed.body));
  const orderId = placed.body.data.orderId as string;

  const alerts = await owner.client.get("/api/v1/notifications");
  assert.equal(alerts.status, 200);
  const alert = alerts.body.data.find(
    (item: { type: string; data: { orderId?: string } | null }) =>
      item.type === "order.new" && item.data?.orderId === orderId
  );
  assert.ok(alert, "a staff member with order access should be notified");
  assert.equal(alert.read, false);

  const unread = await sqlOne<{ count: string }>(
    `SELECT COUNT(*)::text AS count
       FROM notifications n
       JOIN users u ON u.id = n.user_id
      WHERE u.public_id = $1 AND n.type = 'order.new' AND n.read_at IS NULL`,
    [owner.publicId]
  );
  const adminPage = await owner.client.get("/admin");
  assert.equal(adminPage.status, 200);
  assert.ok(
    String(adminPage.body).includes(`aria-label="${unread?.count} unread new`),
    "the navigation should badge the unread new-order count"
  );

  const before = await owner.client.get("/api/v1/admin/dashboard/summary");
  assert.equal(before.status, 200, JSON.stringify(before.body));
  assert.ok(before.body.data.unreadNewOrders >= 1);
  assert.ok(
    before.body.data.newOrderAlerts.some(
      (item: { data: { orderId?: string } | null }) => item.data?.orderId === orderId
    )
  );

  const marked = await owner.client.post(`/api/v1/notifications/${alert.id}/read`, {});
  assert.equal(marked.status, 200, JSON.stringify(marked.body));
  assert.equal(marked.body.data.updated, 1);

  const after = await owner.client.get("/api/v1/admin/dashboard/summary");
  assert.equal(after.status, 200);
  assert.ok(
    !after.body.data.newOrderAlerts.some(
      (item: { data: { orderId?: string } | null }) => item.data?.orderId === orderId
    ),
    "a read alert drops off the dashboard"
  );

  const afterUnread = await sqlOne<{ count: string }>(
    `SELECT COUNT(*)::text AS count
       FROM notifications n
       JOIN users u ON u.id = n.user_id
      WHERE u.public_id = $1 AND n.type = 'order.new' AND n.read_at IS NULL`,
    [owner.publicId]
  );
  const afterPage = await owner.client.get("/admin");
  if (Number(afterUnread?.count) > 0) {
    assert.ok(String(afterPage.body).includes(`aria-label="${afterUnread?.count} unread new`));
  } else {
    assert.ok(!String(afterPage.body).includes("unread new"));
  }
});

test("audit retention deletes only entries beyond the configured window", async () => {
  const owner = await loginOwner();

  const tooShort = await owner.client.patch("/api/v1/admin/settings", {
    "audit.retentionDays": 10
  });
  assert.equal(tooShort.status, 400);

  const configured = await owner.client.patch("/api/v1/admin/settings", {
    "audit.retentionDays": 30
  });
  assert.equal(configured.status, 200);

  await sql(
    "INSERT INTO audit_logs (action, entity_type, entity_id, created_at) VALUES ('test.retention_old','test','retention', now() - interval '400 days')"
  );
  await sql(
    "INSERT INTO audit_logs (action, entity_type, entity_id, created_at) VALUES ('test.retention_fresh','test','retention', now())"
  );

  const purged = await owner.client.post("/api/v1/admin/audit-logs/purge", {});
  assert.equal(purged.status, 200, JSON.stringify(purged.body));
  assert.ok(purged.body.data.deleted >= 1);
  assert.equal(purged.body.data.retentionDays, 30);

  const old = await sqlOne("SELECT id FROM audit_logs WHERE action = 'test.retention_old'");
  assert.equal(old, null);
  const fresh = await sqlOne("SELECT id FROM audit_logs WHERE action = 'test.retention_fresh'");
  assert.ok(fresh);

  const purgeEvent = await sqlOne(
    "SELECT id FROM audit_logs WHERE action = 'audit.retention_purged' ORDER BY id DESC LIMIT 1"
  );
  assert.ok(purgeEvent);

  const customer = await login();
  const denied = await customer.client.post("/api/v1/admin/audit-logs/purge", {});
  assert.equal(denied.status, 403);

  await sql("DELETE FROM audit_logs WHERE action LIKE 'test.retention_%'");
  await owner.client.patch("/api/v1/admin/settings", { "audit.retentionDays": 365 });
});

test("audit trail is readable and records sensitive operations", async () => {
  const owner = await loginOwner();
  const response = await owner.client.get("/api/v1/admin/audit-logs");
  assert.equal(response.status, 200);
  const actions = new Set(
    response.body.data.map((entry: { action: string }) => entry.action)
  );
  assert.ok(actions.has("settings.updated"));
  assert.ok(actions.has("staff.deactivated") || actions.has("staff.created"));

  const customer = await login();
  assert.equal((await customer.client.get("/api/v1/admin/audit-logs")).status, 403);
});

test("a coupon can be read and updated through the admin API", async () => {
  const owner = await loginOwner();
  const code = `EDIT-${Date.now().toString(36).toUpperCase()}`;
  const created = await owner.client.post("/api/v1/admin/coupons", {
    code,
    discountType: "fixed",
    discountValue: 20000,
    minimumOrderPaisa: 50000,
    isActive: true
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const couponId = created.body.data.id as string;

  const read = await owner.client.get(`/api/v1/admin/coupons/${couponId}`);
  assert.equal(read.status, 200, JSON.stringify(read.body));
  assert.equal(read.body.data.code, code);
  assert.equal(read.body.data.discountValue, 20000);

  const updated = await owner.client.patch(`/api/v1/admin/coupons/${couponId}`, {
    discountValue: 25000,
    description: "Updated by test",
    isActive: false
  });
  assert.equal(updated.status, 200, JSON.stringify(updated.body));
  assert.equal(updated.body.data.discountValue, 25000);
  assert.equal(updated.body.data.description, "Updated by test");
  assert.equal(updated.body.data.isActive, false);

  const reread = await owner.client.get(`/api/v1/admin/coupons/${couponId}`);
  assert.equal(reread.status, 200);
  assert.equal(reread.body.data.discountValue, 25000);

  const otherCode = `OTHER-${Date.now().toString(36).toUpperCase()}`;
  const other = await owner.client.post("/api/v1/admin/coupons", {
    code: otherCode,
    discountType: "fixed",
    discountValue: 1000,
    minimumOrderPaisa: 0,
    isActive: true
  });
  assert.equal(other.status, 201, JSON.stringify(other.body));
  const clash = await owner.client.patch(`/api/v1/admin/coupons/${couponId}`, {
    code: otherCode
  });
  assert.equal(clash.status, 409);

  const invalid = await owner.client.patch(`/api/v1/admin/coupons/${couponId}`, {
    discountValue: 0
  });
  assert.equal(invalid.status, 400);

  const missing = await owner.client.get(
    "/api/v1/admin/coupons/00000000-0000-4000-8000-000000000000"
  );
  assert.equal(missing.status, 404);

  const { phone } = await createStaff(["staff"]);
  const staff = await login(new Client(), phone);
  assert.equal((await staff.client.get(`/api/v1/admin/coupons/${couponId}`)).status, 403);
  assert.equal(
    (await staff.client.patch(`/api/v1/admin/coupons/${couponId}`, { isActive: true })).status,
    403
  );
});
