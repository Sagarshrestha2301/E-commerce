import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { appBaseUrl } from "@/lib/app-url";
import { ApiError, errors } from "@/lib/errors";

/**
 * Prisma returns BigInt for database ids and paisa amounts. JSON cannot encode
 * BigInt, so serialise safe integers as numbers and anything larger as strings.
 */
function jsonSafe(value: unknown): unknown {
  return JSON.parse(
    JSON.stringify(value, (_key, item) => {
      if (typeof item !== "bigint") return item;
      return item >= BigInt(Number.MIN_SAFE_INTEGER) && item <= BigInt(Number.MAX_SAFE_INTEGER)
        ? Number(item)
        : item.toString();
    })
  );
}

export function ok(data: unknown, init?: { status?: number; meta?: unknown }) {
  return NextResponse.json(jsonSafe(init?.meta ? { data, meta: init.meta } : { data }), {
    status: init?.status ?? 200
  });
}

export function created(data: unknown) {
  return ok(data, { status: 201 });
}

export function noContent() {
  return new NextResponse(null, { status: 204 });
}

export function apiError(error: unknown) {
  if (error instanceof ApiError) {
    return NextResponse.json(
      jsonSafe({
        error: {
          code: error.code,
          message: error.message,
          details: error.details ?? undefined
        }
      }) as Record<string, unknown>,
      { status: error.status }
    );
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "One or more fields are invalid",
          details: error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message
          }))
        }
      },
      { status: 400 }
    );
  }
  console.error("[api] unhandled error", error);
  return NextResponse.json(
    { error: { code: "INTERNAL_ERROR", message: "Something went wrong" } },
    { status: 500 }
  );
}

export async function handle<T>(fn: () => Promise<T>): Promise<NextResponse> {
  try {
    return (await fn()) as NextResponse;
  } catch (error) {
    return apiError(error);
  }
}

export function getPagination(searchParams: URLSearchParams) {
  const page = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);
  const limit = Math.min(
    100,
    Math.max(1, Number(searchParams.get("limit") ?? "20") || 20)
  );
  return { page, limit, skip: (page - 1) * limit };
}

export function pageMeta(page: number, limit: number, total: number) {
  return {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit)
  };
}

export function getRequestOrigin(req: Request) {
  return req.headers.get("origin");
}

/**
 * Cookie-authenticated mutations must come from the store's own origin.
 * SameSite=Lax already blocks most cross-site posts; this is the second line.
 */
export function assertSameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return;
  const host = req.headers.get("host");
  const allowed = new Set<string>();
  allowed.add(appBaseUrl());
  if (host) {
    allowed.add(`http://${host}`);
    allowed.add(`https://${host}`);
  }
  const originUrl = (() => {
    try {
      return new URL(origin);
    } catch {
      return null;
    }
  })();
  if (!originUrl) throw errors.forbidden("Invalid request origin");
  if (![...allowed].some((url) => new URL(url).origin === originUrl.origin)) {
    throw errors.forbidden("Cross-origin request rejected");
  }
}

export function requireIdempotencyKey(req: Request) {
  const key = req.headers.get("idempotency-key");
  if (!key || key.length < 8 || key.length > 180) {
    throw errors.badRequest("A valid Idempotency-Key header is required");
  }
  return key;
}
