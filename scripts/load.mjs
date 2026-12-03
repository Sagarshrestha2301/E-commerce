#!/usr/bin/env node
/**
 * Load test for the catalog, checkout and admin order list.
 *
 * Usage:
 *   npm run load
 *   node scripts/load.mjs --base http://localhost:3000 --concurrency 10 \
 *     --catalog-requests 100 --checkout-orders 3 --admin-requests 50
 *
 * Requirements: the app must be running with OTP_DEV_MODE=true and the seed
 * data applied (owner + a stocked catalog). Checkout runs create real COD
 * orders and reserve stock, so point this at a development/staging database,
 * never production.
 *
 * Exit code is non-zero when a request fails or the p95 threshold is exceeded.
 */
import { performance } from "node:perf_hooks";

const DEFAULTS = {
  base: process.env.LOAD_BASE_URL ?? "http://localhost:3000",
  concurrency: 10,
  catalogRequests: 100,
  checkoutOrders: 3,
  checkoutConcurrency: 2,
  adminRequests: 50,
  ownerPhone: "+9779800000001",
  maxP95Ms: 0,
  json: false
};

function parseArgs(argv) {
  const config = { ...DEFAULTS };
  const value = (name, fallback) => {
    const index = argv.indexOf(`--${name}`);
    return index >= 0 && argv[index + 1] ? argv[index + 1] : fallback;
  };
  config.base = value("base", config.base).replace(/\/+$/, "");
  config.concurrency = Number(value("concurrency", config.concurrency));
  config.catalogRequests = Number(value("catalog-requests", config.catalogRequests));
  config.checkoutOrders = Number(value("checkout-orders", config.checkoutOrders));
  config.checkoutConcurrency = Number(
    value("checkout-concurrency", config.checkoutConcurrency)
  );
  config.adminRequests = Number(value("admin-requests", config.adminRequests));
  config.ownerPhone = value("owner-phone", config.ownerPhone);
  config.maxP95Ms = Number(value("max-p95-ms", config.maxP95Ms));
  config.json = argv.includes("--json");
  return config;
}

const config = parseArgs(process.argv.slice(2));

class Session {
  cookies = new Map();

  cookieHeader() {
    return [...this.cookies.entries()].map(([key, val]) => `${key}=${val}`).join("; ");
  }

  store(response) {
    for (const cookie of response.headers.getSetCookie?.() ?? []) {
      const [pair] = cookie.split(";");
      const index = pair.indexOf("=");
      const name = pair.slice(0, index);
      const cookieValue = pair.slice(index + 1);
      if (cookieValue === "") this.cookies.delete(name);
      else this.cookies.set(name, cookieValue);
    }
  }

  async request(path, init = {}) {
    const headers = {
      "content-type": "application/json",
      ...(this.cookies.size ? { cookie: this.cookieHeader() } : {}),
      ...(init.headers ?? {})
    };
    const response = await fetch(`${config.base}${path}`, {
      ...init,
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(30_000)
    });
    this.store(response);
    const text = await response.text();
    let body = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = text;
    }
    return { status: response.status, body };
  }
}

function assertOk(result, label) {
  if (result.status >= 200 && result.status < 300) return result;
  throw new Error(`${label} failed (${result.status}): ${JSON.stringify(result.body).slice(0, 300)}`);
}

function uniquePhone(index) {
  const tail = String(Date.now()).slice(-5) + String(index).padStart(3, "0");
  return `+97798${tail}`;
}

async function login(session, phone) {
  const requested = await session.request("/api/v1/auth/otp/request", {
    method: "POST",
    body: { phone }
  });
  if (requested.status === 429) {
    throw new Error(
      "OTP request was rate limited. Wait 30 seconds and run the load test again."
    );
  }
  assertOk(requested, "OTP request");
  const code = requested.body?.data?.devCode;
  if (!code) {
    throw new Error("OTP_DEV_MODE must be true; the load test needs the dev OTP code.");
  }
  assertOk(
    await session.request("/api/v1/auth/otp/verify", { method: "POST", body: { phone, code } }),
    "OTP verify"
  );
}

