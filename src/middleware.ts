import { NextResponse, type NextRequest } from "next/server";
import { REQUEST_ID_HEADER, logger } from "@/lib/logger";
import { checkRateLimit } from "@/lib/rate-limit";

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function clientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

/**
 * Issues a request id, applies a coarse abuse limit to mutating API calls and
 * emits one structured access log line per API request.
 *
 * Route handlers receive the id as the `x-request-id` request header, so it can
 * be stored on audit records and quoted to customers when investigating.
 */
export async function middleware(req: NextRequest) {
  const requestId = req.headers.get(REQUEST_ID_HEADER)?.slice(0, 64) || crypto.randomUUID();
  const { pathname } = req.nextUrl;
  const started = Date.now();

  if (MUTATING.has(req.method)) {
    const isAuth = pathname.startsWith("/api/v1/auth/");
    const limit = Number(
      isAuth
        ? (process.env.RATE_LIMIT_AUTH_PER_MINUTE ?? 120)
        : (process.env.RATE_LIMIT_WRITE_PER_MINUTE ?? 600)
    );
    const result = await checkRateLimit(
      `${clientIp(req)}:${isAuth ? "auth" : "write"}`,
      limit,
      60
    );
    if (!result.allowed) {
      logger.warn("http.rate_limited", {
        requestId,
        method: req.method,
        path: pathname,
        limit,
        store: result.source,
        retryAfterSeconds: result.retryAfterSeconds
      });
      const response = NextResponse.json(
        {
          error: {
            code: "RATE_LIMITED",
            message: "Too many requests. Please try again shortly."
          }
        },
        { status: 429 }
      );
      response.headers.set("retry-after", String(result.retryAfterSeconds));
      response.headers.set(REQUEST_ID_HEADER, requestId);
      return response;
    }
  }

  const headers = new Headers(req.headers);
  headers.set(REQUEST_ID_HEADER, requestId);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set(REQUEST_ID_HEADER, requestId);
  logger.info("http.request", {
    requestId,
    method: req.method,
    path: pathname,
    middlewareMs: Date.now() - started
  });
  return response;
}

export const config = {
  matcher: "/api/:path*"
};
