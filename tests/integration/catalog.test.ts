import assert from "node:assert/strict";
import test, { after } from "node:test";
import { Client, closeDb, login, loginOwner, seedVariant, sqlOne } from "./helpers";

after(closeDb);

let suffix = 0;
function uniqueSlug(prefix: string) {
  suffix += 1;
  return `${prefix}-${Date.now().toString(36)}-${suffix}`;
}

function draftProduct(slug: string, overrides: Record<string, unknown> = {}) {
  return {
    name: `Test Product ${slug}`,
    slug,
    shortDescription: "Integration test product",
    description: "Created by the integration suite.",
    basePricePaisa: 250000,
    status: "draft",
    categoryIds: [],
    audienceCodes: [],
    ...overrides
  };
}

test("draft products are invisible to the public catalog", async () => {
  const owner = await loginOwner();
  const slug = uniqueSlug("draft-shirt");
  const created = await owner.client.post("/api/v1/admin/products", draftProduct(slug));
  assert.equal(created.status, 201, JSON.stringify(created.body));

  const detail = await new Client().get(`/api/v1/catalog/products/${slug}`);
  assert.equal(detail.status, 404);

  const list = await new Client().get("/api/v1/catalog/products?limit=100");
  assert.equal(list.status, 200);
  assert.equal(
    list.body.data.some((product: { slug: string }) => product.slug === slug),
    false
  );
});

test("publishing requires an in-stock variant and an image", async () => {
  const owner = await loginOwner();
  const slug = uniqueSlug("publish-guard");
  const created = await owner.client.post("/api/v1/admin/products", draftProduct(slug));
  assert.equal(created.status, 201);
  const productId = created.body.data.id as string;

  const tooEarly = await owner.client.post(
    `/api/v1/admin/products/${productId}/publish`,
    {}
  );
  assert.equal(tooEarly.status, 409);

  const variant = await owner.client.post(`/api/v1/admin/products/${productId}/variants`, {
    sku: `SKU-${slug}`,
    sizeCode: "m",
    initialStock: 0
  });
  assert.equal(variant.status, 201, JSON.stringify(variant.body));
  const blockedByStock = await owner.client.post(
    `/api/v1/admin/products/${productId}/publish`,
    {}
  );
  assert.equal(blockedByStock.status, 409);
});

test("a published product appears in the catalog with correct variant mapping", async () => {
  const owner = await loginOwner();
  const slug = uniqueSlug("published-tee");
  const created = await owner.client.post("/api/v1/admin/products", draftProduct(slug, {
    status: "draft"
  }));
  assert.equal(created.status, 201);
  const productId = created.body.data.id as string;

  const variant = await owner.client.post(`/api/v1/admin/products/${productId}/variants`, {
    sku: `SKU-${slug}`,
    sizeCode: "m",
    colorCode: "ivory",
    initialStock: 7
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

  const detail = await new Client().get(`/api/v1/catalog/products/${slug}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.data.slug, slug);
  const mapped = detail.body.data.variants.find(
    (item: { sku: string }) => item.sku === `SKU-${slug}`
  );
  assert.ok(mapped, "variant is exposed");
  assert.equal(mapped.options.size, "M");
  assert.equal(mapped.options.color, "Ivory");
  assert.equal(mapped.purchasable, true);
  assert.equal(mapped.availability, "in_stock");

  const list = await new Client().get("/api/v1/catalog/products?limit=100");
  assert.ok(list.body.data.some((product: { slug: string }) => product.slug === slug));

  const filters = await new Client().get("/api/v1/catalog/products?inStock=true&limit=100");
  assert.ok(filters.body.data.every((product: { inStock: boolean }) => product.inStock === true));

  await owner.client.post(`/api/v1/admin/products/${productId}/archive`, {});
  const archived = await new Client().get(`/api/v1/catalog/products/${slug}`);
  assert.equal(archived.status, 404, "archived products leave the catalog");
});

test("duplicate slugs, SKUs and variant option combinations are rejected", async () => {
  const owner = await loginOwner();
  const slug = uniqueSlug("dupe-check");
  const first = await owner.client.post("/api/v1/admin/products", draftProduct(slug));
  assert.equal(first.status, 201);

  const sameSlug = await owner.client.post("/api/v1/admin/products", {
    ...draftProduct(slug),
    name: "Another name"
  });
  assert.equal(sameSlug.status, 409);

  const productId = first.body.data.id as string;
  const variantInput = {
    sku: `SKU-${slug}`,
    sizeCode: "l",
    colorCode: "black",
    initialStock: 4
  };
  assert.equal(
    (await owner.client.post(`/api/v1/admin/products/${productId}/variants`, variantInput)).status,
    201
  );
  const sameSku = await owner.client.post(`/api/v1/admin/products/${productId}/variants`, {
    ...variantInput,
    sizeCode: "xl"
  });
  assert.equal(sameSku.status, 409);

  const sameOptions = await owner.client.post(`/api/v1/admin/products/${productId}/variants`, {
    sku: `SKU-OTHER-${slug}`,
    sizeCode: "l",
    colorCode: "black",
    initialStock: 2
  });
  assert.equal(sameOptions.status, 409);
});

test("invalid product and variant data is rejected", async () => {
  const owner = await loginOwner();
  const slug = uniqueSlug("invalid-check");

  const badSlug = await owner.client.post("/api/v1/admin/products", {
    ...draftProduct("INVALID SLUG"),
    slug: "Invalid Slug!"
  });
  assert.equal(badSlug.status, 400);

  const negativePrice = await owner.client.post("/api/v1/admin/products", {
    ...draftProduct(slug),
    basePricePaisa: -100
  });
  assert.equal(negativePrice.status, 400);

  const created = await owner.client.post("/api/v1/admin/products", draftProduct(slug));
  const productId = created.body.data.id as string;
  const negativeStock = await owner.client.post(
    `/api/v1/admin/products/${productId}/variants`,
    { sku: `SKU-NEG-${slug}`, sizeCode: "m", initialStock: -5 }
  );
  assert.equal(negativeStock.status, 400);
});

test("search input is treated as data, not SQL", async () => {
  const payloads = ["' OR 1=1 --", "'; DROP TABLE products; --", "%' UNION SELECT null --"];
  for (const payload of payloads) {
    const response = await new Client().get(
      `/api/v1/catalog/search?q=${encodeURIComponent(payload)}`
    );
    assert.equal(response.status, 200, `${payload} should not error`);
    assert.ok(Array.isArray(response.body.data));
  }
  const stillThere = await sqlOne<{ count: string }>("SELECT count(*) FROM products");
  assert.ok(Number(stillThere?.count ?? 0) > 0);
});

test("catalog browsing and checkout share the same purchasable variant", async () => {
  const variant = await seedVariant();
  assert.ok(variant.variantId);
  const product = await new Client().get(
    `/api/v1/catalog/products/${(await sqlOne<{ slug: string }>(
      "SELECT slug FROM products WHERE public_id = $1",
      [variant.productId]
    ))?.slug}`
  );
  assert.equal(product.status, 200);
  const match = product.body.data.variants.find(
    (item: { id: string }) => item.id === variant.variantId
  );
  assert.ok(match);
  assert.equal(match.purchasable, match.availability === "in_stock");
});

test("customers cannot use product administration", async () => {
  const customer = await login();
  const response = await customer.client.post("/api/v1/admin/products", draftProduct(uniqueSlug("nope")));
  assert.equal(response.status, 403);
});
