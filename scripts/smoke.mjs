/**
 * End-to-end smoke test for the local development app.
 * Usage: node scripts/smoke.mjs [baseUrl]
 * Requires OTP_DEV_MODE=true (development only).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const base = process.argv[2] ?? "http://localhost:3005";
const sessionFile = join(tmpdir(), "aaram-smoke-sessions.json");

const cookieJar = new Map();

function storeCookies(response) {
  for (const cookie of response.headers.getSetCookie?.() ?? []) {
    const [pair] = cookie.split(";");
    const index = pair.indexOf("=");
    cookieJar.set(pair.slice(0, index), pair.slice(index + 1));
  }
}

function cookieHeader() {
  return [...cookieJar.entries()].map(([key, value]) => `${key}=${value}`).join("; ");
}

async function request(path, init = {}) {
  const response = await fetch(`${base}${path}`, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(cookieJar.size ? { cookie: cookieHeader() } : {}),
      ...(init.headers ?? {})
    }
  });
  storeCookies(response);
  const text = await response.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  return { status: response.status, body };
}

function check(condition, message) {
  if (!condition) throw new Error(`FAIL: ${message}`);
  console.log(`ok - ${message}`);
}

function savedCookies(phone) {
  try {
    return JSON.parse(readFileSync(sessionFile, "utf8"))[phone] ?? null;
  } catch {
    return null;
  }
}

function saveCookies(phone) {
  let all = {};
  try {
    all = JSON.parse(readFileSync(sessionFile, "utf8"));
  } catch {
    all = {};
  }
  all[phone] = cookieHeader();
  writeFileSync(sessionFile, JSON.stringify(all));
}

async function login(phone) {
  cookieJar.clear();
  const saved = savedCookies(phone);
  if (saved) {
    for (const pair of saved.split("; ")) {
      const index = pair.indexOf("=");
      cookieJar.set(pair.slice(0, index), pair.slice(index + 1));
    }
    // /auth/session answers 200 with data:null when signed out, so a stale
    // cookie file must not be trusted on status alone.
    const session = await request("/api/v1/auth/session");
    if (session.status === 200 && session.body?.data?.id) return;
    cookieJar.clear();
  }
  let requested = await request("/api/v1/auth/otp/request", {
    method: "POST",
    body: JSON.stringify({ phone })
  });
  if (requested.status === 429) {
    console.log("waiting for OTP rate limit…");
    await new Promise((resolve) => setTimeout(resolve, 35_000));
    requested = await request("/api/v1/auth/otp/request", {
      method: "POST",
      body: JSON.stringify({ phone })
    });
  }
  check(requested.status === 200, `OTP requested for ${phone} ${requested.status === 200 ? "" : JSON.stringify(requested.body)}`);
  check(Boolean(requested.body.data?.devCode), "development OTP returned");
  const verified = await request("/api/v1/auth/otp/verify", {
    method: "POST",
    body: JSON.stringify({ phone, code: requested.body.data.devCode })
  });
  check(verified.status === 200, `OTP verified for ${phone}`);
  saveCookies(phone);
}

async function main() {
  const home = await request("/");
  check(home.status === 200, "storefront homepage responds");

  const product = await request("/api/v1/catalog/products/ivory-linen-shirt");
  check(product.status === 200, "product detail API responds");
  const variant = product.body.data.variants.find((item) => item.purchasable);
  check(Boolean(variant), "a purchasable variant exists");

  await login("+9779811111111");
  const session = await request("/api/v1/auth/session");
  check(session.status === 200 && session.body.data?.id, "customer session established");

  const addresses = await request("/api/v1/users/me/addresses");
  let addressId = addresses.body.data[0]?.id;
  if (!addressId) {
    const address = await request("/api/v1/users/me/addresses", {
      method: "POST",
      body: JSON.stringify({
        recipientName: "Smoke Tester",
        phone: "+9779811111111",
        province: "Bagmati",
        district: "Lalitpur",
        municipality: "Lalitpur Metropolitan City",
        wardNumber: "3",
        streetAddress: "Jhamsikhel",
        isDefault: true
      })
    });
    check(address.status === 201, "delivery address created");
    addressId = address.body.data.id;
  }

  const added = await request("/api/v1/cart/items", {
    method: "POST",
    body: JSON.stringify({ variantId: variant.id, quantity: 1 })
  });
  check(added.status === 200, "item added to cart");

  const quote = await request("/api/v1/checkout/quote", {
    method: "POST",
    body: JSON.stringify({ addressId, paymentMethod: "cod" })
  });
  check(quote.status === 200, "checkout quote calculated");
  check(quote.body.data.grandTotalPaisa > 0, "quote total is positive");

  const idempotencyKey = `smoke-${Date.now()}`;
  const placed = await request("/api/v1/checkout/orders", {
    method: "POST",
    headers: { "idempotency-key": idempotencyKey },
    body: JSON.stringify({
      addressId,
      paymentMethod: "cod",
      termsAccepted: true
    })
  });
  check(placed.status === 201, `COD order placed ${placed.status === 201 ? "" : JSON.stringify(placed.body)}`);
  const orderId = placed.body.data.orderId;
  check(Boolean(orderId), "order id returned");

  const duplicate = await request("/api/v1/checkout/orders", {
    method: "POST",
    headers: { "idempotency-key": idempotencyKey },
    body: JSON.stringify({
      addressId,
      paymentMethod: "cod",
      termsAccepted: true
    })
  });
  check(duplicate.body.data?.orderId === orderId, "repeat request is idempotent");

  const confirmed = await request(`/api/v1/orders/${orderId}/confirm-cod`, {
    method: "POST",
    body: JSON.stringify({ confirmation: true })
  });
  check(confirmed.status === 200, "COD order confirmed");

  const order = await request(`/api/v1/orders/${orderId}`);
  check(order.body.data.status === "confirmed", "order detail reflects confirmation");
  check(Array.isArray(order.body.data.history), "order history returned");

  const customerPages = [
    "/shop",
    "/shop/tops",
    "/search?q=linen",
    "/product/ivory-linen-shirt",
    "/cart",
    "/wishlist",
    "/checkout",
    "/account",
    "/account/orders",
    `/account/orders/${orderId}`,
    "/account/addresses",
    "/account/profile",
    "/account/returns",
    "/account/notifications",
    "/policies/shipping",
    "/policies/returns-exchanges",
    "/complaint",
    "/about",
    "/contact"
  ];
  for (const page of customerPages) {
    const response = await fetch(`${base}${page}`, { headers: { cookie: cookieHeader() } });
    check(response.status === 200, `customer page ${page} renders`);
  }

  const unauthorized = await request(`/api/v1/admin/dashboard/summary`);
  check(unauthorized.status === 403, "customer cannot access admin API");

  await login("+9779800000001");
  const dashboard = await request("/api/v1/admin/dashboard/summary");
  check(dashboard.status === 200, `owner can access admin dashboard ${dashboard.status === 200 ? "" : JSON.stringify(dashboard.body)}`);

  const adminOrders = await request("/api/v1/admin/orders");
  check(adminOrders.status === 200, `owner can list admin orders ${adminOrders.status === 200 ? "" : JSON.stringify(adminOrders.body)}`);

  const inventory = await request("/api/v1/admin/inventory");
  check(inventory.status === 200, "owner can view inventory");

  const adminPages = [
    "/admin",
    "/admin/orders",
    "/admin/products",
    "/admin/products/new",
    "/admin/categories",
    "/admin/inventory",
    "/admin/customers",
    "/admin/payments",
    "/admin/refunds",
    "/admin/shipments",
    "/admin/returns",
    "/admin/promotions",
    "/admin/reviews",
    "/admin/complaints",
    "/admin/reports",
    "/admin/staff",
    "/admin/settings",
    "/admin/audit"
  ];
  for (const page of adminPages) {
    const response = await fetch(`${base}${page}`, {
      headers: { cookie: cookieHeader() }
    });
    check(response.status === 200, `admin page ${page} renders`);
  }

  const firstOrder = adminOrders.body.data[0];
  if (firstOrder) {
    const orderId = firstOrder.publicId ?? firstOrder.id;
    const detail = await fetch(`${base}/admin/orders/${orderId}`, { headers: { cookie: cookieHeader() } });
    check(detail.status === 200, "admin order detail renders");
  }
  const adminProduct = (await request("/api/v1/admin/products")).body.data[0];
  if (adminProduct) {
    const edit = await fetch(`${base}/admin/products/${adminProduct.id}`, { headers: { cookie: cookieHeader() } });
    check(edit.status === 200, "admin product detail/edit renders");
  }

  console.log("\nSmoke test passed.");
}

main().catch((error) => {
  console.error(error.message ?? error);
  process.exit(1);
});
