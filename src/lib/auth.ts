import "server-only";

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { errors } from "@/lib/errors";
import { normalizePhone } from "@/lib/phone";
import { otpCode, randomToken, sha256 } from "@/lib/ids";
import { CUSTOMER_ROLE, OWNER_ROLE, type Permission } from "@/lib/permissions";

export const SESSION_COOKIE = "session_token";
export const GUEST_CART_COOKIE = "cart_token";
const SESSION_DAYS = 30;
const OTP_TTL_MINUTES = 5;
const OTP_RESEND_SECONDS = 30;
const OTP_MAX_ATTEMPTS = 5;

export type AuthContext = {
  userId: bigint;
  publicId: string;
  phone: string;
  displayName: string | null;
  email: string | null;
  roles: string[];
  permissions: Permission[];
  isStaff: boolean;
};

function hashOtp(phone: string, code: string): string {
  const pepper = process.env.OTP_PEPPER ?? "development-otp-pepper";
  return createHmac("sha256", pepper).update(`${phone}:${code}`).digest("hex");
}

function otpMatches(phone: string, code: string, stored: string): boolean {
  const computed = Buffer.from(hashOtp(phone, code));
  const expected = Buffer.from(stored);
  return computed.length === expected.length && timingSafeEqual(computed, expected);
}

function isDevOtp(): boolean {
  return process.env.NODE_ENV !== "production" && process.env.OTP_DEV_MODE !== "false";
}

async function sendOtp(phone: string, code: string): Promise<void> {
  if (isDevOtp()) {
    // Never log the OTP itself. The development response returns devCode.
    console.info(`[otp] development code generated for ${phone.slice(0, 7)}***`);
    return;
  }
  const url = process.env.SMS_API_URL;
  const key = process.env.SMS_API_KEY;
  if (!url || !key) {
    throw errors.server("SMS provider is not configured");
  }
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${key}`
    },
    body: JSON.stringify({
      to: phone,
      message: `Your verification code is ${code}. It expires in ${OTP_TTL_MINUTES} minutes.`
    }),
    signal: AbortSignal.timeout(10_000)
  });
  if (!response.ok) {
    console.error("[otp] SMS provider failed", response.status);
    throw errors.server("Could not send the verification code");
  }
}

export async function requestOtp(input: string) {
  const phone = normalizePhone(input);
  const now = new Date();

  const recent = await prisma.otpChallenge.findMany({
    where: { phone, createdAt: { gte: new Date(now.getTime() - 10 * 60_000) } },
    orderBy: { createdAt: "desc" },
    take: 10
  });
  if (recent.length >= 5) throw errors.tooMany("Too many code requests. Try again later.");
  if (recent[0] && now.getTime() - recent[0].createdAt.getTime() < OTP_RESEND_SECONDS * 1000) {
    throw errors.tooMany("Please wait before requesting another code.");
  }

  const code = otpCode();
  await prisma.otpChallenge.create({
    data: {
      phone,
      purpose: "login",
      codeHash: hashOtp(phone, code),
      expiresAt: new Date(now.getTime() + OTP_TTL_MINUTES * 60_000),
      maxAttempts: OTP_MAX_ATTEMPTS
    }
  });
  await sendOtp(phone, code);

  return {
    phone,
    expiresInSeconds: OTP_TTL_MINUTES * 60,
    resendAfterSeconds: OTP_RESEND_SECONDS,
    ...(isDevOtp() ? { devCode: code } : {})
  };
}

export async function verifyOtp(input: { phone: string; code: string }) {
  const phone = normalizePhone(input.phone);
  const challenge = await prisma.otpChallenge.findFirst({
    where: { phone, consumedAt: null },
    orderBy: { createdAt: "desc" }
  });
  if (!challenge) throw errors.badRequest("Request a new verification code");
  if (challenge.expiresAt.getTime() < Date.now()) {
    throw errors.badRequest("This code has expired. Request a new one.");
  }
  if (challenge.failedAttempts >= challenge.maxAttempts) {
    throw errors.tooMany("Too many incorrect attempts. Request a new code.");
  }

  if (!otpMatches(phone, input.code, challenge.codeHash)) {
    await prisma.otpChallenge.update({
      where: { id: challenge.id },
      data: { failedAttempts: { increment: 1 } }
    });
    throw errors.badRequest("The verification code is incorrect");
  }

  const consumed = await prisma.otpChallenge.updateMany({
    where: { id: challenge.id, consumedAt: null },
    data: { consumedAt: new Date() }
  });
  if (consumed.count === 0) throw errors.badRequest("This code has already been used");

  let user = await prisma.user.findUnique({ where: { phone } });
  if (!user) {
    user = await prisma.user.create({
      data: {
        phone,
        roles: {
          create: {
            role: { connect: { code: CUSTOMER_ROLE } }
          }
        }
      }
    });
  }
  if (!user.isActive) throw errors.forbidden("This account has been deactivated");

  await createSession(user.id);
  return {
    internalId: user.id,
    publicId: user.publicId,
    phone: user.phone,
    displayName: user.displayName
  };
}

export async function createSession(userId: bigint) {
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await prisma.userSession.create({
    data: {
      userId,
      tokenHash: sha256(token),
      expiresAt
    }
  });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt
  });
}

export async function revokeSession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.userSession.updateMany({
      where: { tokenHash: sha256(token), revokedAt: null },
      data: { revokedAt: new Date() }
    });
  }
  store.delete(SESSION_COOKIE);
}

export const getAuth = cache(async (): Promise<AuthContext | null> => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await prisma.userSession.findUnique({
    where: { tokenHash: sha256(token) },
    include: {
      user: {
        include: {
          roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } }
        }
      }
    }
  });
  if (!session || session.revokedAt || session.expiresAt.getTime() < Date.now()) return null;
  if (!session.user.isActive) return null;

  const roles = session.user.roles.map((r) => r.role.code);
  const permissions = [
    ...new Set(
      session.user.roles.flatMap((r) =>
        r.role.permissions.map((p) => p.permission.code as Permission)
      )
    )
  ];
  return {
    userId: session.user.id,
    publicId: session.user.publicId,
    phone: session.user.phone,
    displayName: session.user.displayName,
    email: session.user.email,
    roles,
    permissions,
    isStaff: roles.includes(OWNER_ROLE) || roles.includes("staff")
  };
});

export async function requireUser(): Promise<AuthContext> {
  const auth = await getAuth();
  if (!auth) throw errors.unauthorized();
  return auth;
}

export async function requirePermission(permission: Permission): Promise<AuthContext> {
  const auth = await requireUser();
  if (!auth.permissions.includes(permission)) throw errors.forbidden();
  return auth;
}

export function hasPermission(auth: AuthContext | null, permission: Permission): boolean {
  return Boolean(auth?.permissions.includes(permission));
}

/** Read the guest cart token if one exists. */
export async function getGuestCartToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(GUEST_CART_COOKIE)?.value ?? null;
}

export async function ensureGuestCartToken(): Promise<string> {
  const store = await cookies();
  const existing = store.get(GUEST_CART_COOKIE)?.value;
  if (existing) return existing;
  const token = randomToken(32);
  store.set(GUEST_CART_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30
  });
  return token;
}

export async function clearGuestCartToken(): Promise<void> {
  const store = await cookies();
  store.delete(GUEST_CART_COOKIE);
}

export function randomHex(bytes = 16): string {
  return randomBytes(bytes).toString("hex");
}
