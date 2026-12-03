import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test, { after } from "node:test";
import {
  Client,
  closeDb,
  createAddress,
  login,
  sql,
  sqlOne,
  uniquePhone
} from "./helpers";

after(closeDb);

function hashOtp(phone: string, code: string): string {
  const pepper = process.env.OTP_PEPPER ?? "development-otp-pepper";
  return createHmac("sha256", pepper).update(`${phone}:${code}`).digest("hex");
}

test("a valid OTP authenticates exactly once", async () => {
  const client = new Client();
  const phone = uniquePhone();
  const requested = await client.post("/api/v1/auth/otp/request", { phone });
  assert.equal(requested.status, 200);
  const code = requested.body.data.devCode as string;

  const first = await client.post("/api/v1/auth/otp/verify", { phone, code });
  assert.equal(first.status, 200);
  assert.ok(first.body.data.user.publicId);

  const replay = new Client().post("/api/v1/auth/otp/verify", { phone, code });
  assert.equal((await replay).status, 400);
});

test("expired, incorrect and over-attempted OTPs are rejected", async () => {
  const phone = uniquePhone();
  const code = "424242";
  await sql(
    `INSERT INTO otp_challenges (public_id, phone_e164, purpose, code_hash, expires_at, max_attempts)
     VALUES (gen_random_uuid(), $1, 'login', $2, now() - interval '1 minute', 2)`,
    [phone, hashOtp(phone, code)]
  );
  const expired = await new Client().post("/api/v1/auth/otp/verify", { phone, code });
  assert.equal(expired.status, 400);
  assert.match(expired.body.error.message, /expired/i);

  const fresh = new Client();
  const requested = await fresh.post("/api/v1/auth/otp/request", { phone: uniquePhone() });
  assert.equal(requested.status, 200);
  const freshPhone = requested.body.data.phone as string;
  const wrong = await fresh.post("/api/v1/auth/otp/verify", {
    phone: freshPhone,
    code: "000000"
  });
  assert.equal(wrong.status, 400);

  // Exhaust the 5 allowed failures, then even the right code is refused.
  const lockedPhone = uniquePhone();
  const challenge = await new Client().post("/api/v1/auth/otp/request", { phone: lockedPhone });
  const lockedCode = challenge.body.data.devCode as string;
  const candidate = new Client();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const response = await candidate.post("/api/v1/auth/otp/verify", {
      phone: lockedPhone,
      code: "111111"
    });
    assert.equal(response.status, 400);
  }
  const blocked = await candidate.post("/api/v1/auth/otp/verify", {
    phone: lockedPhone,
    code: lockedCode
  });
  assert.equal(blocked.status, 429);
});

test("OTP resend is rate limited", async () => {
  const client = new Client();
  const phone = uniquePhone();
  assert.equal((await client.post("/api/v1/auth/otp/request", { phone })).status, 200);
  const again = await client.post("/api/v1/auth/otp/request", { phone });
  assert.equal(again.status, 429);
});

test("session cookie is HttpOnly/Lax and only the token hash is stored", async () => {
  const client = new Client();
  const phone = uniquePhone();
  const requested = await client.post("/api/v1/auth/otp/request", { phone });
  const verified = await client.post("/api/v1/auth/otp/verify", {
    phone,
    code: requested.body.data.devCode
  });
  assert.equal(verified.status, 200);

  const setCookie = verified.headers.getSetCookie().join("\n");
  assert.match(setCookie, /session_token=/);
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=lax/i);
  assert.match(setCookie, /Path=\//i);

  const token = client.cookieHeader.match(/session_token=([^;]+)/)?.[1];
  assert.ok(token && token.length >= 40);

  const row = await sqlOne<{ token_hash: string }>(
    `SELECT token_hash FROM user_sessions
      WHERE user_id = (SELECT id FROM users WHERE phone_e164 = $1)
      ORDER BY created_at DESC LIMIT 1`,
    [phone]
  );
  assert.ok(row);
  assert.notEqual(row.token_hash, token);
  assert.match(row.token_hash, /^[0-9a-f]{64}$/);
  const raw = await sqlOne(`SELECT 1 FROM user_sessions WHERE token_hash = $1`, [token]);
  assert.equal(raw, null);
});

test("logout revokes the session", async () => {
  const { client, phone } = await login();
  assert.equal((await client.get("/api/v1/auth/session")).body.data.phone, phone);

  const logout = await client.post("/api/v1/auth/logout");
  assert.equal(logout.status, 204);

  const after = await client.get("/api/v1/auth/session");
  assert.equal(after.status, 200);
  assert.equal(after.body.data, null);

  const row = await sqlOne<{ revoked_at: string | null }>(
    `SELECT revoked_at FROM user_sessions
      WHERE user_id = (SELECT id FROM users WHERE phone_e164 = $1)`,
    [phone]
  );
  assert.ok(row?.revoked_at);
});

test("a deactivated customer cannot authenticate again", async () => {
  const { client, phone } = await login();
  const deactivated = await client.post("/api/v1/users/me/deactivation");
  assert.equal(deactivated.status, 200);
  assert.equal((await client.get("/api/v1/auth/session")).body.data, null);

  // Move earlier challenges out of the 30-second resend window.
  await sql(
    `UPDATE otp_challenges SET created_at = now() - interval '5 minutes' WHERE phone_e164 = $1`,
    [phone]
  );
  const retry = new Client();
  const requested = await retry.post("/api/v1/auth/otp/request", { phone });
  assert.equal(requested.status, 200);
  const verified = await retry.post("/api/v1/auth/otp/verify", {
    phone,
    code: requested.body.data.devCode
  });
  assert.equal(verified.status, 403);
});

test("customers cannot read or mutate another customer's profile and addresses", async () => {
  const alice = await login();
  const bob = await login();
  const address = await createAddress(alice.client);

  const read = await bob.client.get(`/api/v1/users/me/addresses/${address.id}`);
  assert.equal(read.status, 404);
  const update = await bob.client.patch(`/api/v1/users/me/addresses/${address.id}`, {
    streetAddress: "Hijacked street"
  });
  assert.equal(update.status, 404);
  const remove = await bob.client.delete(`/api/v1/users/me/addresses/${address.id}`);
  assert.equal(remove.status, 404);

  const aliceProfile = await alice.client.get("/api/v1/users/me");
  const bobProfile = await bob.client.get("/api/v1/users/me");
  assert.equal(aliceProfile.body.data.phone, alice.phone);
  assert.equal(bobProfile.body.data.phone, bob.phone);
  assert.notEqual(aliceProfile.body.data.id, bobProfile.body.data.id);
});

test("mutations from an untrusted Origin are rejected", async () => {
  const { client } = await login();
  const response = await client.patch(
    "/api/v1/users/me",
    { displayName: "Cross Site" },
    { origin: "https://evil.example" }
  );
  assert.equal(response.status, 403);

  const address = await client.post(
    "/api/v1/users/me/addresses",
    { recipientName: "Cross Site" },
    { origin: "https://evil.example" }
  );
  assert.equal(address.status, 403);
});