async function createAddress(session, index) {
  const created = await session.request("/api/v1/users/me/addresses", {
    method: "POST",
    body: {
      recipientName: `Load Test ${index}`,
      phone: uniquePhone(index),
      province: "Bagmati",
      district: "Lalitpur",
      municipality: "Lalitpur Metropolitan City",
      wardNumber: "3",
      streetAddress: "Jhamsikhel",
      isDefault: true
    }
  });
  assertOk(created, "address create");
  return created.body.data.id;
}

async function findPurchasableVariants(limit = 3) {
  const list = await new Session().request(
    "/api/v1/catalog/products?limit=40&inStock=true&sort=popular"
  );
  assertOk(list, "catalog list");
  const variants = [];
  for (const product of list.body?.data ?? []) {
    if (variants.length >= limit) break;
    const detail = await new Session().request(
      `/api/v1/catalog/products/${encodeURIComponent(product.slug)}`
    );
    if (detail.status !== 200) continue;
    for (const variant of detail.body?.data?.variants ?? []) {
      if (variant.purchasable && !variants.some((entry) => entry.id === variant.id)) {
        variants.push({ id: variant.id, sku: variant.sku });
      }
      if (variants.length >= limit) break;
    }
  }
  if (!variants.length) {
    throw new Error("No purchasable variant found. Seed the catalog or add stock first.");
  }
  return variants;
}

async function runPool(total, concurrency, task) {
  const samples = new Array(total);
  let next = 0;
  const workers = Array.from({ length: Math.max(1, Math.min(concurrency, total)) }, async () => {
    for (;;) {
      const index = next++;
      if (index >= total) return;
      samples[index] = await task(index);
    }
  });
  await Promise.all(workers);
  return samples;
}

async function timed(task) {
  const started = performance.now();
  try {
    const result = await task();
    return {
      ms: performance.now() - started,
      status: result.status,
      error: result.status >= 400 ? JSON.stringify(result.body).slice(0, 200) : null
    };
  } catch (error) {
    return {
      ms: performance.now() - started,
      status: 0,
      error: error instanceof Error ? error.message : String(error)
    };
  }
}

function percentile(sorted, fraction) {
  if (!sorted.length) return 0;
  const index = Math.min(sorted.length - 1, Math.ceil(fraction * sorted.length) - 1);
  return sorted[index];
}

function summarize(name, samples) {
  const durations = samples.map((sample) => sample.ms).sort((a, b) => a - b);
  const failed = samples.filter((sample) => sample.error);
  const statuses = {};
  for (const sample of samples) {
    statuses[sample.status] = (statuses[sample.status] ?? 0) + 1;
  }
  const totalMs = durations.reduce((sum, ms) => sum + ms, 0);
  return {
    scenario: name,
    requests: samples.length,
    failures: failed.length,
    rps: totalMs > 0 ? Number(((samples.length / totalMs) * 1000).toFixed(1)) : 0,
    p50: Math.round(percentile(durations, 0.5)),
    p95: Math.round(percentile(durations, 0.95)),
    p99: Math.round(percentile(durations, 0.99)),
    statuses,
    errors: failed.slice(0, 3).map((sample) => sample.error)
  };
}

function printTable(rows) {
  const format = (value) =>
    typeof value === "object" && value !== null ? JSON.stringify(value) : String(value);
  const headers = ["scenario", "requests", "failed", "rps", "p50", "p95", "p99", "statuses"];
  const widths = headers.map((header, column) =>
    Math.max(format(header).length, ...rows.map((row) => format(Object.values(row)[column]).length))
  );
  const line = (values) =>
    values.map((value, column) => format(value).padEnd(widths[column])).join("  ");
  console.log(line(headers));
  console.log(widths.map((width_) => "-".repeat(width_)).join("  "));
  for (const row of rows) console.log(line(Object.values(row)));
}

