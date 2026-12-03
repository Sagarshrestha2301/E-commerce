import assert from "node:assert/strict";
import test from "node:test";
import { guestCookieOptions, sessionCookieOptions } from "../../src/lib/cookies";
import { ApiError } from "../../src/lib/errors";
import { checkRateLimit, rateLimit, resetRateLimits } from "../../src/lib/rate-limit";
import { sendSms } from "../../src/lib/sms";

test("session cookies are HttpOnly, Lax and Secure in production", () => {
  const expiresAt = new Date("2027-01-01T00:00:00Z");
  const dev = sessionCookieOptions(expiresAt, false);
  const prod = sessionCookieOptions(expiresAt, true);
  assert.equal(dev.httpOnly, true);
  assert.equal(dev.sameSite, "lax");
  assert.equal(dev.secure, false);
  assert.equal(prod.secure, true);
  assert.equal(prod.path, "/");
  assert.equal(prod.expires, expiresAt);

  const guest = guestCookieOptions(true);
  assert.equal(guest.httpOnly, true);
  assert.equal(guest.sameSite, "lax");
  assert.equal(guest.secure, true);
  assert.ok(guest.maxAge > 0);
});

test("SMS provider timeouts and rejections surface as safe server errors", async () => {
  const base = { to: "+9779800000000", message: "code" };
  const options = { url: "https://sms.example/send", key: "test-key" };

  const timeout = await sendSms(base, {
    ...options,
    fetchImpl: async () => {
      throw Object.assign(new Error("The operation was aborted"), { name: "TimeoutError" });
    }
  }).catch((error: unknown) => error);
  assert.ok(timeout instanceof ApiError);
  assert.equal((timeout as ApiError).status, 500);

  const rejected = await sendSms(base, {
    ...options,
    fetchImpl: async () => new Response("nope", { status: 503 })
  }).catch((error: unknown) => error);
  assert.ok(rejected instanceof ApiError);
  assert.equal((rejected as ApiError).status, 500);

  const missingConfig = await sendSms(base, { url: "", key: "" }).catch(
    (error: unknown) => error
  );
  assert.ok(missingConfig instanceof ApiError);
  assert.equal((missingConfig as ApiError).status, 500);

  let received: RequestInit | undefined;
  await sendSms(base, {
    ...options,
    fetchImpl: async (_url, init) => {
      received = init;
      return new Response(null, { status: 200 });
    }
  });
  assert.match(String((received?.headers as Record<string, string>).authorization), /^Bearer /);
});

test("rate limiter blocks after the window limit and resets", () => {
  resetRateLimits();
  const now = 1_000_000;
  for (let index = 0; index < 3; index += 1) {
    assert.equal(rateLimit("k", 3, 60, now).allowed, true);
  }
  const blocked = rateLimit("k", 3, 60, now + 100);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds >= 1);
  assert.equal(rateLimit("k", 3, 60, now + 61_000).allowed, true);
  assert.equal(rateLimit("other", 3, 60, now).allowed, true);
});

test("shared Redis limiter is used when configured and falls back safely", async () => {
  resetRateLimits();
  process.env.UPSTASH_REDIS_REST_URL = "https://redis.example/";
  process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";
  const originalFetch = globalThis.fetch;
  let calls = 0;
  let body = "";
  let authorization = "";

  globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
    calls += 1;
    body = String(init?.body ?? "");
    authorization = String(
      (init?.headers as Record<string, string> | undefined)?.authorization ?? ""
    );
    return new Response(
      JSON.stringify([{ result: calls }, { result: 1 }, { result: 42 }]),
      { status: 200, headers: { "content-type": "application/json" } }
    );
  }) as typeof fetch;

  try {
    const first = await checkRateLimit("shared", 2, 60);
    const second = await checkRateLimit("shared", 2, 60);
    const blocked = await checkRateLimit("shared", 2, 60);

    assert.equal(first.source, "redis");
    assert.equal(first.allowed, true);
    assert.equal(second.remaining, 0);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.retryAfterSeconds, 42);
    assert.match(body, /INCR/);
    assert.match(body, /aaram:rl:shared/);
    assert.equal(authorization, "Bearer test-token");

    globalThis.fetch = (async () => {
      throw new Error("redis offline");
    }) as typeof fetch;
    const fallback = await checkRateLimit("fallback", 5, 60);
    assert.equal(fallback.source, "local");
    assert.equal(fallback.allowed, true);
  } finally {
    globalThis.fetch = originalFetch;
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  }
});
