/**
 * Rate limiting with a shared Redis store when configured and an in-process
 * fallback when it is not.
 *
 * Middleware runs on the edge runtime, where TCP Redis clients are not
 * available, so the shared store is a Redis REST endpoint (Upstash-compatible).
 * A single fixed window per key is kept in Redis, which makes limits hold
 * across every app instance. If Redis is missing, unreachable or slow, the
 * request falls back to the local bucket instead of failing open.
 */
type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
const MAX_KEYS = 10_000;
const REDIS_KEY_PREFIX = "aaram:rl:";
const REDIS_TIMEOUT_MS = 800;

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  /** Which store produced the decision, for logs and diagnostics. */
  source: "redis" | "local";
};

function localRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
  now = Date.now()
): RateLimitResult {
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    if (buckets.size >= MAX_KEYS) {
      // Bound memory: drop the oldest expired entries, then clear if needed.
      for (const [entryKey, bucket] of buckets) {
        if (bucket.resetAt <= now) buckets.delete(entryKey);
      }
      if (buckets.size >= MAX_KEYS) buckets.clear();
    }
    buckets.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
    return {
      allowed: true,
      remaining: limit - 1,
      retryAfterSeconds: windowSeconds,
      source: "local"
    };
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
      source: "local"
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: limit - existing.count,
    retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    source: "local"
  };
}

function redisConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim().replace(/\/+$/, "");
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  return url && token ? { url, token } : null;
}

async function redisRateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<RateLimitResult | null> {
  const config = redisConfig();
  if (!config) return null;
  try {
    const response = await fetch(`${config.url}/pipeline`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${config.token}`,
        "content-type": "application/json"
      },
      body: JSON.stringify([
        ["INCR", `${REDIS_KEY_PREFIX}${key}`],
        ["EXPIRE", `${REDIS_KEY_PREFIX}${key}`, String(windowSeconds), "NX"],
        ["TTL", `${REDIS_KEY_PREFIX}${key}`]
      ]),
      cache: "no-store",
      signal: AbortSignal.timeout(REDIS_TIMEOUT_MS)
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as Array<{ result?: unknown }>;
    const count = Number(payload?.[0]?.result);
    const ttl = Number(payload?.[2]?.result);
    if (!Number.isFinite(count)) return null;
    return {
      allowed: count <= limit,
      remaining: Math.max(0, limit - count),
      retryAfterSeconds: ttl > 0 ? ttl : windowSeconds,
      source: "redis"
    };
  } catch {
    // Redis down or too slow: the local window still protects this instance.
    return null;
  }
}

/** Synchronous local-window limiter, kept for direct callers and tests. */
export function rateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
  now = Date.now()
): RateLimitResult {
  return localRateLimit(key, limit, windowSeconds, now);
}

export async function checkRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
  now = Date.now()
): Promise<RateLimitResult> {
  const shared = await redisRateLimit(key, limit, windowSeconds);
  return shared ?? localRateLimit(key, limit, windowSeconds, now);
}

/** Test helper: forget all local counters. */
export function resetRateLimits(): void {
  buckets.clear();
}
