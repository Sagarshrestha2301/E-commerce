import assert from "node:assert/strict";
import test from "node:test";
import { guestCookieOptions, sessionCookieOptions } from "../../src/lib/cookies";
import { ApiError } from "../../src/lib/errors";
import { rateLimit, resetRateLimits } from "../../src/lib/rate-limit";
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
