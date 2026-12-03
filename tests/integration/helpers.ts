/* eslint-disable @typescript-eslint/no-explicit-any -- HTTP responses are dynamic JSON in tests */
import "dotenv/config";
import { createHash, randomBytes } from "node:crypto";
import { Pool } from "pg";

export const BASE_URL = process.env.TEST_BASE_URL ?? "http://localhost:3000";
export const OWNER_PHONE = process.env.TEST_OWNER_PHONE ?? "+9779800000001";

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 4 });

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  const result = await pool.query(text, params);
  return result.rows as T[];
}

export async function sqlOne<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = []
): Promise<T | null> {
  const rows = await sql<T>(text, params);
  return rows[0] ?? null;
}

export async function closeDb(): Promise<void> {
  await pool.end();
}

export type ApiResponse<T = any> = {
  status: number;
  body: T;
  headers: Headers;
};

export class Client {
  private cookies = new Map<string, string>();

  get cookieHeader(): string {
    return [...this.cookies.entries()].map(([key, value]) => `${key}=${value}`).join("; ");
  }

  hasCookie(name: string): boolean {
    return this.cookies.has(name);
  }

  setCookie(name: string, value: string): void {
    this.cookies.set(name, value);
  }

  private store(response: Response): void {
    for (const cookie of response.headers.getSetCookie?.() ?? []) {
      const [pair] = cookie.split(";");
      const index = pair.indexOf("=");
      const name = pair.slice(0, index);
      const value = pair.slice(index + 1);
      if (value === "") this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }

  async request<T = any>(
    path: string,
    init: { method?: string; body?: unknown; headers?: Record<string, string>; cookie?: string } = {}
  ): Promise<ApiResponse<T>> {
    const headers: Record<string, string> = {
      "content-type": "application/json",
      ...(init.headers ?? {})
    };
    const cookie = init.cookie ?? (this.cookies.size ? this.cookieHeader : "");
    if (cookie) headers.cookie = cookie;
    const response = await fetch(`${BASE_URL}${path}`, {
      method: init.method ?? "GET",
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body)
    });
    this.store(response);
    const text = await response.text();
    let body: any = text;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = text;
    }
    return { status: response.status, body, headers: response.headers };
  }

  get<T = any>(path: string, headers?: Record<string, string>) {
    return this.request<T>(path, { headers });
  }

  post<T = any>(path: string, body?: unknown, headers?: Record<string, string>) {
    return this.request<T>(path, { method: "POST", body, headers });
  }

  patch<T = any>(path: string, body?: unknown, headers?: Record<string, string>) {
    return this.request<T>(path, { method: "PATCH", body, headers });
  }

  delete<T = any>(path: string, body?: unknown) {
    return this.request<T>(path, { method: "DELETE", body });
  }
}

/** A fresh valid Nepali mobile number so rate limits never collide. */
export function uniquePhone(): string {
  const tail = String(Math.floor(Math.random() * 90_000_000) + 10_000_000);
  return `+97798${tail}`;
}

export async function login(client = new Client(), phone = uniquePhone()) {
  const requested = await client.post("/api/v1/auth/otp/request", { phone });
  if (requested.status !== 200) {
    throw new Error(
      `OTP request failed (${requested.status}): ${JSON.stringify(requested.body)}`
    );
  }
  const code = requested.body?.data?.devCode;
  if (!code) throw new Error("OTP_DEV_MODE must be enabled for integration tests");
  const verified = await client.post("/api/v1/auth/otp/verify", { phone, code });
  if (verified.status !== 200) {
    throw new Error(`OTP verify failed (${verified.status}): ${JSON.stringify(verified.body)}`);
  }
  return { client, phone, publicId: verified.body?.data?.user?.publicId as string };
}

/**
 * Sign in as the seeded owner without going through OTP: the OTP resend
 * window would otherwise make admin-heavy suites flaky. The row written here
 * is a normal session (hashed token), so authorization is fully exercised.
 */
export async function loginOwner() {
  const user = await sqlOne<{ id: string; public_id: string }>(
    "SELECT id::text, public_id FROM users WHERE phone_e164 = $1",
    [OWNER_PHONE]
  );
  if (!user) throw new Error(`Seed owner ${OWNER_PHONE} is missing; run npm run db:seed`);
  const token = randomBytes(32).toString("hex");
  const hash = createHash("sha256").update(token).digest("hex");
  await sql(
    `INSERT INTO user_sessions (public_id, user_id, token_hash, expires_at)
     VALUES (gen_random_uuid(), $1, $2, now() + interval '1 day')`,
    [user.id, hash]
  );
  const client = new Client();
  client.setCookie("session_token", token);
  return { client, phone: OWNER_PHONE, publicId: user.public_id };
}

export type SeedVariant = {
  variantId: string;
  sku: string;
  pricePaisa: number;
  productId: string;
  productName: string;
};

/** Read a purchasable variant from the seeded catalog. */
export async function seedVariant(sku?: string): Promise<SeedVariant> {
  const rows = await sql<{
    public_id: string;
    sku: string;
    price: string;
    product_public_id: string;
    name: string;
  }>(
    `SELECT v.public_id, v.sku, COALESCE(v.price_override_paisa, p.base_price_paisa)::text AS price,
            p.public_id AS product_public_id, p.name
       FROM product_variants v
       JOIN products p ON p.id = v.product_id
       JOIN inventory i ON i.variant_id = v.id
      WHERE v.is_active AND p.status = 'active' AND p.published_at IS NOT NULL
        AND i.on_hand_qty - i.reserved_qty > 0
        ${sku ? "AND v.sku = $1" : ""}
      ORDER BY v.id
      LIMIT 1`,
    sku ? [sku] : []
  );
  const row = rows[0];
  if (!row) throw new Error(`No stocked variant found${sku ? ` for ${sku}` : ""}`);
  return {
    variantId: row.public_id,
    sku: row.sku,
    pricePaisa: Number(row.price),
    productId: row.product_public_id,
    productName: row.name
  };
}

export function addressPayload(overrides: Record<string, unknown> = {}) {
  return {
    recipientName: "Integration Tester",
    phone: "+9779812345678",
    province: "Bagmati",
    district: "Lalitpur",
    municipality: "Lalitpur Metropolitan City",
    wardNumber: "3",
    streetAddress: "Jhamsikhel",
    isDefault: true,
    ...overrides
  };
}

export async function createAddress(client: Client, overrides: Record<string, unknown> = {}) {
  const response = await client.post("/api/v1/users/me/addresses", addressPayload(overrides));
  if (response.status !== 201) {
    throw new Error(`Address create failed (${response.status}): ${JSON.stringify(response.body)}`);
  }
  return response.body.data as { id: string };
}

export async function addToCart(client: Client, variantId: string, quantity = 1) {
  return client.post("/api/v1/cart/items", { variantId, quantity });
}