async function main() {
  console.log(`Load target: ${config.base}`);
  console.log(
    `Catalog ${config.catalogRequests} requests · checkout ${config.checkoutOrders} orders ` +
      `(${config.checkoutConcurrency} parallel) · admin ${config.adminRequests} requests`
  );
  console.log("Checkout creates real COD orders and reserves stock in the target database.\n");

  const variants = await findPurchasableVariants(
    Math.min(3, Math.max(1, config.checkoutConcurrency))
  );
  const owner = new Session();
  await login(owner, config.ownerPhone);

  const results = [];

  const catalogSamples = await runPool(
    config.catalogRequests,
    config.concurrency,
    async (index) =>
      timed(() =>
        new Session().request(
          `/api/v1/catalog/products?limit=24&page=${(index % 3) + 1}`
        )
      )
  );
  results.push(summarize("catalog-list", catalogSamples));

  const productList = await new Session().request("/api/v1/catalog/products?limit=8");
  assertOk(productList, "catalog list");
  const slugs = (productList.body?.data ?? []).map((product) => product.slug).filter(Boolean);
  if (slugs.length) {
    const detailSamples = await runPool(
      Math.max(1, Math.round(config.catalogRequests / 2)),
      config.concurrency,
      async (index) =>
        timed(() =>
          new Session().request(
            `/api/v1/catalog/products/${encodeURIComponent(slugs[index % slugs.length])}`
          )
        )
    );
    results.push(summarize("catalog-detail", detailSamples));
  }

  const checkoutCustomers = config.checkoutOrders > 0 ? Math.max(
    1,
    Math.min(config.checkoutConcurrency, config.checkoutOrders)
  ) : 0;
  const customers = [];
  for (let index = 0; index < checkoutCustomers; index += 1) {
    const session = new Session();
    await login(session, uniquePhone(800 + index));
    customers.push({
      session,
      addressId: await createAddress(session, index),
      variant: variants[index % variants.length]
    });
  }

  const checkoutSamples = await runPool(
    config.checkoutOrders,
    Math.max(1, checkoutCustomers),
    async (index) => {
      const customer = customers[index % customers.length];
      const cart = await customer.session.request("/api/v1/cart/items", {
        method: "POST",
        body: { variantId: customer.variant.id, quantity: 1 }
      });
      if (cart.status >= 400) {
        return {
          ms: 0,
          status: cart.status,
          error: `cart add failed: ${JSON.stringify(cart.body).slice(0, 200)}`
        };
      }
      return timed(() =>
        customer.session.request("/api/v1/checkout/orders", {
          method: "POST",
          headers: { "idempotency-key": `load-${Date.now()}-${index}-${Math.random()}` },
          body: {
            addressId: customer.addressId,
            paymentMethod: "cod",
            termsAccepted: true
          }
        })
      );
    }
  );
  if (checkoutSamples.length) results.push(summarize("checkout-order", checkoutSamples));

  const adminSamples = await runPool(
    config.adminRequests,
    config.concurrency,
    async (index) =>
      timed(() =>
        owner.request(`/api/v1/admin/orders?limit=50&page=${(index % 2) + 1}`)
      )
  );
  results.push(summarize("admin-orders", adminSamples));

  if (config.json) {
    console.log(JSON.stringify({ base: config.base, results }, null, 2));
  } else {
    console.log("");
    printTable(results);
    for (const row of results) {
      for (const error of row.errors) console.log(`\n${row.scenario}: ${error}`);
    }
  }

  const failures = results.reduce((sum, row) => sum + row.failures, 0);
  const slowestP95 = Math.max(...results.map((row) => row.p95));
  if (failures) {
    console.error(`\n${failures} request(s) failed.`);
    process.exitCode = 1;
  }
  if (config.maxP95Ms > 0 && slowestP95 > config.maxP95Ms) {
    console.error(`\np95 ${slowestP95}ms exceeds the ${config.maxP95Ms}ms threshold.`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
